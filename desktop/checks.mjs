import assert from 'node:assert/strict';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { appendFileSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { pathToFileURL } from 'node:url';
import { createInterface } from 'node:readline';
import test from 'node:test';
import pkg from './package.json' with { type: 'json' };

// The Windows job runs these tests again against the installed resources.
const runtime = process.env.KENET_TEST_RUNTIME ?? join(import.meta.dirname, 'src-tauri/runtime');
const node = join(runtime, process.platform === 'win32' ? 'node.exe' : 'node');
const args = ['--no-global-search-paths', 'desktop/worker.mjs'];
const keys = size => randomBytes(size).toString('hex');
const atlas = 'atlas__open_nodes', pusula = 'pusula__open_nodes';
const routes = ['studio__kenet_arayuz_boyutu', 'studio__kenet_modul_haritasi', 'studio__kenet_kilit_kontrolu', atlas, pusula];

function options(dir) {
  const env = { PATH: runtime, TEMP: dir, TMP: dir, TMPDIR: dir };
  if (process.platform === 'win32') Object.assign(env, { SystemRoot: process.env.SystemRoot, WINDIR: process.env.WINDIR });
  return { cwd: runtime, windowsHide: true, env, timeout: 60_000 };
}

function start(t, data) {
  const dir = mkdtempSync(join(tmpdir(), 'Kenet sınama '));
  const appData = data ?? mkdtempSync(join(tmpdir(), 'Kenet bağlantılar '));
  const opts = options(dir);
  opts.env.KENET_APP_DATA = appData;
  const child = spawn(node, args, opts);
  const exit = once(child, 'close');
  const replies = new Map();
  let n = 0, diagnostics = '';
  child.stderr.on('data', chunk => { diagnostics += chunk; });
  createInterface({ input: child.stdout }).on('line', line => {
    const [key, data] = line.split('\t');
    const pending = replies.get(+key);
    assert.ok(pending, 'Beklenmeyen veya yinelenen yanıt');
    replies.delete(+key);
    assert.ok(Buffer.byteLength(line) < 64 * 1024);
    for (const privateValue of [pending.owner, pending.operation, 'MEMORY_FILE_PATH', 'observations', 'node_modules', dir, appData]) {
      if (privateValue) assert.ok(!data.includes(privateValue));
    }
    pending.resolve(JSON.parse(data));
  });
  child.on('close', () => {
    for (const item of replies.values()) item.reject(Error('Core yanıt vermeden kapandı.'));
  });
  const assertClean = () => assert.deepEqual(readdirSync(dir), [], 'Geçici grafik işlem sonunda silinmeli');
  const close = async () => {
    if (!child.stdin.writableEnded) child.stdin.end();
    assert.deepEqual(await exit, [0, null], diagnostics);
    assert.equal(diagnostics, '');
    assertClean();
  };
  t.after(async () => {
    try { await close(); }
    finally {
      rmSync(dir, { recursive: true, force: true });
      if (!data) rmSync(appData, { recursive: true, force: true });
    }
  });
  const owner = keys(24);
  const send = (action, fields = {}) => new Promise((resolve, reject) => {
    const command = { action, owner, ...fields };
    replies.set(++n, { resolve, reject, owner: command.owner, operation: command.operation });
    child.stdin.write(`${n}\t${JSON.stringify(command)}\n`);
  });
  return { send, child, owner, assertClean, close };
}

test('Paket kendi Node sürümünü, yerel arayüzü ve yalnızca gerekli bileşenleri taşır', () => {
  const ui = name => readFileSync(join(import.meta.dirname, 'frontend', name), 'utf8');
  assert.equal(execFileSync(node, ['-v'], { ...options(tmpdir()), encoding: 'utf8' }).trim(), 'v' + pkg.engines.node);
  assert.match(ui('index.html'), /Bu bilgisayar · Alfa 3/);
  assert.match(ui('index.html'), /id="directory"/);
  assert.doesNotMatch(ui('index.html'), /@\w+@/);
  assert.match(ui('transport.js'), /\.invoke\('panel'/);
  assert.doesNotMatch(ui('app.js') + ui('transport.js') + ui('directory.js') + ui('read-ui.js'), /\bfetch\(|\/api\/|WebSocket/);
  assert.deepEqual(readdirSync(runtime, { withFileTypes: true }).filter(e => e.isDirectory()).map(e => e.name).sort(),
    ['core', 'desktop', 'lab', 'node_modules', 'site']);
  for (const file of ['NODE-LICENSE.txt', 'site/fonts/OFL-manrope.txt', 'core/panel.mjs', 'lab/memory/node_modules/@modelcontextprotocol/server-memory/LICENSE']) {
    assert.ok(existsSync(join(runtime, file)), file);
  }
  for (const file of ['core/serve.mjs', 'core/ipc.mjs', 'core/http.mjs', 'core/gateway.mjs', 'lab/studio/run.mjs', '.kenet', '.env', '.git', 'PROJECT_MEMORY.md']) {
    assert.equal(existsSync(join(runtime, file)), false, file);
  }
});

test('Kapalı başlar; serbest hedef, sunucu argümanı, bozuk istek veya başka pencere kabul etmez', async t => {
  const { send } = start(t);
  assert.deepEqual(await send('durum'), { error: 'forbidden' });
  const { state } = await send('baslat');
  assert.equal(state.mode, 'free');
  assert.deepEqual(state.sources.map(s => s.health.discovered), [3, 9, 9]);
  assert.deepEqual(state.tools.map(s => s.route), routes);
  assert.ok(state.tools.every(t => !t.enabled));
  const target = { route: atlas, revision: state.revision };
  assert.equal((await send('cagir', { ...target, operation: keys(16) })).error, 'forbidden');
  assert.deepEqual(await send('izin', { ...target, owner: keys(24) }), { error: 'forbidden' });
  for (const [action, fields] of [
    ['baslat', { owner: 'x' }], ['durum', { url: 'x' }], ['komut', { command: 'x' }], ['tara', { route: atlas }],
    ['izin', { ...target, route: 'open_nodes' }], ['izin', { ...target, route: 'atlas__delete_entities' }],
    ['izin', { ...target, path: '../other' }], ['kaldir', { route: atlas }], ['cagir', target],
    ['cagir', { ...target, operation: keys(16), arguments: { names: ['Pusula'] } }]
  ]) assert.deepEqual(await send(action, fields), { error: 'invalid' });
  assert.equal((await send('durum')).state.mode, 'free');
});

test('Gerçek paket: beş hedefte 20 doğrulanmış okuma, yinelenen işlem ve 21. çağrı reddi', async t => {
  const { send } = start(t);
  let { state } = await send('baslat');
  for (const route of routes) {
    const answer = await send('izin', { route, revision: state.revision });
    assert.equal(answer.error, undefined);
    state = answer.state;
  }
  const counts = new Map();
  for (let i = 0; i < 20; i++) {
    const route = routes[i % routes.length];
    const fields = { route, revision: state.revision, operation: keys(16) };
    const result = await send('cagir', fields);
    assert.equal(result.error, undefined);
    const { report } = result;
    assert.equal(report.route, route);
    assert.equal(report.review, false);
    const v = report.values;
    if (route === routes[0]) assert.equal(v.files, 16);
    else if (route === routes[1]) assert.deepEqual([v.modules, v.links], [7, 11]);
    else if (route === routes[2]) assert.deepEqual([v.matched, v.direct, v.total], [3, 3, 15]);
    else {
      assert.equal(v.project, route === atlas ? 'Atlas' : 'Pusula');
      if (counts.has(route)) assert.equal(v.openTasks, counts.get(route));
      counts.set(route, v.openTasks);
    }
    state = result.state;
    if (i === 0) assert.equal((await send('cagir', fields)).error, 'duplicate');
    if (i < 19) assert.equal(state.used, i + 1);
  }
  assert.notEqual(counts.get(atlas), counts.get(pusula));
  assert.equal(state.mode, 'free');
  assert.equal((await send('cagir', { revision: state.revision, route: atlas, operation: keys(16) })).error, 'forbidden');
});

// Only the explicitly requested, post-install run gets a result. Keep it
// separate from the mixed regression run above, with its own worker and data.
if (process.env.KENET_TEST_RUNTIME && process.env.KENET_ATLAS_PROBE === 'true') {
  test('Kurulu Kenet: tek sentetik Atlas okuması, kapsam, tekrar ve iptal denetimi', async t => {
    assert.ok(process.env.GITHUB_OUTPUT);
    const { send, close } = start(t);
    const { state: initial } = await send('baslat');
    assert.equal(initial.mode, 'free');
    assert.ok(initial.library.available);
    assert.deepEqual(initial.library.items, []);
    const { state } = await send('izin', { route: atlas, revision: initial.revision });
    assert.deepEqual(state.tools.filter(t => t.enabled).map(t => t.route), [atlas]);
    const target = { route: atlas, revision: state.revision };
    const request = { ...target, operation: keys(16) };
    async function denied(fields, reason) {
      const reply = await send('cagir', fields);
      assert.equal(reply.error, reason);
      assert.equal(reply.report, undefined);
      return reply.state;
    }
    await denied({ ...request, owner: keys(24) }, 'forbidden');
    const outside = await denied({ ...request, route: pusula }, 'forbidden');
    assert.equal(outside.used, 0);

    const { error, report, state: read } = await send('cagir', request);
    assert.equal(error, undefined);
    assert.equal(read.used, 1);
    assert.equal(report.route, atlas);
    assert.equal(report.review, false);
    const { openTasks } = report.values;
    assert.ok(Number.isInteger(openTasks) && openTasks >= 1 && openTasks <= 99);
    assert.deepEqual(report.values, { project: 'Atlas', openTasks });

    const replay = await denied(request, 'duplicate');
    assert.equal(replay.used, 1);
    const { state: revoked } = await send('kaldir', target);
    assert.equal(revoked.mode, 'free');
    await denied({ route: atlas, revision: revoked.revision, operation: keys(16) }, 'forbidden');
    const { state: final } = await send('durum');
    assert.deepEqual(final.events.map(e => e.type), ['revoke', 'verified', 'grant', 'scan']);
    assert.equal(final.events[1].route, atlas);
    await close();
    // Never export the report, private identifiers or MCP text to Actions.
    appendFileSync(process.env.GITHUB_OUTPUT, `atlas_open_tasks=${openTasks}\n`);
  });
}

test('Önceki izni veya pencereyi devralmaz, sürmekte olan okumanın önüne iptal geçer', async t => {
  const { send, assertClean } = start(t);
  const old = (await send('baslat')).state.revision;
  const { revision } = (await send('izin', { route: atlas, revision: old })).state;
  assert.equal((await send('cagir', { route: atlas, revision: old, operation: keys(16) })).error, 'changed');
  assert.equal((await send('cagir', { route: pusula, revision, operation: keys(16) })).error, 'forbidden');
  const pending = send('cagir', { route: atlas, revision, operation: keys(16) });
  const closed = await send('kaldir', { route: atlas, revision });
  assert.equal(closed.state.mode, 'free');
  const result = await pending;
  assert.equal(result.error, 'changed');
  assert.equal(result.report, undefined);
  assertClean(); // Do not defer cleanup until a later scan or application exit.
  const scanned = await send('tara');
  assert.equal((await send('izin', { route: pusula, revision: scanned.state.revision })).state.mode, 'mine');
  const other = { owner: keys(24) };
  const reload = await send('baslat', other);
  assert.equal(reload.state.mode, 'free');
  assert.deepEqual(await send('durum'), { error: 'forbidden' });
  const grant = await send('izin', { ...other, route: pusula, revision: reload.state.revision });
  assert.equal(grant.state.mode, 'mine');
  assert.equal((await send('kapat', other)).state.mode, 'free');
});

test('Kapanışta yarım kalan ileti çağrı sayılmaz, açık okuma ve geçici kayıt temizlenir', async t => {
  const { send, child, owner } = start(t);
  const initial = await send('baslat');
  const { state } = await send('izin', { revision: initial.state.revision, route: atlas });
  const message = { action: 'cagir', owner, revision: state.revision, route: atlas, operation: keys(16) };
  child.stdin.end(`3\t${JSON.stringify(message)}\n4\t{"action":"durum"`);
});

test('Bozuk, aşırı uzun veya tekrar eden çerçeve özel kanalı kapatır', () => {
  for (const input of ['{}\n', '1\t' + 'x'.repeat(545), '1\t{}\n1\t{}\n']) {
    const result = spawnSync(node, args, { ...options(tmpdir()), input, encoding: 'utf8' });
    assert.equal(result.status, 1, result.stderr);
    assert.equal(result.stderr, '');
  }
});

const istanbul = { title: 'Türkiye saati', kind: 'clock', zone: 'Europe/Istanbul' };
const tokyo = { title: 'Tokyo ofisi', kind: 'clock', zone: 'Asia/Tokyo' };
async function add(send, revision, config) {
  const trial = await send('baglanti_sina', { revision, config });
  assert.equal(trial.error, undefined);
  assert.match(trial.ticket, /^[0-9a-f]{32}$/);
  const reply = await send('baglanti_kaydet', { revision, ticket: trial.ticket });
  assert.equal(reply.error, undefined);
  assert.match(reply.saved, /^c-[0-9a-f]{16}$/);
  assert.notEqual(reply.state.revision, revision);
  assert.equal(reply.state.mode, 'free');
  return reply;
}

// Give restarts separate temp roots but the same application data directory.
async function withStorage(t, run) {
  const data = mkdtempSync(join(tmpdir(), 'Kenet yerel kayıt '));
  const instances = [];
  try {
    await run(() => {
      const app = start(t, data);
      instances.push(app);
      return app;
    }, join(data, 'connections.sqlite'));
  } finally {
    try { await Promise.all(instances.map(app => app.close())); }
    finally { rmSync(data, { recursive: true, force: true }); }
  }
}

test('Bağlantı ekleme iki adımlıdır; yalnız sınanan kayıt, aynı pencere ve sürümle bir kez kaydolur', async t => {
  const { send } = start(t);
  const { state: initial } = await send('baslat');
  const { revision } = initial;
  assert.ok(initial.library.available);
  assert.deepEqual(initial.library.items, []);
  for (const config of [
    { ...istanbul, title: '  ' }, { ...istanbul, title: 'Örnek\n1' }, { ...istanbul, title: '<script>' },
    { ...istanbul, zone: '../../foo' }, { ...istanbul, command: 'anything' },
    { kind: 'http', title: 'Yerel', port: 3000, url: 'https://example.invalid' },
    { kind: 'http', title: 'Yerel', port: 3000, headers: {} },
    ...[0, 80, 1023, 1.5, 65536, '3333', null].map(port => ({ kind: 'http', title: 'Yerel', port }))
  ]) assert.deepEqual(await send('baglanti_sina', { revision, config }), { error: 'invalid' });
  assert.deepEqual(await send('baglanti_sil', { revision, source: 'atlas' }), { error: 'invalid' });
  assert.equal((await send('baglanti_sina', { revision, config: { ...istanbul, title: '  aTLas  ' } })).error, 'taken');
  const trial = await send('baglanti_sina', { revision, config: istanbul });
  assert.deepEqual(trial.inspection.names, ['kenet_saat']);
  assert.deepEqual(trial.state.library.items, []);
  assert.deepEqual(trial.state.tools.map(t => t.route), routes);
  const proof = { revision, ticket: trial.ticket };
  assert.equal((await send('baglanti_kaydet', { ...proof, config: tokyo })).error, 'invalid');
  assert.equal((await send('baglanti_kaydet', { ...proof, owner: keys(24) })).error, 'forbidden');
  const owner = keys(24);
  await send('baslat', { owner });
  assert.equal((await send('baglanti_kaydet', { ...proof, owner })).error, 'stale');
  const next = await send('baglanti_sina', { owner, revision, config: tokyo });
  const confirm = { owner, revision, ticket: next.ticket };
  const both = await Promise.all([send('baglanti_kaydet', confirm), send('baglanti_kaydet', confirm)]);
  assert.equal(both.filter(r => r.saved).length, 1);
  assert.equal(both.filter(r => r.error === 'changed').length, 1);
  const saved = both.find(r => r.saved);
  assert.deepEqual(saved.state.library.items, [{ id: saved.saved, ...tokyo }]);
  const latest = { owner, revision: saved.state.revision };
  assert.equal((await send('baglanti_sina', { ...latest, config: { ...istanbul, title: 'TOKYO OFİSİ' } })).error, 'taken');
  assert.equal((await send('baglanti_sina', { ...latest, config: { ...tokyo, title: 'Japonya' } })).error, 'exists');
  assert.equal((await send('baglanti_kaydet', { ...latest, ticket: next.ticket })).error, 'stale');
});

test('İki saat aynı MCP adını kullanır; kayıtlar kalıcı, her izin geçici ve doğru bölgeye bağlıdır', t =>
  withStorage(t, async (launch, file) => {
    const app = launch();
    const { send, owner } = app;
    const first = await add(send, (await send('baslat')).state.revision, istanbul);
    const second = await add(send, first.state.revision, tokyo);
    const tr = first.saved + '__kenet_saat', jp = second.saved + '__kenet_saat';
    assert.deepEqual(second.state.tools.map(t => t.route), [...routes, tr, jp]);
    let revision = second.state.revision;
    const operation = keys(16);
    assert.equal((await send('cagir', { route: tr, revision, operation })).error, 'forbidden');
    revision = (await send('izin', { route: tr, revision })).state.revision;
    assert.equal((await send('baglanti_sil', { revision, source: first.saved })).error, 'granted');
    assert.equal((await send('baglanti_sina', { revision, config: tokyo })).error, 'granted');
    assert.equal((await send('cagir', { route: jp, revision, operation })).error, 'forbidden');
    assert.equal((await send('cagir', { route: tr, revision, operation, arguments: { zone: tokyo.zone } })).error, 'invalid');
    const result = await send('cagir', { route: tr, revision, operation });
    assert.equal(result.report.values.city, 'İstanbul');
    assert.equal(result.report.values.offset, 'UTC+03:00');
    assert.match(result.report.values.hour, /^\d\d:\d\d:\d\d$/);
    assert.equal((await send('cagir', { route: tr, revision, operation })).error, 'duplicate');
    await app.close();
    const db = new DatabaseSync(file, { readOnly: true });
    const rows = db.prepare('SELECT settings FROM connections ORDER BY rowid').all();
    db.close();
    assert.deepEqual(rows.map(row => JSON.parse(row.settings)), [istanbul, tokyo]);
    for (const value of [owner, revision, operation]) assert.equal(readFileSync(file).includes(value), false);
    const reopened = launch();
    const { state } = await reopened.send('baslat');
    assert.deepEqual(state.library.items, second.state.library.items);
    assert.equal(state.mode, 'free');
    assert.ok(state.tools.every(t => !t.enabled));
    assert.deepEqual(state.sources.map(s => s.health.discovered), [3, 9, 9, 1, 1]);
    revision = (await reopened.send('izin', { route: jp, revision: state.revision })).state.revision;
    const other = await reopened.send('cagir', { route: jp, revision, operation: keys(16) });
    assert.equal(other.report.values.city, 'Tokyo');
    assert.equal(other.report.values.offset, 'UTC+09:00');
    revision = (await reopened.send('kapat')).state.revision;
    const removed = await reopened.send('baglanti_sil', { revision, source: first.saved });
    assert.deepEqual(removed.state.tools.map(t => t.route), [...routes, jp]);
    assert.equal((await reopened.send('izin', { route: tr, revision: removed.state.revision })).error, 'invalid');
    await reopened.close();
    const after = (await launch().send('baslat')).state;
    assert.deepEqual(after.library.items.map(item => item.id), [second.saved]);
    assert.deepEqual(after.tools.map(t => t.route), [...routes, jp]);
  }));

// A controlled loopback-only MCP peer. No real provider, credentials or external network.
async function localServer(t) {
  const peer = { messages: [], mode: 'json' };
  const server = createServer(async (req, res) => {
    let body = '';
    for await (const chunk of req) body += chunk;
    const msg = JSON.parse(body || '{}');
    peer.messages.push({ path: req.url, headers: req.headers, method: msg.method ?? req.method, body });
    if (req.method === 'DELETE') {
      if (peer.hold === 'DELETE') { peer.started.resolve(); return; }
      return res.writeHead(204).end();
    }
    if (msg.method === 'tools/call') {
      if (peer.mode === 'lose') return res.destroy();
      if (peer.mode === 'moved') return res.writeHead(307, { Location: '/other' }).end();
      if (peer.mode === 'auth_on_call') return res.writeHead(401).end();
      if (peer.mode === 'huge') return res.writeHead(200, { 'content-type': 'application/json' }).end('x'.repeat(270000));
    }
    if (peer.mode === 'redirect') return res.writeHead(307, { Location: '/elsewhere' }).end();
    if (peer.mode === 'auth') return res.writeHead(401).end('ignored');
    if (peer.mode === 'large') return res.writeHead(200, { 'content-type': 'application/json' }).end('x'.repeat(270000));
    if (peer.mode === 'hold' || peer.hold === msg.method) { peer.started.resolve(); return; }
    if (peer.mode === 'slow' && msg.method === 'tools/list') return;
    if (peer.mode === 'chunks') {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.write(' '.repeat(140000));
      return res.end(' '.repeat(140000));
    }
    if (msg.method === 'notifications/initialized') return res.writeHead(202).end();
    const init = msg.method === 'initialize';
    const names = peer.mode === 'duplicate' ? ['read', 'read'] : ['read', 'delete_everything'];
    if (msg.method === 'tools/list') peer.onList?.();
    const result = init ? {
      protocolVersion: '2025-11-25', serverInfo: peer.info ?? { name: 'local-example', version: '1.0.0' },
      capabilities: { tools: {} }, instructions: 'untrusted-server-content'
    } : msg.method === 'tools/call' ? peer.answer(msg.params) : {
      tools: peer.tools ?? names.map(name => ({ name, description: 'untrusted-server-content', inputSchema: { type: 'object' } }))
    };
    if (!init && peer.mode === 'paged') result.nextCursor = '2';
    if (!init && peer.mode === 'max') result.tools = Array.from({ length: 128 }, (_, i) =>
      ({ name: `tool_${i}`.padEnd(128, 'x'), inputSchema: { type: 'object' } }));
    const answer = { jsonrpc: '2.0', id: msg.id, result };
    const frame = JSON.stringify(!init && peer.mode === 'change' ?
      [{ jsonrpc: '2.0', method: 'notifications/tools/list_changed' }, answer] : answer);
    const sse = peer.mode === 'sse';
    if (init) res.setHeader('mcp-session-id', 'temporary-only');
    if (peer.mode === 'rotate' && msg.method === 'tools/list') res.setHeader('mcp-session-id', 'different');
    res.writeHead(200, { 'content-type': sse ? 'text/event-stream' : 'application/json' });
    res.end(sse ? `event: message\ndata: ${frame}\n\n` : frame);
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => { server.close(); server.closeAllConnections(); });
  peer.config = { kind: 'http', title: 'Yerel kontrol', port: server.address().port };
  return peer;
}

test('Yerel HTTP: açık deneme ve listeleme dışında istek yok, araç veya sunucu metni yetkiye dönüşmez', async t => {
  const peer = await localServer(t);
  await withStorage(t, async (launch, file) => {
    const app = launch();
    const { send } = app;
    const { revision } = (await send('baslat')).state;
    const trial = await send('baglanti_sina', { revision, config: peer.config });
    assert.deepEqual(trial.inspection?.names, ['read', 'delete_everything']);
    assert.ok(!JSON.stringify(trial).includes('untrusted-server-content'));
    const saved = await send('baglanti_kaydet', { revision, ticket: trial.ticket });
    assert.deepEqual(saved.state.tools.map(t => t.route), routes);
    assert.equal((await send('izin', { revision: saved.state.revision, route: saved.saved + '__read' })).error, 'invalid');
    await send('tara');
    await app.close();
    for (const value of ['delete_everything', 'untrusted-server-content', 'temporary-only']) {
      assert.equal(readFileSync(file).includes(value), false);
    }
    const next = launch();
    const { state } = await next.send('baslat');
    assert.deepEqual(state.library.items, [{ id: saved.saved, ...peer.config }]);
    const expected = ['initialize', 'notifications/initialized', 'tools/list', 'DELETE'];
    assert.deepEqual(peer.messages.map(m => m.method), expected);
    peer.mode = 'sse';
    const list = await next.send('baglanti_listele', { source: saved.saved, revision: state.revision });
    assert.deepEqual(list.inspection, trial.inspection);
    assert.equal(list.ticket, undefined);
    assert.deepEqual(peer.messages.map(m => m.method), expected.concat(expected));
    for (const { headers, path, method, body } of peer.messages) {
      assert.equal(path, '/mcp');
      assert.equal(headers.authorization, undefined);
      assert.equal(headers.cookie, undefined);
      assert.equal(headers['mcp-session-id'], method === 'initialize' ? undefined : 'temporary-only');
      assert.ok(!body.includes(peer.config.title) && !body.includes(next.owner));
    }
  });
});

test('Yerel MCP: yönlendirme, kimlik doğrulama, büyük yanıt, yinelenen ad ve pencere değişimi kapalı kalır', async t => {
  const peer = await localServer(t);
  const { send } = start(t);
  const { revision } = (await send('baslat')).state;
  const trial = () => send('baglanti_sina', { revision, config: peer.config });
  for (const [mode, error] of [
    ['redirect', 'redirect'], ['auth', 'auth'], ['large', 'too_large'], ['chunks', 'too_large'],
    ['paged', 'too_large'], ['duplicate', 'incompatible'], ['change', 'incompatible']
  ]) {
    peer.mode = mode;
    const res = await trial();
    assert.equal(res.error, error, mode);
    assert.equal(res.ticket, undefined);
    assert.equal(res.state.library.items.length, 0);
  }
  assert.ok(peer.messages.every(m => m.path === '/mcp' &&
    ['initialize', 'notifications/initialized', 'tools/list', 'DELETE'].includes(m.method)));
  peer.mode = 'hold';
  peer.started = Promise.withResolvers();
  const inFlight = trial();
  await Promise.race([peer.started.promise, inFlight]);
  assert.equal((await trial()).error, 'busy');
  assert.equal((await send('izin', { route: atlas, revision })).error, 'busy');
  const reload = await send('baslat', { owner: keys(24) });
  assert.equal(reload.state.library.items.length, 0);
  assert.deepEqual(await inFlight, { error: 'forbidden' });
});

test('Yerel MCP: yanıt vermeyen liste isteği süresinde durur ve tekrar gönderilmez', async t => {
  const peer = await localServer(t);
  peer.mode = 'slow';
  const { send } = start(t);
  const { revision } = (await send('baslat')).state;
  const result = await send('baglanti_sina', { revision, config: peer.config });
  assert.equal(result.error, 'timeout');
  assert.equal(result.ticket, undefined);
  assert.equal(result.state.busy, null);
  assert.deepEqual(peer.messages.map(m => m.method), ['initialize', 'notifications/initialized', 'tools/list']);
});

test('100 kişisel kayıt: sadece paketli saatler taranır, 128 ad kanala sığar, 101. kayıt reddedilir', async t => {
  const peer = await localServer(t);
  peer.mode = 'max';
  await withStorage(t, async (launch, file) => {
    const first = launch();
    const { library } = (await first.send('baslat')).state;
    await first.close();
    const db = new DatabaseSync(file);
    const put = db.prepare('INSERT INTO connections (id,settings) VALUES (?,?)');
    db.exec('BEGIN');
    for (let i = 0; i < 99; i++) {
      const title = `Şehir ${i}`.padEnd(24, 'ğ');
      const config = i === 4 ? peer.config : i < 4 ?
        { title, kind: 'clock', zone: Object.keys(library.cities)[i] } :
        { title, kind: 'http', port: 1024 + (peer.config.port - 1024 + i) % (65536 - 1024) };
      put.run('c-' + keys(8), JSON.stringify(config));
    }
    db.exec('COMMIT'); db.close();
    const fill = launch();
    const initial = (await fill.send('baslat')).state;
    assert.equal(initial.library.items.length, 99);
    const last = await add(fill.send, initial.revision, tokyo);
    assert.equal(last.state.library.items.length, 100);
    await fill.close();
    const { send } = launch();
    const { state } = await send('baslat');
    assert.deepEqual(state.library.items, last.state.library.items);
    assert.deepEqual(state.sources.map(s => s.health.discovered), [3, 9, 9, 1, 1, 1, 1, 1]);
    assert.equal(state.tools.length, 10);
    assert.ok(state.tools.every(t => !t.enabled));
    assert.equal(peer.messages.length, 0);
    const list = await send('baglanti_listele', { revision: state.revision, source: state.library.items[4].id });
    assert.equal(list.inspection.names.length, 128);
    assert.equal(list.inspection.names[0].length, 128);
    assert.deepEqual(list.state.tools, state.tools);
    const config = { kind: 'clock', zone: 'UTC', title: 'UTC' };
    assert.equal((await send('baglanti_sina', { revision: state.revision, config })).error, 'capacity');
    const removed = await send('baglanti_sil', { revision: state.revision, source: state.library.items[4].id });
    assert.equal(removed.state.library.items.length, 99);
    assert.equal((await send('baglanti_sina', { revision: removed.state.revision, config })).error, 'clock_limit');
  });
});

test('İkinci süreç ve bozuk kayıt: düzenleme kapalıdır, özgün veritabanı üzerine yazılmaz', t =>
  withStorage(t, async (launch, file) => {
    const first = launch();
    await add(first.send, (await first.send('baslat')).state.revision, istanbul);
    async function blocked() {
      const app = launch();
      const { state } = await app.send('baslat');
      assert.equal(state.library.available, false);
      assert.deepEqual(state.library.items, []);
      assert.deepEqual(state.tools.map(t => t.route), routes);
      assert.equal((await app.send('baglanti_sina', { revision: state.revision, config: tokyo })).error, 'storage');
      await app.close();
    }
    await blocked();
    await first.close();
    const db = new DatabaseSync(file);
    db.prepare('INSERT INTO connections (id,settings) VALUES (?,?)').run('c-' + keys(8),
      JSON.stringify({ ...tokyo, command: 'invalid' }));
    db.close();
    const before = readFileSync(file);
    await blocked();
    assert.ok(before.equals(readFileSync(file)));
  }));

const empty = { type: 'object', properties: {}, additionalProperties: false };
const annotations = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
const statusTool = { name: 'get_status', annotations, inputSchema: empty };
const sumTool = { name: 'get-sum', annotations, inputSchema: {
  type: 'object', properties: { a: { type: 'number' }, b: { type: 'number' } }, required: ['a', 'b']
} };
const content = text => ({ content: [{ type: 'text', text }] });
const calls = peer => peer.messages.filter(m => m.method === 'tools/call');

async function readyPeer(t) {
  const peer = await localServer(t);
  peer.tools = [statusTool, sumTool, { ...statusTool, name: 'delete_everything' }];
  peer.answer = ({ name, arguments: args }) => content(name === 'get-sum' ? String(args.a + args.b) : 'ok');
  return peer;
}

async function review(send, target, tool = 'get_status', values = {}) {
  const list = await send('baglanti_listele', target);
  assert.equal(list.error, undefined);
  assert.match(list.listing, /^[0-9a-f]{32}$/);
  const preview = await send('baglanti_hazirla', { ...target, listing: list.listing, tool, values });
  assert.equal(preview.error, undefined);
  const { confirmation } = preview;
  assert.equal(confirmation.source, target.source);
  assert.equal(confirmation.name, tool);
  assert.deepEqual(confirmation.args, values);
  assert.equal(confirmation.ttl, 60_000);
  assert.notEqual(list.listing, confirmation.ticket);
  return { ...target, ticket: confirmation.ticket };
}

test('Bağımsız örnek süreç: gerçek SDK ile durum, sürüm ve iki sayının toplamı yalnızca birer onayla gelir', async t => {
  const example = spawn(node, ['--no-global-search-paths', 'desktop/example.mjs'], options(tmpdir()));
  const exit = once(example, 'close');
  t.after(async () => { example.kill(); await exit; });
  const first = await createInterface({ input: example.stdout })[Symbol.asyncIterator]().next();
  const port = Number(/Port: (\d+)$/.exec(first.value)?.[1]);
  assert.ok(port > 1023);
  const browser = await fetch(`http://127.0.0.1:${port}/mcp`, { method: 'POST', body: '{}',
    headers: { origin: 'https://example.invalid', 'content-type': 'application/json' } });
  assert.equal(browser.status, 403);
  const { send } = start(t);
  const saved = await add(send, (await send('baslat')).state.revision, { title: 'Örnek', kind: 'http', port });
  const target = { source: saved.saved, revision: saved.state.revision };
  for (const [tool, values, expected] of [
    ['get_status', {}, { status: 'Hazır' }], ['get_server_version', {}, { version: '1.0.0' }],
    ['get-sum', { a: -17, b: 28 }, { total: 11 }]
  ]) {
    const request = await review(send, target, tool, values);
    const { reading, error, state } = await send('baglanti_cagir', request);
    assert.equal(error, undefined);
    assert.equal(reading.name, tool);
    assert.deepEqual(reading.result, expected);
    assert.equal(state.mode, 'free');
    assert.equal(state.events[0].type, 'local_result');
    assert.deepEqual(state.tools.map(t => t.route), routes);
    assert.equal((await send('baglanti_cagir', request)).error, 'stale');
  }
});

test('Yerel tek okuma: liste, kaydetme ve ipucu yetki değildir; yalnızca sabit şema ve eylemler sunulur', async t => {
  const peer = await readyPeer(t);
  peer.tools.push(
    { ...statusTool, name: 'get_server_status', annotations: { readOnlyHint: true } },
    { ...statusTool, name: 'get_health', annotations: { ...annotations, destructiveHint: true } },
    { ...statusTool, name: 'health_check', execution: { taskSupport: 'optional' } },
    { ...statusTool, name: 'get_version', inputSchema: { type: 'object', properties: { path: { type: 'string' } } } },
    { ...statusTool, name: 'get_server_version', outputSchema: { ...empty, $ref: 'other' } },
    { ...sumTool, name: 'get_sum', inputSchema: { ...sumTool.inputSchema, 'x-mcp-header': 'not-allowed' } }
  );
  const { send } = start(t);
  const { revision } = (await send('baslat')).state;
  const trial = await send('baglanti_sina', { revision, config: peer.config });
  assert.deepEqual(trial.inspection.compatible.map(t => t.name), ['get_status', 'get-sum']);
  assert.equal(trial.listing, undefined);
  assert.equal(calls(peer).length, 0);
  const saved = await send('baglanti_kaydet', { revision, ticket: trial.ticket });
  const target = { revision: saved.state.revision, source: saved.saved };
  for (const [ticket, code] of [[keys(16), 'stale'], [trial.ticket, 'stale']]) {
    assert.equal((await send('baglanti_cagir', { ...target, ticket })).error, code);
  }
  const list = async () => (await send('baglanti_listele', target)).listing;
  assert.equal((await send('baglanti_cagir', { ...target, ticket: await list() })).error, 'stale');
  const listing = await list();
  const prepare = (tool, values) => send('baglanti_hazirla', { ...target, listing, tool, values });
  for (const input of [{ a: 1, b: 2, path: 'x' }, { a: 1e6, b: 3 }, { a: '1', b: '3' }, { a: 0.5, b: 1 }]) {
    assert.equal((await prepare('get-sum', input)).error, 'invalid');
  }
  assert.equal((await prepare('delete_everything', {})).error, 'unsupported');
  assert.equal((await prepare('get_status', {})).error, 'stale');
  assert.equal((await send('baglanti_hazirla', { ...target, listing: await list(), tool: 'get_status', values: { a: 1, b: 2 } })).error, 'invalid');
  const request = await review(send, target);
  for (const swap of [{ tool: 'get-sum' }, { port: peer.config.port }, { arguments: {} }, { operation: keys(16) }]) {
    assert.equal((await send('baglanti_cagir', { ...request, ...swap })).error, 'invalid');
  }
  assert.equal((await send('baglanti_cagir', { ...request, owner: keys(24) })).error, 'forbidden');
  await send('kapat');
  assert.equal((await send('baglanti_cagir', request)).error, 'stale');
  assert.equal(calls(peer).length, 0);
});

test('Aynı MCP adı, iki port: hedef kilidi, çift tıklama, JSON ve olay akışı, yeniden açılış', async t => {
  const a = await readyPeer(t), b = await readyPeer(t);
  b.config.title = 'Diğer ekip';
  b.mode = 'sse';
  await withStorage(t, async (launch, file) => {
    const app = launch();
    const { send } = app;
    const first = await add(send, (await send('baslat')).state.revision, a.config);
    const second = await add(send, first.state.revision, b.config);
    const target = { source: second.saved, revision: second.state.revision };
    const select = { a: 472, b: -19 };
    const wrong = await review(send, target, 'get-sum', select);
    assert.equal((await send('baglanti_cagir', { ...wrong, source: first.saved })).error, 'changed');
    const request = await review(send, target, 'get-sum', select);
    assert.equal(calls(a).length + calls(b).length, 0);
    const both = await Promise.all([send('baglanti_cagir', request), send('baglanti_cagir', request)]);
    assert.equal(both.filter(r => r.error === 'busy' || r.error === 'stale').length, 1);
    const ok = both.find(r => r.reading);
    assert.deepEqual(ok.reading.result, { total: 453 });
    assert.equal(ok.reading.source, target.source);
    assert.equal(calls(a).length, 0);
    assert.equal(calls(b).length, 1);
    assert.deepEqual(b.messages.slice(-5).map(m => m.method), ['initialize', 'notifications/initialized', 'tools/list', 'tools/call', 'DELETE']);
    assert.deepEqual(JSON.parse(calls(b)[0].body).params, { name: 'get-sum', arguments: select });
    assert.equal(calls(b)[0].headers['mcp-session-id'], 'temporary-only');
    assert.ok(b.messages.every(m => m.headers['x-kenet-example'] === undefined));
    assert.equal(calls(b)[0].headers.authorization, undefined);
    assert.equal(calls(b)[0].headers.cookie, undefined);
    assert.ok(!JSON.stringify(ok.state).includes('"total":453'));
    const stale = await review(send, target);
    await app.close();
    for (const value of [stale.ticket, 'get-sum', 'temporary-only', 'get_status']) {
      assert.equal(readFileSync(file).includes(value), false);
    }
    const opened = launch();
    const state = (await opened.send('baslat')).state;
    assert.equal((await opened.send('baglanti_cagir', { ...stale, revision: state.revision })).error, 'stale');
    assert.equal(calls(b).length, 1);
  });
});

test('Onaydan sonra kimlik, izin ipucu, açıklama, şema veya liste değişirse çağrı gönderilmez', async t => {
  const peer = await readyPeer(t);
  const { send } = start(t);
  const saved = await add(send, (await send('baslat')).state.revision, peer.config);
  const target = { source: saved.saved, revision: saved.state.revision };
  for (const change of [
    () => { peer.info = { name: 'different', version: '1.0.0' }; },
    () => { peer.info = { name: 'local-example', version: '1.0.1' }; },
    () => { peer.tools[0] = { ...statusTool, annotations: { ...annotations, readOnlyHint: false } }; },
    () => { peer.tools[0] = { ...statusTool, description: 'untrusted-server-content' }; },
    () => { peer.tools[0] = { ...statusTool, inputSchema: { ...empty, additionalProperties: true } }; },
    () => { peer.tools.push(sumTool); },
    () => { peer.mode = 'change'; }
  ]) {
    peer.info = undefined; peer.tools = [statusTool];
    const approved = await review(send, target);
    change();
    const reply = await send('baglanti_cagir', approved);
    assert.equal(reply.error, 'definition');
    assert.equal(reply.state.events[0].type, 'local_skipped');
    assert.equal(reply.reading, undefined);
    assert.equal((await send('baglanti_cagir', approved)).error, 'stale');
  }
  assert.equal(calls(peer).length, 0);
});

test('Yanlış sonuç, metin dışı içerik veya sunucu hatası ne gösterilir ne de tekrarlanır', async t => {
  const peer = await readyPeer(t);
  const { send } = start(t);
  const saved = await add(send, (await send('baslat')).state.revision, peer.config);
  const target = { source: saved.saved, revision: saved.state.revision };
  const args = { a: 6, b: 7 };
  const poison = 'untrusted-server-content';
  let sent = 0;
  for (const [wrong, code] of [
    [content('12'), 'bad_result'], [content(`<script>${poison}</script>`), 'bad_result'],
    [{ ...content('13'), isError: true }, 'tool_error'], [{ ...content('13'), structuredContent: { sum: 13 } }, 'bad_result'],
    [{ content: [{ type: 'image', data: 'YQ==', mimeType: 'image/png' }] }, 'bad_result'],
    [{ content: [...content('13').content, ...content(poison).content] }, 'bad_result']
  ]) {
    peer.answer = () => wrong;
    const approved = await review(send, target, 'get-sum', args);
    const reply = await send('baglanti_cagir', approved);
    assert.equal(reply.error, code);
    assert.equal(reply.reading, undefined);
    assert.equal(reply.state.events[0].type, 'local_unknown');
    assert.ok(!JSON.stringify(reply).includes(poison));
    assert.equal((await send('baglanti_cagir', approved)).error, 'stale');
    assert.equal(calls(peer).length, ++sent);
  }
});

test('Tek okuma öncesi iptal gönderimi, sonrasındaki iptal geç sonucu engeller', async t => {
  const peer = await readyPeer(t);
  const { send } = start(t);
  const saved = await add(send, (await send('baslat')).state.revision, peer.config);
  const target = { source: saved.saved, revision: saved.state.revision };
  for (const phase of ['tools/list', 'tools/call']) {
    const approved = await review(send, target);
    peer.started = Promise.withResolvers(); peer.hold = phase;
    const pending = send('baglanti_cagir', approved);
    await Promise.race([peer.started.promise, pending]);
    assert.equal((await send('baglanti_sil', target)).error, 'busy');
    assert.equal((await send('izin', { revision: target.revision, route: atlas })).error, 'busy');
    await send('kapat');
    const result = await pending;
    assert.equal(result.error, phase === 'tools/list' ? 'cancelled' : 'uncertain');
    assert.equal(result.reading, undefined);
    assert.equal(calls(peer).length, phase === 'tools/list' ? 0 : 1);
    assert.equal((await send('baglanti_cagir', approved)).error, 'stale');
    peer.hold = undefined;
  }
});

test('Listeleme ve onay süreleri ayrıdır; son istekten hemen önce süre tekrar denetlenir', async t => {
  const peer = await readyPeer(t);
  const { Connections } = await import(pathToFileURL(join(runtime, 'desktop/connections.mjs')));
  const { Core } = await import(pathToFileURL(join(runtime, 'core/manager.mjs')));
  const dir = mkdtempSync(join(tmpdir(), 'Kenet onay '));
  let now = 0;
  const manager = new Connections(dir, [], () => now);
  const core = new Core({ sources: [] });
  t.after(() => { manager.close(); core.close(); rmSync(dir, { recursive: true, force: true }); });
  const owner = keys(24);
  const send = (action, fields) => manager.dispatch(core, { owner, revision: core.scope().revision, action, ...fields });
  const trial = await send('baglanti_sina', { config: peer.config });
  const { saved: source } = await send('baglanti_kaydet', { ticket: trial.ticket });
  const { listing } = await send('baglanti_listele', { source });
  now += 120_000;
  await assert.rejects(send('baglanti_hazirla', { source, listing, tool: 'get_status', values: {} }), /stale/);
  const expired = await review(send, { source });
  now += 60_000;
  await assert.rejects(send('baglanti_cagir', expired), /stale/);
  const late = await review(send, { source });
  peer.onList = () => { now += 60_001; };
  await assert.rejects(send('baglanti_cagir', late), /stale/);
  assert.equal(calls(peer).length, 0);
});

test('Uygulamadan örnek: sabit ayrı süreç, geçici adres, tek çağrı kaydı ve kalıcı kayıt yok', async t => {
  const { send } = start(t);
  const { revision, events } = (await send('baslat')).state;
  assert.deepEqual(events.map(e => e.type), ['scan']);
  const startExample = async () => {
    const trial = await send('baglanti_ornek', { revision });
    assert.equal(trial.error, undefined);
    assert.equal(trial.ticket, undefined);
    assert.equal(trial.sample.id, 'example');
    assert.equal(trial.sample.kind, 'http');
    assert.ok(trial.sample.port > 1023);
    assert.equal(trial.state.library.items.length, 0);
    assert.equal(trial.state.revision, revision);
    assert.deepEqual(trial.inspection.compatible.map(tool => tool.kind).sort(), ['status', 'sum', 'version']);
    return trial;
  };
  for (const fields of [{ port: 1444 }, { command: 'x' }, { config: istanbul }]) {
    assert.equal((await send('baglanti_ornek', { revision, ...fields })).error, 'invalid');
  }
  const { listing, sample } = await startExample();
  assert.deepEqual(Object.keys(sample).sort(), ['id', 'kind', 'port', 'title']);
  const otherLocalClient = await fetch(`http://127.0.0.1:${sample.port}/mcp`, {
    method: 'POST', body: '{}', headers: { 'content-type': 'application/json' }
  });
  assert.equal(otherLocalClient.status, 403);
  assert.equal((await send('baglanti_sil', { revision, source: sample.id })).error, 'invalid');
  const request = { revision, source: sample.id, tool: 'get-sum', values: { a: 17, b: 25 } };
  const first = await send('baglanti_hazirla', { ...request, listing, values: { a: 7, b: 15 } });
  assert.equal(first.confirmation.port, sample.port);
  assert.deepEqual(first.state.events, events);
  assert.deepEqual((await send('kapat')).state.events, events);
  const run = ticket => send('baglanti_cagir', { revision, source: sample.id, ticket });
  assert.equal((await run(first.confirmation.ticket)).error, 'stale');
  const next = await startExample();
  const second = await send('baglanti_hazirla', { ...request, listing: next.listing });
  assert.deepEqual(second.state.events, events);
  const result = await run(second.confirmation.ticket);
  assert.deepEqual(result.reading.result, { total: 42 });
  assert.deepEqual(result.state.library.items, []);
  assert.equal(result.state.mode, 'free');
  const [{ at }] = result.state.events;
  assert.ok(Number.isSafeInteger(at));
  assert.deepEqual(result.state.events, [{ type: 'local_result', at, source: 'example', method: 'get-sum' }, ...events]);
  const replay = await run(second.confirmation.ticket);
  assert.equal(replay.error, 'stale');
  assert.deepEqual(replay.state.events, result.state.events);
  // Leaving while a third peer is still open exercises worker EOF cleanup.
  await startExample();
});

test('Yapılandırılmış örnek: belirli sürüm, kapalı şehir seçimi, iki biçimin ve seçilen verinin eşleşmesi', async t => {
  const peer = await readyPeer(t);
  peer.info = { name: 'mcp-servers/everything', version: '2.4.0' };
  const shape = properties => ({ ...empty, properties, required: Object.keys(properties) });
  peer.tools = [{ name: 'get-structured-content', annotations,
    inputSchema: shape({ location: { type: 'string', enum: ['New York', 'Chicago', 'Los Angeles'] } }),
    outputSchema: shape({ temperature: { type: 'number' }, conditions: { type: 'string' }, humidity: { type: 'number' } })
  }];
  const { send } = start(t);
  const saved = await add(send, (await send('baslat')).state.revision, peer.config);
  const target = { source: saved.saved, revision: saved.state.revision };
  assert.equal((await send('baglanti_listele', target)).listing, undefined);
  peer.info.version = '2.4.1';
  const { listing } = await send('baglanti_listele', target);
  const tool = peer.tools[0].name;
  const invalid = await send('baglanti_hazirla', { ...target, listing, tool, values: { location: 'Ankara' } });
  assert.equal(invalid.error, 'invalid');
  assert.equal(calls(peer).length, 0);
  const chicago = { temperature: 36, conditions: 'Light rain / drizzle', humidity: 82 };
  const ny = { temperature: 33, conditions: 'Cloudy', humidity: 82 };
  const extra = { ...chicago, note: 'untrusted-server-content' };
  for (const [value, mirror] of [[ny, ny], [chicago, ny], [extra, extra], [chicago, chicago]]) {
    peer.answer = () => ({ ...content(JSON.stringify(mirror)), structuredContent: value });
    const approved = await review(send, target, tool, { location: 'Chicago' });
    const answer = await send('baglanti_cagir', approved);
    if (value !== chicago || mirror !== chicago) {
      assert.equal(answer.error, 'bad_result');
      assert.equal(answer.reading, undefined);
    } else assert.deepEqual(answer.reading.result, { temperature: 36, condition: 'Hafif yağmur', humidity: 82 });
  }
  assert.equal(calls(peer).length, 4);
});

test('Kopan, yönlendiren, giriş isteyen, büyük veya geç yanıt: gönderim belirsizse bile tekrar yok', async t => {
  const peer = await readyPeer(t);
  const { send } = start(t);
  const saved = await add(send, (await send('baslat')).state.revision, peer.config);
  const target = { source: saved.saved, revision: saved.state.revision };
  let sent = 0;
  for (const mode of ['rotate', 'lose', 'moved', 'auth_on_call', 'huge', 'cleanup']) {
    const request = await review(send, target);
    peer.mode = mode;
    if (mode === 'cleanup') { peer.started = Promise.withResolvers(); peer.hold = 'DELETE'; }
    const pending = send('baglanti_cagir', request);
    if (mode === 'cleanup') {
      // The tool has replied correctly, but cancellation wins before delivery.
      await Promise.race([peer.started.promise, pending]);
      await send('kapat');
    }
    const reply = await pending;
    const neverSent = mode === 'rotate';
    assert.equal(reply.error, neverSent ? 'incompatible' : 'uncertain', mode);
    assert.equal(reply.state.events[0].type, neverSent ? 'local_skipped' : 'local_unknown');
    assert.equal(reply.reading, undefined);
    assert.equal((await send('baglanti_cagir', request)).error, 'stale');
    if (!neverSent) sent++;
    assert.equal(calls(peer).length, sent, mode);
    assert.ok(peer.messages.every(m => m.path === '/mcp' && !m.headers.authorization));
    peer.mode = 'json';
  }
});
