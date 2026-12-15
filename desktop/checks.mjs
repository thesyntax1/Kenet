import assert from 'node:assert/strict';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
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
  assert.match(ui('index.html'), /Bu bilgisayar · Alfa 2/);
  assert.match(ui('index.html'), /id="directory"/);
  assert.doesNotMatch(ui('index.html'), /@\w+@/);
  assert.match(ui('transport.js'), /\.invoke\('panel'/);
  assert.doesNotMatch(ui('app.js') + ui('transport.js') + ui('directory.js'), /\bfetch\(|\/api\/|WebSocket/);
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
    if (req.method === 'DELETE') return res.writeHead(204).end();
    if (peer.mode === 'redirect') return res.writeHead(307, { Location: '/elsewhere' }).end();
    if (peer.mode === 'auth') return res.writeHead(401).end('ignored');
    if (peer.mode === 'large') return res.writeHead(200, { 'content-type': 'application/json' }).end('x'.repeat(270000));
    if (peer.mode === 'hold') { peer.started.resolve(); return; }
    if (peer.mode === 'slow' && msg.method === 'tools/list') return;
    if (peer.mode === 'chunks') {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.write(' '.repeat(140000));
      return res.end(' '.repeat(140000));
    }
    if (msg.method === 'notifications/initialized') return res.writeHead(202).end();
    const init = msg.method === 'initialize';
    const names = peer.mode === 'duplicate' ? ['read', 'read'] : ['read', 'delete_everything'];
    const result = init ? {
      protocolVersion: '2025-11-25', serverInfo: { name: 'local-example', version: '1.0.0' },
      capabilities: { tools: {} }, instructions: 'untrusted-server-content'
    } : { tools: names.map(name => ({ name, description: 'untrusted-server-content', inputSchema: { type: 'object' } })) };
    if (!init && peer.mode === 'paged') result.nextCursor = '2';
    if (!init && peer.mode === 'max') result.tools = Array.from({ length: 128 }, (_, i) =>
      ({ name: `tool_${i}`.padEnd(128, 'x'), inputSchema: { type: 'object' } }));
    const answer = { jsonrpc: '2.0', id: msg.id, result };
    const frame = JSON.stringify(!init && peer.mode === 'change' ?
      [{ jsonrpc: '2.0', method: 'notifications/tools/list_changed' }, answer] : answer);
    const sse = peer.mode === 'sse';
    if (init) res.setHeader('mcp-session-id', 'temporary-only');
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
