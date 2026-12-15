import test from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { setTimeout as delay } from 'node:timers/promises';
import { hash, openStore } from '../src/store.mjs';
import { HEARTBEAT_TIMEOUT, LINK_TTL, MAX_REQUESTS, REQUEST_TIMEOUT } from '../src/link.mjs';
import { linkStatus, listenOnce, MAX_WAIT, requestOnce, withCatalogClient } from '../src/client.mjs';
import { createExchange } from '../site/session.js';
import { proofText, sampleById } from '../site/samples.js';
import { fixture, tab, ticket, website } from './helpers.mjs';

const key = () => ticket().slice(0, 32);
const name = id => sampleById(id).name;

async function arm(dir, intent = '--all', options = {}) {
  const ready = Promise.withResolvers();
  const run = listenOnce(dir, intent, { waitMs: 8000, onReady: ready.resolve, ...options });
  assert.equal(await Promise.race([ready.promise, run]), undefined, 'Dinleyici beklemeye geçmedi');
  return { run };
}

async function answer(browser, id, value) {
  const { tool, nonce } = await browser.waitFor('requested');
  assert.equal(tool, id);
  await browser.send('answer', { nonce, [id]: value });
  await browser.waitFor('checking');
  await browser.send('confirm', { nonce, proof: hash(proofText(id, hash(browser.key), nonce, value)) });
}

function attempts(dir) {
  const db = new DatabaseSync(join(dir, 'trial.sqlite'), { readOnly: true });
  try { return db.prepare('SELECT * FROM link_attempts').all(); } finally { db.close(); }
}

test('Yeni izin bildiriminden iki gerçek MCP çağrısına: sekme ilk onay yanıtını yok sayar', async t => {
  const { dir, post } = await website(t);
  const { run } = await arm(dir);
  const produced = [], delivered = [];
  const step = createExchange({ ticket: ticket(), tools: ['color', 'dice'], simulate: true,
    limit: MAX_REQUESTS, offlineMs: HEARTBEAT_TIMEOUT, signal: new AbortController().signal, digest: hash,
    send: post, generate(id) { produced.push(id); return id === 'color' ? '#CAFEEE' : 3; } });
  const until = Date.now() + 7000;
  let gaps = 0, recovered = 0;
  while (Date.now() < until && delivered.length < 2) {
    const frame = await step();
    if (frame.simulated) gaps++;
    if (frame.recovered) recovered++;
    if (frame.result) delivered.push(frame.result);
    await delay(frame.simulated ? 300 : Math.min(frame.delay, 30));
  }
  assert.equal(gaps, 1);
  assert.equal(recovered, 1);
  assert.deepEqual(produced, ['color', 'dice']);
  assert.deepEqual(delivered.map(x => x.value), ['#CAFEEE', 3]);
  assert.deepEqual(await run, { status: 'matched', results: [
    { tool: name('color'), sequence: 1, color: '#CAFEEE' }, { tool: name('dice'), sequence: 2, dice: 3 }
  ] });
  const health = linkStatus(dir);
  assert.equal(health.verified, 2);
  assert.equal(health.used, 2);
  assert.equal(health.listed, true);
  assert.equal(health.failed, 0);
});

test('Açık izin dinleyiciyi başlatmaz; izinsiz seçim başka bir araca düşmez', async t => {
  const { dir, post } = await website(t);
  const a = tab(post), b = tab(post);
  await a.send('allow');
  assert.deepEqual(await listenOnce(dir, '--all'), { error: 'active' });
  assert.equal((await a.send('poll')).listed, false);
  await a.send('revoke');
  const { run } = await arm(dir, 'renk');
  await b.send('allow', { tools: ['dice'] });
  assert.deepEqual(await run, { error: 'forbidden' });
  assert.equal(linkStatus(dir).used, 0);
  assert.deepEqual(await listenOnce(dir, 'bilinmeyen'), { error: 'unknown' });
  assert.deepEqual(await listenOnce(dir, 'rastgele'), { error: 'ambiguous' });
});

test('Bekleme sınırı ve iptal, sonradan verilen izne bir işlem bırakmaz', async t => {
  const { dir, post } = await website(t);
  await assert.rejects(listenOnce(dir, 'zar', { waitMs: MAX_WAIT + 1 }), RangeError);
  assert.deepEqual(await listenOnce(dir, 'zar', { waitMs: 100 }), { error: 'wait_timeout' });
  const controller = new AbortController();
  const { run } = await arm(dir, 'zar', { signal: controller.signal });
  controller.abort();
  assert.deepEqual(await run, { error: 'cancelled' });
  await tab(post).send('allow', { tools: ['dice'] });
  assert.equal(linkStatus(dir).attempt, null);
});

test('İki değişiklik arasındaki izin kaçırılmışsa dinleyici yeni sekmeye geçmez', async t => {
  const { dir, db: { link }, id } = fixture(t);
  const { run } = await arm(dir);
  link.visit('allow', id);
  link.visit('revoke', id);
  link.visit('allow', hash(ticket()));
  assert.equal((await run).error, 'changed');
  assert.equal(link.health().used, 0);
  assert.equal(link.health().listed, false);
});

test('İzin beklerken web sunucusu yeniden başlarsa dinleyici durur', async t => {
  const { dir, db: { link }, id } = fixture(t);
  const { run } = await arm(dir);
  link.reset();
  link.visit('allow', id);
  assert.deepEqual(await run, { error: 'changed' });
  assert.equal(link.health().used, 0);
});

test('Aynı izni bekleyen iki dinleyiciden yalnızca biri aynı aracı çalıştırır', async t => {
  const { dir, post } = await website(t);
  const browser = tab(post);
  const [a, b] = await Promise.all([arm(dir, 'zar'), arm(dir, '--all')]);
  await browser.send('allow', { tools: ['dice'] });
  await answer(browser, 'dice', 5);
  const results = await Promise.all([a.run, b.run]);
  assert.equal(results.filter(x => x.status === 'matched').length, 1);
  assert.equal(results.filter(x => ['busy', 'duplicate'].includes(x.error)).length, 1);
  assert.equal(linkStatus(dir).used, 1);
});

test('Çoklu dinleyici ilk hatadan sonra kalan aracı çalıştırmaz', async t => {
  const { dir, post } = await website(t);
  const { run } = await arm(dir);
  const { send, waitFor } = tab(post);
  await send('allow', { tools: ['code', 'color'] });
  const { nonce } = await waitFor('requested');
  await send('answer', { nonce, code: '00001111' });
  await waitFor('checking');
  await send('confirm', { nonce, proof: hash('wrong') });
  assert.deepEqual(await run, { error: 'mismatch', results: [] });
  const health = linkStatus(dir);
  assert.equal(health.failed, 1);
  assert.equal(health.used, 1);
  assert.equal(health.attempt.failure, 'mismatch');
});

test('Canlı dinleyicide iptal stdio üzerinden bekleyen isteği ve kalan sırayı durdurur', async t => {
  const { dir, post } = await website(t);
  const browser = tab(post);
  const controller = new AbortController();
  const { run } = await arm(dir, '--all', { signal: controller.signal });
  await browser.send('allow', { tools: ['code', 'color'] });
  const { nonce } = await browser.waitFor('requested');
  controller.abort();
  assert.deepEqual(await run, { error: 'cancelled', results: [] });
  assert.equal((await browser.waitFor('failed')).failure, 'cancelled');
  assert.equal((await browser.send('answer', { nonce, code: '00001234' })).status, 'stale');
  assert.equal(linkStatus(dir).used, 1);
  assert.equal(linkStatus(dir).verified, 0);
});

test('Aynı işlem kimliği farklı süreçte veya başka araç adıyla tekrar tüketilemez', async t => {
  const { dir, post } = await website(t);
  const browser = tab(post), first = key(), second = key();
  await browser.send('allow', { tools: ['code', 'color'] });
  const run = requestOnce(dir, 'renk', first);
  await answer(browser, 'color', '#9E1234');
  assert.equal((await run).color, '#9E1234');
  const following = requestOnce(dir, 'kod', second);
  await answer(browser, 'code', '00005678');
  assert.equal((await following).sequence, 2);
  for (const intent of ['renk', 'kod']) assert.deepEqual(await requestOnce(dir, intent, first), { error: 'duplicate' });
  const health = linkStatus(dir, first);
  assert.equal(health.used, 2);
  assert.deepEqual({ ...health.attempt }, { sequence: 1, tool: 'color', stage: 'matched', failure: null });
  assert.equal(linkStatus(dir).attempt.sequence, 2);
  assert.equal(linkStatus(dir, key()).attempt, null);
  const records = JSON.stringify([health, attempts(dir)]);
  for (const s of [first, second, '#9E1234', '00005678', browser.key, 'proof', 'nonce']) assert(!records.includes(s));
  await browser.send('revoke');
  assert.deepEqual(linkStatus(dir, first), { status: 'closed', reason: 'revoked' });
  for (const row of attempts(dir)) {
    for (const field of ['owner', 'sequence', 'tool', 'stage', 'failure']) assert.equal(row[field], null);
  }
  await tab(post).send('allow');
  assert.deepEqual(await requestOnce(dir, 'kod', first), { error: 'duplicate' });
  assert.equal(linkStatus(dir, first).attempt, null);
  assert.equal(linkStatus(dir).used, 0);
});

test('İşlem kimliği dar şemalı; HTTP işlem başlatamaz ve durum defterine erişemez', async t => {
  const { dir, post, get } = await website(t);
  const browser = tab(post);
  await browser.send('allow');
  await withCatalogClient(dir, async c => {
    const scope = await c.listTools();
    for (const op of [null, {}, [key()], 'İ', 'A'.repeat(32), '1'.repeat(33), '']) {
      const _meta = { ...scope._meta, 'kenet.local/operation': op };
      const reply = await c.callTool({ name: name('code'), arguments: {}, _meta });
      assert.equal(reply.isError, true);
      assert.equal(linkStatus(dir, op).error, 'invalid_id');
      assert.deepEqual(await requestOnce(dir, 'kod', op), { error: 'invalid_id' });
    }
  });
  assert.equal((await browser.send('poll', { operation: key() })).http, 400);
  for (const path of ['health', 'status', 'listen', 'retry', 'attempts']) {
    assert.equal((await browser.send(path)).http, 405);
    assert.equal((await get('/api/link/' + path)).status, 404);
  }
  assert.equal(linkStatus(dir).used, 0);
});

test('Alındısı kayıp işlemde durum kontrolü sonuç üretmez ve zaman aşımı da anahtarı harcar', t => {
  const { dir, db: { link }, id, advance } = fixture(t);
  const op = key();
  link.visit('allow', id);
  const { nonce } = link.begin('code', link.catalog().revision, op);
  const code = '00000001';
  link.visit('answer', id, { nonce, code });
  assert.equal(link.health(op).attempt.stage, 'posted');
  assert.deepEqual(link.advance(nonce), { code });
  link.visit('confirm', id, { nonce, proof: hash(proofText('code', id, nonce, code)) });
  assert.equal(link.health(op).attempt.stage, 'confirmed');
  assert.equal(link.acknowledge({ nonce, sequence: 1, code }, 'code', key()), false);
  assert.equal(link.health(op).verified, 0);
  advance(REQUEST_TIMEOUT / 1000);
  assert.equal(link.health(op).attempt.failure, 'timeout');
  assert.deepEqual(link.begin('code', undefined, op), { error: 'duplicate' });
  assert.equal(link.health().used, 1);
  advance((HEARTBEAT_TIMEOUT - REQUEST_TIMEOUT) / 1000);
  assert.deepEqual(link.health(), { status: 'closed', reason: 'heartbeat' });
  assert.equal(attempts(dir).length, 1);
  advance((LINK_TTL - HEARTBEAT_TIMEOUT) / 1000);
  link.health();
  assert.equal(attempts(dir).length, 0);
});

test('Durum kontrolü izin sınırını uzatmaz, sona erme ile iptali ayırır', t => {
  const { db: { link }, id, advance } = fixture(t);
  link.visit('allow', id);
  const op = key();
  const started = link.begin('code', undefined, op);
  link.abort(started.nonce);
  assert.equal(link.health(op).attempt.failure, 'cancelled');
  assert.deepEqual(link.begin('code', undefined, op), { error: 'duplicate' });
  for (let i = 10; i < LINK_TTL / 1000; i += 10) {
    advance(10);
    assert.equal(link.health().heartbeatMs, 10000);
    link.visit('poll', id);
  }
  advance(10);
  assert.deepEqual(link.health(), { status: 'closed', reason: 'expired' });
});

test('v0.3 izinleri işlem defterine aktarılmaz; v0.4 yardımcı istemcisi etkin izni sıfırlamaz', t => {
  const { dir, db, id } = fixture(t);
  db.link.visit('allow', id, { tools: ['color'] });
  const old = new DatabaseSync(join(dir, 'trial.sqlite'));
  old.exec('DROP TABLE link_state; DROP TRIGGER link_progress; DROP TRIGGER link_forget; DROP TABLE link_attempts');
  old.close();
  const updated = openStore(dir);
  try {
    assert.equal(updated.link.health().status, 'closed');
    assert.equal(updated.link.visit('allow', id).status, 'closed');
    updated.link.visit('allow', hash(ticket()));
    assert.equal(linkStatus(dir).status, 'ready');
  } finally { updated.close(); }
});
