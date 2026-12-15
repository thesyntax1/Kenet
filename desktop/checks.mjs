import assert from 'node:assert/strict';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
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

function start(t) {
  const dir = mkdtempSync(join(tmpdir(), 'Kenet sınama '));
  const child = spawn(node, args, options(dir));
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
    for (const privateValue of [pending.owner, pending.operation, 'MEMORY_FILE_PATH', 'observations', 'node_modules', dir]) {
      if (privateValue) assert.ok(!data.includes(privateValue));
    }
    pending.resolve(JSON.parse(data));
  });
  child.on('close', () => {
    for (const item of replies.values()) item.reject(Error('Core yanıt vermeden kapandı.'));
  });
  const assertClean = () => assert.deepEqual(readdirSync(dir), [], 'Geçici grafik işlem sonunda silinmeli');
  t.after(async () => {
    child.stdin.end();
    try {
      assert.deepEqual(await exit, [0, null], diagnostics);
      assert.equal(diagnostics, '');
      assertClean();
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
  const owner = keys(24);
  const send = (action, fields = {}) => new Promise((resolve, reject) => {
    const command = { action, owner, ...fields };
    replies.set(++n, { resolve, reject, owner: command.owner, operation: command.operation });
    child.stdin.write(`${n}\t${JSON.stringify(command)}\n`);
  });
  return { send, child, owner, assertClean };
}

test('Paket kendi Node sürümünü, yerel arayüzü ve yalnızca gerekli bileşenleri taşır', () => {
  const ui = name => readFileSync(join(import.meta.dirname, 'frontend', name), 'utf8');
  assert.equal(execFileSync(node, ['-v'], { ...options(tmpdir()), encoding: 'utf8' }).trim(), 'v' + pkg.engines.node);
  assert.match(ui('index.html'), /Bu bilgisayar · Alfa/);
  assert.doesNotMatch(ui('index.html'), /@\w+@/);
  assert.match(ui('transport.js'), /\.invoke\('panel'/);
  assert.doesNotMatch(ui('app.js') + ui('transport.js'), /\bfetch\(|\/api\/|WebSocket/);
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
