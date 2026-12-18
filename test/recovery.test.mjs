import test from 'node:test';
import assert from 'node:assert/strict';
import { hash } from '../src/store.mjs';
import { HEARTBEAT_TIMEOUT, MAX_REQUESTS, REQUEST_TIMEOUT } from '../src/link.mjs';
import { createExchange } from '../site/session.js';
import { Interrupted, post } from '../site/transport.js';
import { fixture, ticket } from './helpers.mjs';

// Actual tab state machine and SQLite, with a deterministic clock and a wire
// that can fail either BEFORE a write or AFTER the server has committed it.
function setup(t, { fault = () => {}, simulate = false } = {}) {
  const { db: { link }, clock, advance } = fixture(t);
  const key = ticket(), owner = hash(key);
  const controller = new AbortController();
  const wire = [], generated = [];
  const send = async (path, fields) => {
    const action = path.slice('link/'.length);
    assert.equal(fields.ticket, key);
    wire.push({ action, fields });
    fault(action, 'before');
    const reply = link.visit(action, owner, fields);
    fault(action, 'after', reply);
    return reply;
  };
  const step = createExchange({ ticket: key, tools: ['code', 'dice'], limit: MAX_REQUESTS,
    offlineMs: HEARTBEAT_TIMEOUT, simulate, signal: controller.signal, digest: hash, send, now: clock,
    generate(id) { generated.push(id); return id === 'code' ? '00123456' : 4; } });
  return { step, wire, generated, link, owner, controller, advance };
}

for (const [action, moment] of [['allow', 'after'], ['poll', 'before'], ['answer', 'before'],
  ['answer', 'after'], ['confirm', 'before'], ['confirm', 'after']]) {
  test(`${action} / ${moment}: kesinti sonrası önce durum, tek üretim, tek hak, tek alındı`, async t => {
    let missed = false;
    const { link, owner, step, wire, generated, advance } = setup(t, {
      fault(a, when) {
        if (!missed && action === a && moment === when) { missed = true; throw new Interrupted(); }
      }
    });
    let request, value, receipt;
    for (let n = 0; n < 16 && !receipt; n++) {
      const frame = await step();
      if (frame.status === 'idle') request = link.begin();
      if (frame.status === 'recovering') assert.equal(frame.result, undefined);
      if (frame.result) receipt = frame.result;
      if (request) {
        const move = link.advance(request.nonce);
        if (move.code) { assert.equal(value, undefined); value = move.code; }
        if (move.ready) assert.equal(link.acknowledge({ ...request, code: value }), true);
      }
      advance(frame.delay / 1000);
    }
    assert(missed);
    assert.deepEqual(receipt, { tool: 'code', sequence: 1, verified: true, value: '00123456' });
    assert.equal((await step()).result, undefined);
    assert.deepEqual(generated, ['code']);
    assert.equal(link.health().used, 1);
    assert.equal(link.visit('poll', owner).verified, 1);
    const gap = wire.findIndex(item => item.action === action);
    assert.equal(wire[gap + 1].action, 'poll');
    for (const a of ['allow', 'answer', 'confirm']) {
      const attempts = wire.filter(item => item.action === a);
      assert.equal(attempts.length, a === action && moment === 'before' ? 2 : 1);
      assert.deepEqual(attempts[0], attempts.at(-1));
    }
  });
}

test('İzin isteği hiç ulaşmadıysa yalnızca durum sorulur; yeni izin üretilmez', async t => {
  const { link, step, wire } = setup(t, { fault(a) { if (a === 'allow') throw new Interrupted(); } });
  assert.equal((await step()).status, 'recovering');
  assert.equal((await step()).status, 'closed');
  assert.deepEqual(wire.map(w => w.action), ['allow', 'poll']);
  assert.equal(link.catalog().status, 'closed');
});

test('İlk onay yanıtı atlandıktan sonra ikinci istek gelirse doğru iki sonuç ayrılır', async t => {
  const { step, generated, link } = setup(t, { simulate: true });
  await step();
  const first = link.begin();
  await step(); await step();
  const { code } = link.advance(first.nonce);
  assert.equal((await step()).status, 'checking');
  assert.equal((await step()).simulated, true);
  assert.equal(link.health().verified, 0);
  assert.equal(link.acknowledge({ ...first, code }), true);
  const second = link.begin('dice');
  const next = await step();
  assert.deepEqual(next.result, { tool: 'code', sequence: 1, verified: true, value: code });
  assert.equal(next.tool, 'dice');
  assert.equal(next.recovered, true);
  await step();
  const { dice } = link.advance(second.nonce);
  await step();
  assert.equal((await step()).status, 'confirmed');
  assert.equal(link.acknowledge({ ...second, dice }, 'dice'), true);
  assert.deepEqual((await step()).result, { tool: 'dice', sequence: 2, verified: true, value: dice });
  assert.deepEqual(generated, ['code', 'dice']);
});

test('İstemci alındısı yokken sekme onayı ve sıra artışı başarı sayılmaz', async t => {
  const { step, link, advance } = setup(t, { simulate: true });
  await step(); const first = link.begin();
  await step(); await step(); link.advance(first.nonce);
  await step(); await step();
  assert.equal((await step()).status, 'confirmed');
  advance(REQUEST_TIMEOUT / 1000);
  assert.equal(link.health().attempt.failure, 'timeout');
  assert.equal(link.begin('dice').sequence, 2);
  const next = await step();
  assert.equal(next.verified, 0);
  assert.equal(next.result.verified, false);
  assert.equal(next.result.value, undefined);
  assert.equal(link.acknowledge({ ...first, code: '00123456' }), false);
});

test('Tekrarlanan kayıpta aynı yanıt en fazla iki kere iletilir, ilk süre sınırı değişmez', async t => {
  const { step, link, advance, generated, wire } = setup(t, {
    fault(a, when) { if (a === 'answer' && when === 'before') throw new Interrupted(); }
  });
  await step(); link.begin();
  let reply;
  for (let i = 0; i < 25; i++) {
    reply = await step();
    if (reply.status === 'failed') break;
    advance(0.5);
  }
  assert.equal(reply.failure, 'timeout');
  assert.equal(link.health().failed, 1);
  assert.equal(link.health().verified, 0);
  assert.deepEqual(generated, ['code']);
  assert.equal(wire.filter(w => w.action === 'answer').length, 2);
});

test('Uzun kesinti ve sekmenin arka planda durması izin süresini uzatamaz', async t => {
  const { step, link, advance, generated, wire } = setup(t);
  await step(); link.begin();
  advance(HEARTBEAT_TIMEOUT / 1000);
  assert.equal((await step()).status, 'lost');
  assert.equal(link.health().reason, 'heartbeat');
  assert.deepEqual(generated, []);
  assert.equal(wire.length, 1);
});

test('Aralıksız geçici hatada yoklamalar sınırlı ve giderek seyrektir', async t => {
  const { step, advance, wire, generated } = setup(t, {
    fault(a) { if (a === 'poll') throw new Interrupted(); }
  });
  assert.equal((await step()).status, 'idle');
  let previous = 0;
  for (let i = 0; i < 6; i++) {
    const frame = await step();
    assert.equal(frame.status, 'recovering');
    assert(frame.delay >= previous);
    previous = frame.delay;
    advance(frame.delay / 1000);
  }
  assert.equal((await step()).status, 'lost');
  assert.equal(wire.filter(item => item.action === 'allow').length, 1);
  assert.deepEqual(generated, []);
});

test('Kurtarma sırasında iptal, yeni izne eski yanıtı taşımaz', async t => {
  const { step, link, owner, controller, wire } = setup(t, {
    fault(a, when) { if (a === 'answer' && when === 'before') throw new Interrupted(); }
  });
  await step(); link.begin(); await step(); await step();
  controller.abort();
  link.visit('revoke', owner);
  link.visit('allow', hash(ticket()));
  await assert.rejects(step(), { name: 'AbortError' });
  assert.equal(wire.at(-1).action, 'answer');
  assert.equal(link.health().used, 0);
});

test('Durum kontrolü sırasında istek kimliği değişirse aynı yanıt bile gönderilmez', async t => {
  let lost = false;
  const { step, link, wire } = setup(t, {
    fault(a, when, reply) {
      if (a === 'answer' && when === 'before') { lost = true; throw new Interrupted(); }
      if (lost && a === 'poll' && reply) reply.nonce = hash(reply.nonce).slice(0, 32);
    }
  });
  await step(); link.begin(); await step(); await step();
  await assert.rejects(step(), /doğrulanamadı/);
  assert.equal(wire.at(-1).action, 'poll');
  assert.equal(link.health().verified, 0);
});

test('Yalnızca geçici taşıma hataları yeniden durum sorgusuna izin verir', async t => {
  const mock = t.mock.method(globalThis, 'fetch');
  for (const status of [408, 500, 502, 503, 504]) {
    mock.mock.mockImplementationOnce(async () => new Response('', { status }));
    await assert.rejects(post('link/poll', {}), Interrupted);
  }
  for (const status of [200, 400, 401, 403, 404]) {
    mock.mock.mockImplementationOnce(async () => new Response(status === 200 ? '{' : '{"status":"invalid"}', { status }));
    await assert.rejects(post('link/poll', {}), error => !(error instanceof Interrupted));
  }
});
