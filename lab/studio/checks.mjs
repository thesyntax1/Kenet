import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { assets, fileLimit, inputs, scripts, tools } from './catalog.mjs';
import { connect, inspect, profile } from './client.mjs';
import { attemptKey, identity, schemas, summarize } from './contract.mjs';
import { createStudio } from './http.mjs';
import { measure, readInput } from './measure.mjs';

const root = resolve(import.meta.dirname, '../..');
function scratch(t) {
  const dir = mkdtempSync(join(tmpdir(), 'kenet-tools-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}
async function session(t) {
  const client = await connect();
  t.after(() => client.close());
  return client;
}

test('Ölçüm yalnızca yayın kapsamındaki dosyalara bakar; toplam, dosya boyutlarının toplamıdır', () => {
  const seen = [];
  const data = measure('boyut', name => { seen.push(name); return readInput(name); });
  assert.deepEqual(seen, assets.map(file => 'site/' + file));
  const result = summarize('boyut', schemas.boyut.parse(data));
  assert.equal(result.review, false);
  assert.equal(result.bytes, seen.reduce((n, name) => n + statSync(join(root, name)).size, 0));
  assert.equal(result.bytes, result.distribution.reduce((a, b) => a + b));
  assert.ok(result.packed > 0 && result.packed < result.bytes);
  assert.equal(readInput('../README.md'), null);
  assert.equal(readInput('.env'), null);
  assert.equal(readInput('lab/memory/package.json'), null);
  assert.throws(() => measure('hepsi'));
});

test('Eksik, büyük ve sembolik bağlantılı girdiler içerik sızdırmadan eksik ölçüm verir', async t => {
  const dir = scratch(t), source = join(dir, 'lab/studio');
  mkdirSync(source, { recursive: true });
  mkdirSync(join(dir, 'site'));
  for (const f of ['catalog.mjs', 'measure.mjs']) copyFileSync(join(import.meta.dirname, f), join(source, f));
  writeFileSync(join(dir, 'outside'), 'okunmamalı');
  writeFileSync(join(dir, 'site/app.js'), Buffer.alloc(fileLimit + 1));
  symlinkSync(join(dir, 'outside'), join(dir, 'site/link.js'));
  writeFileSync(join(dir, 'site/style.css'), 'body{}');
  const copy = await import(pathToFileURL(join(source, 'measure.mjs')));
  const result = summarize('boyut', copy.measure('boyut'));
  assert.equal(result.review, true);
  assert.equal(result.bytes, 6);
  assert.deepEqual(result.missing, assets.filter(f => f !== 'style.css'));
});

test('Statik analiz kod çalıştırmaz; döngü, kapsam dışı hedef, eksik ve bozuk modülü ayırır', () => {
  const code = {
    'link.js': `import './app.js'; import './choices.js'; import '../../bilinmeyen'; throw new Error('çalışmaz')`,
    'app.js': `export * from './choices.js'`,
    'choices.js': `import './app.js'; import('./transport.js')`,
    'once.js': 'const = ;', 'samples.js': '/* import "./app.js" */', 'transport.js': 'export const ok = true'
  };
  const reads = [];
  const data = measure('modul', name => {
    reads.push(name);
    const value = code[name.slice(5)];
    return value && Buffer.from(value);
  });
  assert.deepEqual(reads, scripts.map(file => 'site/' + file));
  assert.equal(JSON.stringify(data).includes('bilinmeyen'), false);
  assert.equal(data.files.find(f => f.file === 'once.js').state, 'syntax');
  assert.equal(data.files.find(f => f.file === 'session.js').state, 'unavailable');
  assert.deepEqual(summarize('modul', data), { review: true, links: 4, invalid: 2, outside: 1,
    cycles: ['choices.js', 'app.js'], unused: ['session.js', 'samples.js', 'transport.js'] });
});

test('Kilit sapmaları, adres ve özet bozulmaları bulunur, yabancı metin rapora girmez', () => {
  const pkg = JSON.parse(readInput('package.json'));
  const lock = JSON.parse(readInput('package-lock.json'));
  const check = () => measure('kilit', name => Buffer.from(JSON.stringify(name === 'package.json' ? pkg : lock)));
  assert.deepEqual(summarize('kilit', check()), { review: false });
  lock.packages['node_modules/zod'].version = '1.0.0';
  lock.packages['node_modules/zod'].resolved = 'https://invalid.example/not-in-report';
  lock.packages['node_modules/zod'].integrity = 'sha512-bad';
  pkg.devDependencies = { 'not-in-report': 'not-in-report' };
  const data = check();
  assert.equal(summarize('kilit', data).review, true);
  assert.equal(data.lock.aligned, false);
  assert.equal(data.lock.matched, data.lock.direct - 2);
  assert.equal(data.lock.registry, data.lock.total - 1);
  assert.equal(data.lock.integrity, data.lock.total - 1);
  assert.ok(!JSON.stringify(data).includes('not-in-report'));
  assert.equal(summarize('kilit', measure('kilit', () => Buffer.from('{'))).review, true);
});

test('Eksik, yinelenmiş, fazladan ve tutarsız sonuçlar kabul edilmez', () => {
  const data = measure('boyut');
  assert.throws(() => schemas.boyut.parse({ ...data, secret: 1 }));
  assert.throws(() => schemas.boyut.parse({ files: [] }));
  data.files[0].packed = data.files[0].bytes + 1;
  assert.throws(() => summarize('boyut', data));
  data.files[0] = data.files[1];
  assert.throws(() => summarize('boyut', data));
  const result = measure('kilit');
  result.lock.registry++;
  assert.throws(() => summarize('kilit', result));
});

test('Alt süreç ortamı ve Node izinleri yazma, alt süreç veya kapsam dışı proje okuması vermez', () => {
  const { command, args, env, cwd } = profile();
  assert.equal(env.KENET_DATA, undefined);
  assert.equal(env.NODE_OPTIONS, undefined);
  assert.equal(env.GITHUB_TOKEN, undefined);
  const child = spawnSync(command, [...args.slice(0, -1), '-e', `
    const assert = require('node:assert/strict');
    assert.ok(process.permission.has('fs.read', require('node:path').resolve('../../site/app.js')));
    assert.equal(process.permission.has('fs.read', require('node:path').resolve('../../PROJECT_MEMORY.md')), false);
    assert.equal(process.permission.has('fs.write'), false);
    assert.equal(process.permission.has('child'), false);
  `], { env, cwd, encoding: 'utf8', timeout: 5000 });
  assert.equal(child.status, 0, child.stderr);
});

test('Gerçek MCP: yalnız üç salt okunur araç; serbest argüman ve başka profil reddedilir', async t => {
  const client = await session(t);
  assert.deepEqual(await inspect(client, 'liste'), { tools });
  await assert.rejects(inspect(client, 'bilinmeyen'));
  for (const params of [
    { arguments: { path: '/örnek' } }, { arguments: { command: 'örnek' } },
    { arguments: {}, _meta: { [attemptKey]: 'invalid' } }
  ]) {
    const result = await client.callTool({ name: tools[0].name, ...params });
    assert.equal(result.isError, true);
    assert.equal(result.structuredContent, undefined);
  }
  await assert.rejects(client.callTool({ name: 'kenet_zar_at', arguments: {} }), { code: -32602 });
});

test('Aynı stdio oturumunda 20 yeni okuma tam hedefe gider, kimlikler tekrarlanmaz', async t => {
  const client = await session(t);
  const calls = t.mock.method(client, 'callTool');
  const lists = t.mock.method(client, 'listTools');
  for (let n = 0; n < 20; n++) {
    const tool = tools[n % tools.length];
    const { reports } = await inspect(client, tool.id);
    assert.equal(reports.length, 1);
    assert.equal(reports[0].name, tool.name);
    assert.equal(reports[0].summary.review, false);
    assert.equal(calls.mock.calls[n].arguments[0].name, tool.name);
    assert.deepEqual(calls.mock.calls[n].arguments[0].arguments, {});
  }
  assert.equal(calls.mock.callCount(), 20);
  assert.equal(lists.mock.callCount(), 20);
  assert.equal(new Set(calls.mock.calls.map(c => c.arguments[0]._meta[attemptKey])).size, 20);
});

test('Eski kimlik, çelişkili metin, ret, iptal veya yanıt kaybı bir daha çağırmadan grubu durdurur', async t => {
  const source = await session(t);
  const list = await source.listTools();
  for (const fault of ['identity', 'unknown', 'duplicate', 'write', 'args', 'stale', 'text', 'denied', 'aborted', 'lost']) {
    const controller = new AbortController();
    const copy = structuredClone(list);
    if (fault === 'unknown') copy.tools[0].name = 'unknown';
    if (fault === 'duplicate') copy.tools.push(copy.tools[0]);
    if (fault === 'write') copy.tools[0].annotations.readOnlyHint = false;
    if (fault === 'args') copy.tools[0].inputSchema.properties.path = { type: 'string' };
    let calls = 0;
    const mock = {
      getServerVersion: () => fault === 'identity' ? { name: 'wrong' } : identity,
      listTools: async () => copy,
      async callTool(params) {
        calls++;
        if (fault === 'lost') throw new Error('lost');
        if (fault === 'aborted') controller.abort();
        const data = measure('boyut');
        return { _meta: fault === 'stale' ? { [attemptKey]: 'old' } : params._meta, structuredContent: data,
          content: [{ type: 'text', text: fault === 'text' ? '{}' : JSON.stringify(data) }], isError: fault === 'denied' };
      }
    };
    await assert.rejects(inspect(mock, 'hepsi', controller.signal));
    assert.equal(calls, ['identity', 'unknown', 'duplicate', 'write', 'args'].includes(fault) ? 0 : 1, fault);
  }
});

test('CLI kesin seçim ister; hepsi gerçek ölçümler verir ve veri klasörüne kayıt yazmaz', t => {
  const dir = scratch(t);
  const run = args => spawnSync(process.execPath, [join(import.meta.dirname, 'run.mjs'), ...args], {
    cwd: dir, env: { KENET_DATA: dir }, timeout: 16_000, encoding: 'utf8'
  });
  for (const args of [[], ['boy'], ['modul', 'kilit'], ['--path']]) assert.equal(run(args).status, 2);
  const cli = run(['hepsi']);
  assert.equal(cli.status, 0, cli.stderr);
  const reports = JSON.parse(cli.stdout).reports;
  assert.deepEqual(reports.map(r => r.name), tools.map(t => t.name));
  assert.ok(!cli.stdout.includes(attemptKey) && !cli.stdout.includes(root));
  assert.deepEqual(readdirSync(dir), []);
});

async function web(t, run) {
  const server = await createStudio(run, { preview: true });
  server.listen(0, '0.0.0.0');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));
  const get = (path, opts) => fetch(`http://127.0.0.1:${server.address().port}${path}`, opts);
  const post = (id, opts) => get('/api/kontrol/' + id, { method: 'POST', headers: { 'X-Kenet-Studio': '1' }, ...opts });
  return { get, post };
}

test('Panel, yalnız izinli statik dosyaları ve özetleri sunar; GET ölçüm başlatmaz', async t => {
  const client = await session(t);
  const calls = t.mock.method(client, 'callTool');
  const { get, post } = await web(t, id => inspect(client, id));
  const main = await get('/');
  assert.match(await main.text(), /Bulut çalışma alanı/);
  assert.match(main.headers.get('content-security-policy'), /connect-src 'self'/);
  for (const url of ['/api/kontrol/hepsi', '/package.json', '/mcp.mjs', '/.env', '/site/app.js']) assert.equal((await get(url)).status, 404);
  const report = await (await get('/api/rapor')).json();
  assert.equal(report.reports.length, 3);
  assert.equal(report.activity.length, 3);
  assert.equal((await post('kilit', { headers: {} })).status, 403);
  assert.equal((await post('kilit', { headers: { 'X-Kenet-Studio': '1', 'Sec-Fetch-Site': 'cross-site' } })).status, 403);
  assert.equal((await post('boyut', { body: '{}' })).status, 400);
  for (const id of ['liste', 'kilit?x=y', 'abc', '__proto__']) assert.equal((await post(id)).status, 405);
  assert.equal(calls.mock.callCount(), 3);
  const single = await (await post('modul')).json();
  assert.equal(single.activity[0].name, 'kenet_modul_haritasi');
  assert.deepEqual(single.reports[0], report.reports[0]);
  assert.equal(calls.mock.callCount(), 4);
  assert.equal((await post('hepsi')).status, 200);
  assert.equal(calls.mock.callCount(), 7);
});

test('Meşgul ve doğrulanamayan işlem eski kaydı yenilemez; son 12 kayıt ve hız sınırı korunur', async t => {
  const reports = [{ id: 'boyut', name: tools[0].name, at: 100, ms: 1, summary: { review: false } }];
  const gate = Promise.withResolvers(), entered = Promise.withResolvers();
  let runs = 0;
  const { get, post } = await web(t, async () => {
    if (++runs === 2) { entered.resolve(); await gate.promise; throw new Error('unverified'); }
    return { reports };
  });
  const before = await (await get('/api/rapor')).json();
  const first = post('boyut');
  await entered.promise;
  assert.equal((await post('boyut')).status, 409);
  gate.resolve();
  assert.equal((await first).status, 503);
  assert.deepEqual(await (await get('/api/rapor')).json(), before);
  for (let i = 0; i < 59; i++) assert.equal((await post('boyut')).status, 200);
  assert.equal((await post('boyut')).status, 429);
  assert.equal((await (await get('/api/rapor')).json()).activity.length, 12);
  assert.equal(runs, 61);
});
