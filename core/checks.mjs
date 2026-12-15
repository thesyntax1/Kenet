import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { catalog, CoreError, nonce, readonly, resolve } from './contract.mjs';
import { profiles } from './profiles.mjs';
import { verifyList } from './executor.mjs';
import { Core, limits } from './manager.mjs';

const atlas = 'atlas__open_nodes';
const pusula = 'pusula__open_nodes';
const owner = () => randomBytes(24).toString('hex');
const code = message => error => error instanceof CoreError && error.message === message;

// Controllable transport boundary. All policy, locking, expiry, receipts and
// failure isolation run through the same manager as the real stdio tests.
function fixture(t) {
  const key = owner();
  let now = 1_000_000;
  const calls = [];
  const hook = {};
  const core = new Core({ now: () => now, async inspect(source, { entry, authorize, signal }) {
    const health = { status: 'ready', at: now, ping: 1, discovered: 9 };
    if (!entry) {
      if (hook.unhealthy === source.id) throw new CoreError('offline');
      return { health };
    }
    if (hook.before) await hook.before(signal);
    authorize();
    calls.push(entry.route);
    if (hook.after) await hook.after(signal);
    const values = hook.values ?? { project: source.title, openTasks: 23 };
    return { health, result: { review: false, values } };
  } });
  t.after(() => core.close());
  const revision = () => core.scope().revision;
  const allow = (route, enabled = true) => core.setAccess(key, revision(), route, enabled);
  const req = (route, extra) => ({ route, revision: revision(), operation: nonce(), ...extra });
  return { core, key, hook, calls, allow, req, advance: n => { now += n; }, view: () => core.view(key) };
}

test('Yol tekildir; kısmi ad veya tek açık proje aynı adlı araçlar arasında seçim yapamaz', () => {
  const sources = profiles();
  const index = catalog(sources);
  assert.equal(index.size, 5);
  assert.equal(resolve(index, pusula).source.id, 'pusula');
  assert.throws(() => resolve(index, 'open_nodes'), code('ambiguous'));
  assert.throws(() => resolve(index, 'kenet_kilit_kontrolu'), code('qualified_required'));
  for (const name of ['atlas', 'atlas__open', 'ATLAS__open_nodes', '__proto__', 'atlas__delete_entities']) {
    assert.throws(() => resolve(index, name), code('unknown'));
  }
  assert.throws(() => catalog([sources[0], sources[0]]), code('bad_profile'));
  assert.throws(() => catalog([{ ...sources[1], id: 'atlas__extra' }]), code('bad_profile'));
  assert.throws(() => catalog([{ ...sources[1], tools: [...sources[1].tools, ...sources[1].tools] }]), code('bad_profile'));
});

test('Yalnız incelenmiş şema ve salt okunur işlemler; sunucu metni yönlendirme veya izin vermez', () => {
  const source = profiles()[1];
  const { name, inputSchema, outputSchema } = source.tools[0];
  const def = { name, inputSchema, outputSchema, annotations: readonly, description: 'untrusted' };
  const list = { tools: [def, { ...def, name: 'unknown_tool' }] };
  assert.equal(verifyList(source, list).size, 2);
  assert.equal(catalog([source]).size, 1);
  for (const mutate of [
    l => { l.nextCursor = 'more'; }, l => { l.tools.shift(); }, l => { l.tools.push(l.tools[0]); },
    l => { l.tools[0].annotations.readOnlyHint = false; }, l => { l.tools[0].annotations.openWorldHint = true; },
    l => { l.tools[0].execution = { taskSupport: 'required' }; }, l => { delete l.tools[0].outputSchema; },
    l => { l.tools[0].inputSchema.properties.path = { type: 'string' }; },
    l => { l.tools[0].outputSchema.properties.relations.items.additionalProperties = true; },
    l => { l.tools[0].inputSchema.required = []; }
  ]) {
    const copy = structuredClone(list);
    mutate(copy);
    assert.throws(() => verifyList(source, copy), code('incompatible'));
  }
});

test('Tarama izin değildir; ikinci sekme ve başka hedef, alt sürece ulaşamaz', async t => {
  const { core, key, req, allow, calls, view } = fixture(t);
  assert.throws(() => allow(atlas), code('unavailable'));
  await core.scan();
  assert.equal(view().mode, 'free');
  assert.deepEqual(core.scope().routes, []);
  await assert.rejects(core.fromMcp(req(atlas)), code('forbidden'));
  const stale = req(atlas);
  allow(atlas);
  const other = owner();
  const foreign = core.view(other);
  assert.equal(foreign.mode, 'other');
  assert.ok(foreign.tools.every(t => !t.enabled));
  assert.deepEqual(foreign.events, []);
  assert.throws(() => core.setAccess(other, foreign.revision, pusula, true), code('locked'));
  assert.throws(() => core.release(other), code('locked'));
  await assert.rejects(core.scan(other), code('locked'));
  await assert.rejects(core.fromPanel(other, req(atlas)), code('locked'));
  await assert.rejects(core.fromMcp(req(pusula)), code('forbidden'));
  await assert.rejects(core.fromMcp(req('open_nodes')), code('ambiguous'));
  await assert.rejects(core.fromMcp(stale), code('changed'));
  await assert.rejects(core.fromMcp(req(atlas, { arguments: { names: ['Pusula'] } })), code('invalid'));
  assert.equal(view().used, 0);
  assert.deepEqual(calls, []);
  core.release(key);
  assert.equal(view().mode, 'free');
});

test('Süre ilk izinden başlar; yeni araç eklemek, canlılık yoklaması veya tekrar tarama süreyi yenilemez', async t => {
  const { core, key, allow, advance, view, req } = fixture(t);
  await core.scan();
  allow(atlas);
  const first = req(atlas);
  for (let i = 0; i < 29; i++) { advance(30_000); core.heartbeat(key); }
  await core.scan(key);
  allow(pusula);
  assert.equal(view().remainingMs, 30_000);
  advance(30_000);
  core.heartbeat(key);
  assert.equal(view().mode, 'free');
  assert.equal(view().events[0].type, 'expired');
  allow(atlas);
  await assert.rejects(core.fromMcp(first), code('changed'));
  advance(limits.idleMs - 1);
  core.heartbeat(owner());
  assert.equal(view().mode, 'mine');
  advance(1);
  assert.equal(view().events[0].type, 'idle');
  assert.deepEqual(core.scope().routes, []);
});

test('Çakışma ve tekrar koruması panel ile MCP arasında ortaktır; iletişim kaybında yeniden çağrı yok', async t => {
  const { core, key, hook, allow, req, calls, view } = fixture(t);
  await core.scan();
  allow(atlas); allow(pusula);
  const hold = Promise.withResolvers();
  hook.after = () => hold.promise;
  const first = req(atlas);
  const started = core.fromPanel(key, first);
  try {
    await assert.rejects(core.fromMcp(first), code('duplicate'));
    await assert.rejects(core.fromMcp(req(pusula)), code('busy'));
    await assert.rejects(core.scan(key), code('busy'));
  } finally { hold.resolve(); }
  assert.equal((await started).values.project, 'Atlas');
  await assert.rejects(core.fromMcp({ ...first, route: pusula }), code('duplicate'));
  assert.equal(view().used, 1);
  hook.after = () => { throw new Error('private-diagnostic'); };
  await assert.rejects(core.fromMcp(req(pusula)), code('unverified'));
  assert.deepEqual(calls, [atlas, pusula]);
  assert.deepEqual(core.scope().routes, [atlas]);
  const text = JSON.stringify(view());
  for (const value of [key, first.operation, 'private-diagnostic', 'openTasks":23', 'observations']) assert.ok(!text.includes(value));
});

test('İzni kapatıp yeni proje açmak, eski işlem kimliğini ilk süresi bitene kadar geçerli kılmaz', async t => {
  const { core, key, req, allow, calls, advance } = fixture(t);
  await core.scan(); allow(atlas);
  const first = req(atlas);
  await core.fromMcp(first);
  core.release(key); allow(pusula);
  await assert.rejects(core.fromMcp(req(pusula, { operation: first.operation })), code('duplicate'));
  assert.deepEqual(calls, [atlas]);
  advance(limits.minutes * 60_000);
  allow(pusula);
  await core.fromMcp(req(pusula, { operation: first.operation }));
  assert.deepEqual(calls, [atlas, pusula]);
});

for (const stage of ['before', 'after']) {
  test(`İzin ${stage === 'before' ? 'göndermeden önce' : 'gönderdikten sonra'} kalkınca geç yanıt yayımlanmaz`, async t => {
    const { core, key, hook, allow, req, calls, view } = fixture(t);
    await core.scan(); allow(atlas); allow(pusula);
    const gate = Promise.withResolvers();
    let signal;
    hook[stage] = value => { signal = value; return gate.promise; };
    const pending = core.fromMcp(req(atlas));
    allow(atlas, false);
    gate.resolve();
    await assert.rejects(pending, code('changed'));
    assert.equal(signal.aborted, true);
    assert.deepEqual(calls, stage === 'before' ? [] : [atlas]);
    assert.deepEqual(core.scope().routes, [pusula]);
    assert.equal(view().events[0].type, 'stopped');
    assert.ok(!view().events.some(row => row.type === 'verified'));
    core.release(key);
  });
}

test('İstemci iptali ve beklerken biten izin; geçerli sonuç teslim edilmez', async t => {
  const { core, hook, allow, req, advance, calls, view } = fixture(t);
  await core.scan(); allow(atlas);
  const ctrl = new AbortController();
  hook.after = () => ctrl.abort();
  await assert.rejects(core.fromMcp(req(atlas, { signal: ctrl.signal })), code('cancelled'));
  assert.deepEqual(core.scope().routes, [atlas]);
  hook.after = () => advance(limits.idleMs);
  await assert.rejects(core.fromMcp(req(atlas)), code('changed'));
  assert.deepEqual(core.scope().routes, []);
  assert.deepEqual(calls, [atlas, atlas]);
  assert.ok(!view().events.some(e => e.type === 'verified'));
});

test('Diğer projeye ait veya fazladan alanlı sonuç tek bağlantıyı kapatır; iyileşme yeniden izin gerektirir', async t => {
  const { core, key, hook, allow, req, view } = fixture(t);
  await core.scan(); allow(atlas); allow(pusula);
  for (const value of [{ project: 'Pusula', openTasks: 5 }, { project: 'Atlas', openTasks: 5, raw: 'unexpected' }]) {
    hook.values = value;
    await assert.rejects(core.fromMcp(req(atlas)), code('unverified'));
    assert.deepEqual(core.scope().routes, [pusula]);
    assert.equal(view().sources.find(s => s.id === 'atlas').health.status, 'unverified');
    assert.throws(() => allow(atlas), code('unavailable'));
    await core.scan(key);
    await assert.rejects(core.fromMcp(req(atlas)), code('forbidden'));
    allow(atlas);
  }
  hook.unhealthy = 'pusula';
  await core.scan(key);
  assert.deepEqual(core.scope().routes, [atlas]);
  hook.values = null;
  assert.equal((await core.fromMcp(req(atlas))).values.project, 'Atlas');
});

test('Kota tüm yollar için ortaktır; 20. sonuç geçerli, 21. girişim kapalı, günlük sınırlı', async t => {
  const { core, key, allow, req, view, calls } = fixture(t);
  await core.scan(); allow(atlas); allow(pusula);
  for (let i = 0; i < limits.calls; i++) {
    const reply = i % 2 ? await core.fromMcp(req(atlas)) : await core.fromPanel(key, req(pusula));
    assert.equal(reply.review, false);
  }
  assert.equal(view().events[0].type, 'limit');
  assert.equal(view().mode, 'free');
  await assert.rejects(core.fromMcp(req(atlas)), code('forbidden'));
  assert.equal(calls.length, 20);
  allow(atlas);
  core.release(key);
  assert.equal(view().events.length, limits.history);
});

test('Katalog değişikliği kalıcı kayıt başarılı olursa yayımlanır; eski sürüm ve izin taşınmaz', async t => {
  const { core, key, view, allow, req } = fixture(t);
  await core.scan();
  const { revision } = view();
  const state = core.scope();
  const oldRoutes = core.routes;
  let writes = 0;
  const change = { remove: 'atlas', persist: () => writes++ };
  assert.throws(() => core.updateCatalog(revision, { ...change, persist() { throw Error('test'); } }), /test/);
  assert.deepEqual(core.scope(), state);
  assert.equal(core.routes, oldRoutes);
  allow(atlas);
  const previous = req(atlas);
  await core.fromMcp(previous);
  assert.throws(() => core.updateCatalog(view().revision, change), code('granted'));
  core.release(key);
  assert.throws(() => core.updateCatalog(revision, change), code('changed'));
  assert.equal(writes, 0);
  core.updateCatalog(view().revision, change);
  assert.equal(writes, 1);
  assert.equal(core.routes.has(atlas), false);
  assert.deepEqual(core.scope().routes, []);
  allow(pusula);
  await assert.rejects(core.fromMcp(req(pusula, { operation: previous.operation })), code('duplicate'));
});
