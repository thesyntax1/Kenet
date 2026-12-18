import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { BridgeError, createBridge, relayOrigin } from './client.mjs';
import { startRelay } from './relay.mjs';

// The real manager needs zod, which the desktop CI job does not install. The
// end-to-end case runs wherever the repository dependencies are present.
const Core = await import('../../core/manager.mjs').then(module => module.Core).catch(() => null);

const owner = () => randomBytes(24).toString('hex');
const token = () => randomBytes(24).toString('base64url');
const route = 'atlas__open_nodes';

async function until(check, ms = 4_000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const value = check();
    if (value) return value;
    await new Promise(resolve => setTimeout(resolve, 10));
  }
  throw new Error('timeout');
}

// Stand-in for the Core: the bridge may only use scope() and fromPanel().
function stand(routes, values = { openTasks: 19 }) {
  const calls = [];
  let allowed = routes;
  return {
    calls,
    allow(next) { allowed = next; },
    scope: () => ({ revision: 'a'.repeat(32), routes: allowed }),
    async fromPanel(_owner, request) {
      calls.push(request.route);
      return { route: request.route, at: 1_000, ms: 12, review: false, values };
    }
  };
}

function serve(t, options) {
  return startRelay(options).then(relay => {
    t.after(() => relay.close());
    return relay;
  });
}

test('a relay must be HTTPS or loopback HTTP, without credentials or query', () => {
  assert.equal(relayOrigin('https://kosucu.example/api/'), 'https://kosucu.example/api');
  assert.equal(relayOrigin('http://127.0.0.1:4325'), 'http://127.0.0.1:4325');
  for (const bad of ['http://kosucu.example', 'ftp://kosucu.example', 'https://user:pw@kosucu.example',
    'https://kosucu.example/?oturum=1', 'https://kosucu.example/#x', 'kosucu.example']) {
    assert.throws(() => relayOrigin(bad), BridgeError, bad);
  }
});

test('a bridge needs a page owner, a bounded token and named routes', () => {
  const core = stand([]);
  for (const bad of ['', 'a'.repeat(47), 'A'.repeat(48)]) {
    assert.throws(() => createBridge({ core, owner: bad, relay: 'https://r.example', token: token(), routes: [route] }), BridgeError);
  }
  for (const bad of ['', 'kisa', 'x'.repeat(16), 'a b'.repeat(20)]) {
    assert.throws(() => createBridge({ core, owner: owner(), relay: 'https://r.example', token: bad, routes: [route] }), BridgeError);
  }
  for (const bad of [undefined, [], ['yok'], [route, route], Array(33).fill(route)]) {
    assert.throws(() => createBridge({ core, owner: owner(), relay: 'https://r.example', token: token(), routes: bad }), BridgeError);
  }
});

test('an approved route returns one report over the outbound poll', async t => {
  const relay = await serve(t, { token: token(), wait: 300 });
  const core = stand([route]);
  const bridge = createBridge({ core, owner: owner(), relay: relay.url, token: relay.token, routes: [route], wait: 300 });
  const stop = new AbortController();
  const running = bridge.run(stop.signal);
  t.after(() => { stop.abort(); return running.catch(() => {}); });
  const job = relay.push(route);
  const reply = await until(() => relay.replies.find(item => item.id === job.id));
  assert.deepEqual(reply.report.values, { openTasks: 19 });
  assert.equal(reply.report.route, route);
  assert.equal(core.calls.length, 1);
  assert.equal(bridge.stats.calls, 1);
});

test('a granted route that was not named for the bridge is still refused', async t => {
  const relay = await serve(t, { token: token(), wait: 300 });
  const core = stand([route, 'pusula__open_nodes']);
  const bridge = createBridge({ core, owner: owner(), relay: relay.url, token: relay.token, routes: ['pusula__open_nodes'], wait: 300 });
  const stop = new AbortController();
  const running = bridge.run(stop.signal);
  t.after(() => { stop.abort(); return running.catch(() => {}); });
  const job = relay.push(route);
  const reply = await until(() => relay.replies.find(item => item.id === job.id));
  assert.deepEqual(reply, { id: job.id, error: 'forbidden' });
  assert.equal(core.calls.length, 0);
});

test('an unapproved route is refused without reaching the Core', async t => {
  const relay = await serve(t, { token: token(), wait: 300 });
  const core = stand([]);
  const bridge = createBridge({ core, owner: owner(), relay: relay.url, token: relay.token, routes: [route], wait: 300 });
  const stop = new AbortController();
  const running = bridge.run(stop.signal);
  t.after(() => { stop.abort(); return running.catch(() => {}); });
  const job = relay.push(route);
  const reply = await until(() => relay.replies.find(item => item.id === job.id));
  assert.deepEqual(reply, { id: job.id, error: 'forbidden' });
  assert.equal(core.calls.length, 0);
  assert.equal(bridge.stats.denied, 1);
});

test('a redelivered job never becomes a second read', async t => {
  const relay = await serve(t, { token: token(), wait: 300 });
  const core = stand([route]);
  const bridge = createBridge({ core, owner: owner(), relay: relay.url, token: relay.token, routes: [route], wait: 300 });
  const stop = new AbortController();
  const running = bridge.run(stop.signal);
  t.after(() => { stop.abort(); return running.catch(() => {}); });
  const job = relay.push(route);
  await until(() => relay.replies.some(item => item.id === job.id));
  relay.push(route, job.id);
  await new Promise(resolve => setTimeout(resolve, 400));
  assert.equal(core.calls.length, 1);
  assert.equal(relay.replies.filter(item => item.id === job.id).length, 1);
});

test('removing the grant stops the next job', async t => {
  const relay = await serve(t, { token: token(), wait: 300 });
  const core = stand([route]);
  const bridge = createBridge({ core, owner: owner(), relay: relay.url, token: relay.token, routes: [route], wait: 300 });
  const stop = new AbortController();
  const running = bridge.run(stop.signal);
  t.after(() => { stop.abort(); return running.catch(() => {}); });
  const first = relay.push(route);
  await until(() => relay.replies.some(item => item.id === first.id));
  core.allow([]);
  const second = relay.push(route);
  const reply = await until(() => relay.replies.find(item => item.id === second.id));
  assert.deepEqual(reply, { id: second.id, error: 'forbidden' });
  assert.equal(core.calls.length, 1);
});

test('a wrong token ends the bridge instead of retrying', async t => {
  const relay = await serve(t, { token: token(), wait: 300 });
  const core = stand([route]);
  const bridge = createBridge({ core, owner: owner(), relay: relay.url, token: token(), routes: [route], wait: 300 });
  await assert.rejects(bridge.run(new AbortController().signal), error => error instanceof BridgeError && error.message === 'forbidden');
  assert.equal(core.calls.length, 0);
});

test('the client adds no listening socket', { skip: process.platform !== 'linux' && 'Linux only' }, async t => {
  const listening = () => readFileSync('/proc/net/tcp', 'utf8').split('\n').slice(1)
    .filter(line => line.trim().split(/\s+/)[3] === '0A').length;
  const before = listening();
  const relay = await serve(t, { token: token(), wait: 300 });
  const core = stand([route]);
  const bridge = createBridge({ core, owner: owner(), relay: relay.url, token: relay.token, routes: [route], wait: 300 });
  const stop = new AbortController();
  const running = bridge.run(stop.signal);
  t.after(() => { stop.abort(); return running.catch(() => {}); });
  const job = relay.push(route);
  await until(() => relay.replies.some(item => item.id === job.id));
  assert.equal(listening(), before + 1); // the relay only
});

test('the same manager, grant and receipt serve the bridge', { skip: !Core && 'depo bağımlılıkları yok' }, async t => {
  const key = owner();
  let now = 1_000_000;
  const core = new Core({ now: () => now, async inspect(source, { entry, authorize }) {
    const health = { status: 'ready', at: now, ping: 1, discovered: 9 };
    if (!entry) return { health };
    authorize();
    const values = source.id === 'atlas' ? { project: 'Atlas', openTasks: 19 } : { project: 'Pusula', openTasks: 41 };
    return { health, result: { review: false, values } };
  } });
  t.after(() => core.close());
  await core.scan(key);
  const revision = () => core.scope().revision;
  assert.throws(() => core.setAccess(key, revision(), 'atlas__gateway', true));
  core.setAccess(key, revision(), route, true);
  assert.ok(core.scope().routes.includes(route));

  const relay = await serve(t, { token: token(), wait: 300 });
  const bridge = createBridge({ core, owner: key, relay: relay.url, token: relay.token, routes: [route], wait: 300 });
  const stop = new AbortController();
  const running = bridge.run(stop.signal);
  t.after(() => { stop.abort(); return running.catch(() => {}); });
  const job = relay.push(route);
  const reply = await until(() => relay.replies.find(item => item.id === job.id));
  assert.equal(reply.report.values.openTasks, 19);
  assert.equal(reply.report.review, false);
  assert.equal(core.view(key).events.filter(item => item.type === 'verified' && item.via === 'panel').length, 1);

  // Revoking the grant must be enough: no separate bridge permission exists.
  core.setAccess(key, revision(), route, false);
  const blocked = relay.push(route);
  const refused = await until(() => relay.replies.find(item => item.id === blocked.id));
  assert.deepEqual(refused, { id: blocked.id, error: 'forbidden' });
});
