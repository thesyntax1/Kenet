import test from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { setTimeout as delay } from 'node:timers/promises';
import { hash } from '../src/store.mjs';
import { createDemo } from '../src/http.mjs';
import { HEARTBEAT_TIMEOUT, LINK_TTL, MAX_REQUESTS, REQUEST_TIMEOUT, requestCode, requestTool } from '../src/link.mjs';
import { requestOnce, withClient } from '../src/client.mjs';
import { digits, fixture, ticket, website } from './helpers.mjs';

const digest = (owner, nonce, code) => hash(`kenet:2:${owner}:${nonce}:${code}`);
function row(dir) {
  const db = new DatabaseSync(join(dir, 'trial.sqlite'), { readOnly: true });
  try { return db.prepare('SELECT * FROM browser_link').get(); } finally { db.close(); }
}
function tab(post) {
  const key = ticket();
  const send = (action, fields = {}) => post(`link/${action}`, { ticket: key, ...fields });
  async function waitFor(status) {
    const until = Date.now() + 5000;
    do {
      const reply = await send('poll');
      if (reply.status === status) return reply;
      await delay(25);
    } while (Date.now() < until);
    assert.fail(`Sekme ${status} aşamasına ulaşamadı.`);
  }
  return { send, waitFor, key };
}

// Real SDK client + separate stdio server + HTTP, with a synthetic tab.
test('İzin yokken istek reddedilir; tek MCP aracı fazladan parametre kabul etmez', async t => {
  const { dir, post } = await website(t);
  assert.deepEqual(await requestOnce(dir), { error: 'closed' });
  const { send } = tab(post);
  assert.equal((await send('poll')).status, 'closed');
  await send('allow');
  await withClient(dir, undefined, async client => {
    const { tools } = await client.listTools();
    assert.deepEqual(tools.map(x => x.name), ['kenet_test_kodu_iste']);
    const bad = await client.callTool({ name: requestTool, arguments: { code: digits() } });
    assert.equal(bad.isError, true);
  }, requestTool);
  assert.equal((await send('poll')).sequence, 0);
  assert.equal(row(dir).code, null);
});

test('Tek izinle iki bağımsız MCP isteği: doğru kod, farklı istek kimliği ve doğrulanmış alındı', async t => {
  const { dir, post } = await website(t);
  const { send, waitFor, key } = tab(post);
  const initial = await send('allow');
  assert.equal(initial.status, 'idle');
  assert.equal(initial.nonce, null);
  let previous;
  for (const [i, code] of ['00001234', '00000000'].entries()) {
    const pending = requestOnce(dir);
    const { nonce, sequence } = await waitFor('requested');
    assert.equal(sequence, i + 1);
    assert.match(nonce, /^[0-9a-f]{32}$/);
    assert.notEqual(previous, nonce);
    if (previous) assert.equal((await send('answer', { nonce: previous, code })).status, 'stale');
    assert.equal((await send('answer', { nonce, code })).status, 'posted');
    assert.equal((await send('answer', { nonce, code: digits() })).status, 'stale');
    await waitFor('checking');
    assert.equal(row(dir).code, null);
    const proof = digest(hash(key), nonce, code);
    assert.equal((await send('confirm', { nonce, proof })).status, 'confirmed');
    assert.deepEqual(await pending, { tool: requestTool, sequence, code });
    assert.equal((await send('poll')).status, 'matched');
    assert.equal(row(dir).proof, null);
    assert.equal((await send('confirm', { nonce, proof })).status, 'stale');
    previous = nonce;
  }
  await send('revoke');
  assert.deepEqual(await requestOnce(dir), { error: 'closed' });
  assert.equal(row(dir), undefined);
});

test('İkinci istemci aynı isteği alamaz; başka sekme yanıtlayamaz ve iptal edemez', async t => {
  const { dir, post } = await website(t);
  const a = tab(post), b = tab(post);
  await a.send('allow');
  const pending = requestOnce(dir);
  const { nonce } = await a.waitFor('requested');
  assert.deepEqual(await requestOnce(dir), { error: 'busy' });
  assert.equal((await b.send('allow')).status, 'busy');
  for (const action of ['poll', 'revoke']) assert.deepEqual(await b.send(action), { http: 200, status: 'closed' });
  assert.equal((await b.send('answer', { nonce, code: digits() })).status, 'closed');
  assert.equal((await b.send('confirm', { nonce, proof: hash('wrong') })).status, 'closed');
  assert.equal((await post('try-locally', { ticket: a.key })).status, 'gone');
  assert.equal((await a.send('poll')).status, 'requested');
  await a.send('revoke');
  assert.deepEqual(await pending, { error: 'closed' });
  assert.equal((await a.send('allow')).status, 'closed');
  assert.equal((await b.send('allow')).status, 'idle');
  assert.equal((await a.send('poll')).status, 'closed');
});

test('Yanlış tarayıcı özeti MCP sonucuna kod taşımadan isteği durdurur', async t => {
  const { dir, post } = await website(t);
  const { send, waitFor } = tab(post);
  await send('allow');
  const pending = requestOnce(dir);
  const { nonce } = await waitFor('requested');
  await send('answer', { nonce, code: digits() });
  await waitFor('checking');
  assert.equal((await send('confirm', { nonce, proof: hash('wrong') })).status, 'failed');
  assert.deepEqual(await pending, { error: 'mismatch' });
  assert.equal(row(dir).code, null);
  assert.equal(row(dir).proof, null);
});

test('Tarayıcı eylemleri dar şemalıdır; HTTP üzerinden MCP isteği, kod okuma veya alındı yok', async t => {
  const { get, post } = await website(t);
  const basic = { ticket: ticket() };
  const valid = { ...basic, nonce: 'a'.repeat(32), code: digits() };
  for (const route of ['begin', 'advance', 'read', 'request', 'acknowledge', 'reset', 'allow?extra=1']) {
    assert.equal((await post(`link/${route}`, basic)).http, 405);
  }
  for (const [action, body] of [['allow', valid], ['revoke', valid], ['poll', valid], ['answer', basic],
    ['answer', { ...valid, code: 'abc' }], ['answer', { ...valid, nonce: ['a'.repeat(32)] }],
    ['answer', { ...valid, extra: 1 }], ['confirm', valid], ['confirm', { ...basic, nonce: valid.nonce, proof: '123' }]]) {
    assert.equal((await post('link/' + action, body)).http, 400);
  }
  for (const headers of [{ 'sec-fetch-site': 'cross-site' }, { 'X-Kenet-Test': '0' }, { 'Content-Type': 'text/plain' }]) {
    assert.equal((await post('link/allow', basic, headers)).http, 403);
  }
  assert.equal((await get('/api/link/poll')).status, 404);
  assert.equal((await post('link/poll', basic)).status, 'closed');
  assert.match(await (await get('/')).text(), /data-flow="link"/);
  assert.match(await (await get('/tek')).text(), /data-flow="once"/);
});

// Deterministic clock for timeouts and the boundaries between protocol steps.
function toPhase(link, id, phase) {
  const request = { ...link.begin(), code: '01234567' };
  const { nonce, code } = request;
  assert.ok(nonce);
  if (phase === 'requested') return request;
  assert.equal(link.visit('answer', id, { nonce, code }).status, 'posted');
  if (phase === 'posted') return request;
  assert.deepEqual(link.advance(nonce), { code });
  assert.equal(link.advance(nonce).code, undefined);
  if (phase === 'checking') return request;
  const proof = digest(id, nonce, code);
  assert.equal(link.visit('confirm', id, { nonce, proof }).status, 'confirmed');
  assert.equal(link.advance(nonce).ready, true);
  return request;
}

test('İzin işlemin her aşamasında geri alınabilir; eski bilet yeniden açılamaz', t => {
  const { db: { link }, dir } = fixture(t);
  for (const phase of ['requested', 'posted', 'checking', 'confirmed']) {
    const id = hash(ticket());
    link.visit('allow', id);
    const request = toPhase(link, id, phase);
    assert.equal(link.visit('revoke', id).status, 'closed');
    assert.deepEqual(link.advance(request.nonce), { error: 'closed' });
    assert.equal(link.acknowledge(request), false);
    assert.equal(link.visit('allow', id).status, 'closed');
    assert.equal(row(dir), undefined);
  }
});

test('10 saniye dolduğunda yanıt veya alındı bekleyen işlem başarılı sayılamaz', t => {
  const { db: { link }, id, dir, advance } = fixture(t);
  link.visit('allow', id);
  for (const phase of ['requested', 'posted', 'checking', 'confirmed']) {
    const request = toPhase(link, id, phase);
    advance(REQUEST_TIMEOUT / 1000);
    assert.deepEqual(link.advance(request.nonce), { error: 'timeout' });
    assert.equal(link.acknowledge(request), false);
    assert.equal(link.visit('poll', id).status, 'failed');
    assert.equal(row(dir).code, null);
    assert.equal(row(dir).proof, null);
  }
});

test('Tarayıcı onayı tek başına başarı değildir; hatalı istemci alındısı reddedilir', t => {
  const { db: { link }, id } = fixture(t);
  link.visit('allow', id);
  const request = toPhase(link, id, 'confirmed');
  assert.equal(link.visit('poll', id).status, 'confirmed');
  assert.equal(link.acknowledge({ ...request, sequence: 2 }), false);
  assert.equal(link.acknowledge({ ...request, nonce: '0'.repeat(32) }), false);
  assert.equal(link.acknowledge({ ...request, code: '76543210' }), false);
  assert.equal(link.visit('poll', id).failure, 'mismatch');
  assert.equal(link.acknowledge(request), false);
});

test('Yoklama kesilince izin 12 saniyede düşer; açık sekme de 15 dakikayı uzatamaz', t => {
  const { db: { link }, id, advance } = fixture(t);
  assert.equal(link.visit('allow', id).leftMs, LINK_TTL);
  advance(6);
  assert.equal(link.visit('allow', id).leftMs, LINK_TTL - 6000);
  advance(HEARTBEAT_TIMEOUT / 1000 - 6);
  assert.deepEqual(link.begin(), { error: 'closed' });
  assert.equal(link.visit('poll', id).status, 'closed');
  const fresh = hash(ticket());
  link.visit('allow', fresh);
  for (let elapsed = 10_000; elapsed < LINK_TTL; elapsed += 10_000) {
    advance(10);
    assert.equal(link.visit('poll', fresh).leftMs, LINK_TTL - elapsed);
  }
  advance(10);
  assert.equal(link.visit('poll', fresh).status, 'closed');
  assert.deepEqual(link.begin(), { error: 'closed' });
});

test('20 isteğin her biri bir kez sonuçlanır; 21. çağrı kendiliğinden izin açmaz', t => {
  const { db: { link }, id } = fixture(t);
  link.visit('allow', id);
  const seen = new Set();
  for (let i = 1; i <= MAX_REQUESTS; i++) {
    const request = toPhase(link, id, 'confirmed');
    assert.equal(request.sequence, i);
    seen.add(request.nonce);
    assert.equal(link.acknowledge(request), true);
    assert.equal(link.acknowledge(request), false);
    assert.equal(link.visit('poll', id).status, 'matched');
  }
  assert.equal(seen.size, 20);
  assert.deepEqual(link.begin(), { error: 'limit' });
  assert.equal(link.visit('allow', id).sequence, 20);
});

test('İstemci vazgeçince bekleyen işlem durur ve geç yanıt kullanılamaz', async t => {
  const { db: { link }, id } = fixture(t);
  link.visit('allow', id);
  const controller = new AbortController();
  const pending = requestCode(link, controller.signal);
  const { nonce } = link.visit('poll', id);
  controller.abort();
  await assert.rejects(pending, { name: 'AbortError' });
  assert.equal(link.visit('poll', id).failure, 'cancelled');
  assert.equal(link.visit('answer', id, { nonce, code: digits() }).status, 'stale');
});

test('Yeniden başlatılan web sunucusu önceki sekme iznini taşımaz', async t => {
  const { db: { link }, id, dir } = fixture(t);
  link.visit('allow', id);
  toPhase(link, id, 'posted');
  const server = createDemo({ dir });
  try {
    assert.deepEqual(link.begin(), { error: 'closed' });
    assert.equal(row(dir), undefined);
  } finally { await new Promise(resolve => server.close(resolve)); }
});
