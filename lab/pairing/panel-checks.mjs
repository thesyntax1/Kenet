import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { existsSync } from 'node:fs';
import { nonce } from '../../core/contract.mjs';
import { server as memory } from '../memory/fixture.mjs';
import { createApprovals } from './approvals.mjs';
import { approvalPanel } from './http.mjs';
import { lifetime, project, route } from './protocol.mjs';
import { supported } from './trial.mjs';

const fresh = () => ({ owner: randomBytes(24).toString('hex'), id: nonce() });
const reference = 'FA01DE42';
const valid = { status: 'verified', project, route, openTasks: 32 };
const result = { status: 'verified', approved: true, reference, openTasks: 32 };
const declined = { status: 'declined', approved: false, reference };
const refused = code => error => error.message === code;

// A controllable clock and read for failure cases. The last test uses the
// actual two peers, signed request, isolated Core and published memory server.
function example(read = () => valid) {
  return async (decide, signal) => {
    const abort = new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason), { once: true }));
    const answer = decide({ route, project }, signal, { ttl: lifetime, reference });
    return await Promise.race([answer, abort]) ? read(signal) : { status: 'declined' };
  };
}

async function setup(t, run, options = {}) {
  const events = [];
  const panel = approvalPanel({ run, preview: true, publish: event => events.push(event), ...options });
  panel.server.listen(0, '0.0.0.0');
  await once(panel.server, 'listening');
  t.after(() => panel.close());
  const url = 'http://127.0.0.1:' + panel.server.address().port;
  const get = (path, options) => fetch(url + path, options);
  async function api(action, { owner, id }, confirmation, expected = 200, options = {}) {
    const headers = { 'X-Kenet-Owner': owner, 'X-Kenet-Operation': id };
    if (confirmation) headers['X-Kenet-Confirmation'] = confirmation;
    const response = await get('/api/' + action, {
      method: action === 'durum' ? 'GET' : 'POST', headers, ...options
    });
    assert.equal(response.status, expected);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    const text = await response.text();
    for (const secret of [owner, id, 'ticket', 'observations', 'node_modules', 'private', 'signature']) {
      assert.equal(text.includes(secret), false);
    }
    return JSON.parse(text);
  }
  return { api, get, events };
}

test('Sabit arayüz ve e-posta: yükleme isteği başlatmaz, taslakta oturum veya sonuç yok', async t => {
  let starts = 0;
  const { get, api, events } = await setup(t, () => { starts++; });
  const doc = await get('/');
  assert.equal(doc.headers.get('cache-control'), 'no-store');
  assert.equal(doc.headers.get('access-control-allow-origin'), null);
  assert.match(doc.headers.get('content-security-policy'), /connect-src 'self'/);
  const html = await doc.text();
  assert.match(html, /Bulut çalışma alanı/);
  assert.match(html, /data-mode="preview"/);
  assert.doesNotMatch(html, /@(?:mail|art|mode|location|subject|address|message)@/);
  const links = [...html.matchAll(/href="(mailto:[^"]+)"/g)].map(m => m[1]);
  assert.equal(links.length, 2);
  assert.equal(links[0], links[1]);
  const email = new URL(links[0].replaceAll('&amp;', '&'));
  assert.equal(email.pathname, 'privacy@arena.ai');
  assert.deepEqual([...email.searchParams.keys()], ['subject', 'body']);
  assert.match(email.searchParams.get('subject'), /Agent Mode/);
  const body = email.searchParams.get('body');
  assert.match(body, /^Hi Arena team,\r\n\r\n/);
  assert.match(body, /outbound connections/);
  assert.match(body, /same chat/);
  assert.doesNotMatch(body, /@|:\/\/|[0-9]|Kenet|Atlas|Kutucuk/i);
  assert.equal(body.replaceAll('\r\n', '\n'), html.match(/id="mail-body"[^>]+>([^<]+)</)[1]);
  for (const path of ['/app.js', '/panel.css', '/fonts/manrope-latin.woff2', '/mark.svg']) assert.equal((await get(path)).status, 200);
  for (const path of ['/api/istek', '/api/onay', '/api/durum?x=1', '/api/sonuc', '/ARENA.md', '/trial.mjs', '/mcp', '/api/izin/atlas__open_nodes']) {
    assert.equal((await get(path)).status, 404);
  }
  assert.equal((await get('/api/istek', { method: 'POST' })).status, 403);
  const w = fresh();
  await api('istek', w, null, 403, { headers: {
    'X-Kenet-Owner': w.owner, 'X-Kenet-Operation': w.id, 'Sec-Fetch-Site': 'cross-site'
  } });
  await api('istek', w, null, 400, { body: '{"action":"approve"}' });
  await api('istek?target=pusula', w, null, 404);
  assert.equal(starts, 0);
  assert.deepEqual(events, []);
});

test('Pencere, istek ve karar birlikte eşleşmeli; bir başkası göremez, onaylayamaz veya iptal edemez', async t => {
  let reads = 0;
  const { api, events } = await setup(t, example(() => { reads++; return valid; }));
  const w = fresh();
  const { status, confirmation, remainingMs } = await api('istek', w);
  assert.equal(status, 'waiting');
  assert.match(confirmation, /^[a-f0-9]{32}$/);
  assert.ok(remainingMs > 0 && remainingMs <= lifetime);
  await api('istek', w, null, 409);
  await api('istek', fresh(), null, 409);
  for (const action of ['durum', 'onay', 'reddet', 'iptal']) {
    await api(action, { ...w, owner: fresh().owner }, confirmation, 410);
    await api(action, { ...w, id: nonce() }, confirmation, 410);
  }
  for (const wrong of [null, nonce(), w.id, reference]) await api('onay', w, wrong, 403);
  assert.equal((await api('durum', w)).status, 'waiting');
  assert.deepEqual(events, []);
  assert.deepEqual(await api('reddet', w, confirmation), declined);
  assert.deepEqual(events, [declined]);
  await api('onay', w, confirmation, 409);
  await api('durum', { ...w, owner: fresh().owner }, null, 410);
  const next = fresh();
  const second = await api('istek', next);
  assert.notEqual(second.confirmation, confirmation);
  await api('onay', next, confirmation, 403);
  assert.equal((await api('iptal', next)).status, 'cancelled');
  assert.equal(reads, 0);
});

test('Çift karar, eski istek ve kayıp yanıttan sonra durum sorgusu ikinci okumayı başlatmaz', async t => {
  const reading = Promise.withResolvers(), release = Promise.withResolvers();
  let calls = 0;
  const { api, events } = await setup(t, example(() => { calls++; reading.resolve(); return release.promise; }));
  const w = fresh();
  const { confirmation } = await api('istek', w);
  const first = api('onay', w, confirmation);
  await reading.promise;
  assert.deepEqual(await api('durum', w), { status: 'reading', approved: true, reference });
  for (const action of ['istek', 'onay', 'reddet']) await api(action, w, confirmation, 409);
  assert.deepEqual(events, []);
  release.resolve(valid);
  assert.deepEqual(await first, result);
  for (const action of ['istek', 'onay', 'reddet', 'iptal']) await api(action, w, confirmation, 409);
  assert.deepEqual(await api('durum', w), result);
  assert.deepEqual(await api('durum', w), result);
  assert.deepEqual(events, [result]);
  assert.equal(calls, 1);
});

for (const dropped of [false, true]) {
  test(dropped ? 'HTTP bağlantısı işlem sırasında kesilirse geç sonuç yayımlanmaz' : 'Okuma sırasında iptal sıraya girmez, geç sonuç kabul edilmez', async t => {
    const reading = Promise.withResolvers(), aborted = Promise.withResolvers(), end = Promise.withResolvers();
    const { api, events } = await setup(t, example(signal => {
      signal.addEventListener('abort', aborted.resolve, { once: true });
      reading.resolve();
      return end.promise;
    }));
    const w = fresh();
    const { confirmation } = await api('istek', w);
    const client = new AbortController();
    const request = api('onay', w, confirmation, 200, { signal: client.signal });
    await reading.promise;
    const stop = dropped ? client.abort() : api('iptal', w);
    if (dropped) await assert.rejects(request, { name: 'AbortError' });
    await aborted.promise;
    assert.equal((await api('durum', w)).status, 'stopping');
    end.resolve(valid);
    const cancelled = { status: 'cancelled', approved: true, reference };
    if (!dropped) {
      assert.deepEqual(await stop, cancelled);
      assert.deepEqual(await request, cancelled);
    }
    assert.deepEqual(await api('durum', w), cancelled);
    assert.deepEqual(events, [cancelled]);
  });
}

test('İstek ömrünü durum sorgusu uzatmaz; son milisaniyede onay gelse bile geç sonuç yok', async t => {
  let time = 0, reads = 0;
  const { api, events } = await setup(t, example(() => { reads++; time++; return valid; }), { now: () => time });
  for (const allowed of [false, true]) {
    const w = fresh();
    const { confirmation } = await api('istek', w);
    time += lifetime - 1;
    assert.equal((await api('durum', w)).remainingMs, 1);
    if (!allowed) time++;
    assert.deepEqual(await api('onay', w, confirmation), { status: 'expired', approved: allowed, reference });
  }
  assert.equal(reads, 1);
  assert.equal(events.length, 2);
});

test('Kapsam dışı, biçimi bozuk veya onaysız başarı ve ham hata tarayıcıya ya da rapora taşınmaz', async () => {
  for (const outcome of [{ ...valid, project: 'Pusula' }, { ...valid, route: 'open_nodes' }, { ...valid, extra: 'private' },
    ...[0, 100, '32', 1.5].map(openTasks => ({ ...valid, openTasks })), null]) {
    const events = [];
    const desk = createApprovals({ run: example(() => { if (!outcome) throw Error('private'); return outcome; }), publish: e => events.push(e) });
    const w = fresh();
    const { confirmation } = await desk.handle({ action: 'prepare', ...w });
    const response = await desk.handle({ action: 'approve', ...w, confirmation });
    assert.deepEqual(response, { status: 'failed', approved: true, reference });
    assert.deepEqual(events, [response]);
    await desk.close();
  }
  const desk = createApprovals({ run: async () => valid });
  assert.deepEqual(await desk.handle({ ...fresh(), action: 'prepare' }), { status: 'failed', approved: false });
  await desk.close();
});

test('Dakikada sekiz başlatma, kapanışta bekleyen kararın iptali', async () => {
  let time = 0;
  const desk = createApprovals({ run: example(), now: () => time });
  for (let i = 0; i < 8; i++) {
    const w = fresh();
    const { confirmation } = await desk.handle({ action: 'prepare', ...w });
    await desk.handle({ action: 'decline', ...w, confirmation });
  }
  await assert.rejects(desk.handle({ action: 'prepare', ...fresh() }), refused('rate'));
  time += 60_000;
  const w = fresh();
  const { confirmation } = await desk.handle({ action: 'prepare', ...w });
  await desk.close();
  await assert.rejects(desk.handle({ action: 'approve', ...w, confirmation }), refused('closed'));
});

test('İnceleme hazır olmadan onay kabul edilmez; iptal yeni bir istek açmaz', async () => {
  const pending = Promise.withResolvers();
  const events = [];
  const desk = createApprovals({
    run: async (decide, signal) => {
      signal.addEventListener('abort', pending.resolve, { once: true });
      await pending.promise;
      return example()(decide, signal);
    },
    publish: event => events.push(event)
  });
  const w = fresh();
  const preparing = desk.handle({ action: 'prepare', ...w });
  assert.deepEqual(await desk.handle({ action: 'status', ...w }), { status: 'preparing', approved: false });
  await assert.rejects(desk.handle({ action: 'approve', ...w, confirmation: nonce() }), refused('spent'));
  const stopped = { status: 'cancelled', approved: false };
  assert.deepEqual(await desk.handle({ action: 'cancel', ...w }), stopped);
  assert.deepEqual(await preparing, stopped);
  assert.deepEqual(events, [stopped]);
  await desk.close();
});

test('Yanıt iki dakika sonra silinir. Aynı pencere ve işlem kimliğinde bile eski karar taşınamaz', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const desk = createApprovals({ run: example() });
  const w = fresh();
  const { confirmation } = await desk.handle({ action: 'prepare', ...w });
  const answer = await desk.handle({ action: 'approve', ...w, confirmation });
  assert.deepEqual(answer, result);
  t.mock.timers.tick(119_999);
  assert.deepEqual(await desk.handle({ action: 'status', ...w }), result);
  t.mock.timers.tick(1);
  await assert.rejects(desk.handle({ action: 'status', ...w }), refused('gone'));
  const next = await desk.handle({ action: 'prepare', ...w });
  assert.notEqual(next.confirmation, confirmation);
  await assert.rejects(desk.handle({ action: 'approve', ...w, confirmation }), refused('forbidden'));
  await desk.close();
});

test('Gerçek HTTP → iki imza süreci → Atlas: bir ret, bir kabul ve terminalle aynı sayı', {
  skip: !(supported && existsSync(memory)) && 'Node.js 24.2+ ve lab/memory kurulumu gerekir.'
}, async t => {
  const { api, events } = await setup(t);
  const first = fresh(), second = fresh();
  const a = await api('istek', first);
  assert.match(a.reference, /^[0-9A-F]{8}$/);
  const no = await api('reddet', first, a.confirmation);
  assert.deepEqual(no, { status: 'declined', reference: a.reference, approved: false });
  const b = await api('istek', second);
  assert.match(b.reference, /^[0-9A-F]{8}$/);
  assert.deepEqual(events, [no]);
  const yes = await api('onay', second, b.confirmation);
  assert.ok(Number.isInteger(yes.openTasks) && yes.openTasks >= 1 && yes.openTasks <= 99);
  assert.deepEqual(yes, { status: 'verified', approved: true, reference: b.reference, openTasks: yes.openTasks });
  assert.deepEqual(await api('durum', first), no);
  assert.deepEqual(await api('durum', second), yes);
  await api('onay', second, b.confirmation, 409);
  assert.deepEqual(events, [no, yes]);
});
