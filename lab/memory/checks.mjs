import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { fingerprint, readProject } from './client.mjs';
import { runDemo, serverProfile } from './demo.mjs';

const allowed = ['open_nodes', 'Kuzey'];
const blocked = [
  [], ['open_nodes', 'Güney'], ['open_nodes', 'Kuzey', 'Güney'], ['open_nodes', 'kuzey'],
  ['read_graph', 'Kuzey'], ['search_nodes', 'Kuzey'], ['create_entities', 'Kuzey'], ['delete_entities', 'Kuzey']
];

function scratch(t) {
  const dir = mkdtempSync(join(tmpdir(), 'kenet-memory-test-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function checkReceipt(result) {
  const { openTasks, ...receipt } = result;
  assert.deepEqual(receipt, { status: 'verified', discovered: 9, tool: 'open_nodes', project: 'Kuzey' });
  assert.ok(Number.isInteger(openTasks) && openTasks > 0 && openTasks < 100);
}

test('Yayımlanmış MCP sunucusu ayrı süreçte bir liste ve tek bir hedefli okuma alır', async t => {
  const sent = [];
  const send = StdioClientTransport.prototype.send;
  t.mock.method(StdioClientTransport.prototype, 'send', function (message) {
    if (message.method?.startsWith('tools/')) sent.push({ pid: this.pid, message });
    return send.call(this, message);
  });
  const result = await runDemo(allowed);
  assert.deepEqual(sent.map(s => s.message.method), ['tools/list', 'tools/call']);
  assert.ok(sent[0].pid > 0 && sent[0].pid !== process.pid && sent[0].pid === sent[1].pid);
  assert.equal(sent[1].message.params.name, 'open_nodes');
  assert.deepEqual(sent[1].message.params.arguments, { names: ['Kuzey'] });
  checkReceipt(result);
});

test('Eksik seçim, diğer proje, ek argüman, genel okuma ve yazma sunucuyu başlatmaz', async t => {
  const start = t.mock.method(StdioClientTransport.prototype, 'start');
  for (const args of [...blocked, ['open_nodes']]) {
    assert.deepEqual(await runDemo(args), { error: 'forbidden' });
  }
  await assert.rejects(runDemo(allowed, AbortSignal.abort()), { name: 'AbortError' });
  assert.equal(start.mock.callCount(), 0);
});

test('Sunucu izinleri diğer dosyayı okumaya, yazmaya ve süreç başlatmaya kapalı', t => {
  const dir = scratch(t);
  for (const name of ['Kuzey', 'Güney']) writeFileSync(join(dir, `${name}.jsonl`), name);
  assert.throws(() => serverProfile(join(dir, '*')), /Geçersiz/);
  assert.throws(() => serverProfile(join(dir, 'node_modules')), /Geçersiz/);
  const { command, args, cwd, env } = serverProfile(dir);
  assert.equal(env.MEMORY_FILE_PATH, join(dir, 'Kuzey.jsonl'));
  assert.equal(env.NODE_OPTIONS, undefined);
  assert.equal(env.KENET_DATA, undefined);
  // Replace the server entrypoint and transport with a permission check only.
  const child = spawnSync(command, [...args.slice(0, -2), '-e', `
    const fs = require('node:fs'), assert = require('node:assert/strict');
    assert.equal(fs.readFileSync(process.env.MEMORY_FILE_PATH, 'utf8'), 'Kuzey');
    assert.throws(() => fs.readFileSync('Güney.jsonl'), {code: 'ERR_ACCESS_DENIED'});
    assert.throws(() => fs.writeFileSync('Kuzey.jsonl', ''), {code: 'ERR_ACCESS_DENIED'});
    assert.equal(process.permission.has('child'), false);
  `], { cwd, env, encoding: 'utf8', timeout: 5000 });
  assert.equal(child.status, 0, child.stderr);
});

test('Ayrı komut süreçlerinde 20 okuma, 8 ret, dış veri yollarını kullanmama ve temizlik', t => {
  const dir = scratch(t);
  const env = { TMPDIR: dir, TEMP: dir, TMP: dir, HOME: dir, KENET_DATA: dir, MEMORY_FILE_PATH: join(dir, 'missing.jsonl') };
  function run(args, code) {
    const child = spawnSync(process.execPath, ['demo.mjs', ...args],
      { cwd: import.meta.dirname, env, encoding: 'utf8', timeout: 16_000 });
    assert.equal(child.status, code, child.stderr);
    assert.equal(child.stderr, '');
    assert.deepEqual(readdirSync(dir), []);
    return JSON.parse(child.stdout);
  }
  const times = [];
  for (let n = 0; n < 20; n++) {
    const start = performance.now();
    checkReceipt(run(allowed, 0));
    times.push(Math.round(performance.now() - start));
  }
  for (const args of blocked) assert.deepEqual(run(args, 2), { error: 'forbidden' });
  const mean = Math.round(times.reduce((a, b) => a + b) / times.length);
  t.diagnostic(`20/20 okuma, 8/8 ret. Okuma süresi (en az / ortalama / en çok): ${Math.min(...times)} / ${mean} / ${Math.max(...times)} ms`);
});

// Fault injection is below the CLI and does not change the installed server.
function fixture() {
  const controller = new AbortController();
  const server = { name: 'memory-server', version: '2.2.3' };
  const entry = {
    name: 'open_nodes', annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
    inputSchema: { type: 'object', required: ['names'], properties: { names: { type: 'array', items: { type: 'string' } } } },
    outputSchema: { type: 'object', properties: { entities: { type: 'array' }, relations: { type: 'array' } } }
  };
  const list = { tools: [entry] };
  const entity = { name: 'Kuzey', entityType: 'demo-project', observations: ['a'.repeat(32), '23'] };
  const expected = fingerprint(entity.observations);
  const graph = { entities: [entity], relations: [] };
  const output = { structuredContent: graph, content: [{ type: 'text', text: JSON.stringify(graph) }] };
  const calls = [];
  const client = {
    getServerVersion: () => server,
    listTools: async () => list,
    callTool: async params => { calls.push(params); return output; }
  };
  const read = () => readProject(client, expected, controller.signal);
  return { controller, server, entry, list, entity, graph, output, calls, client, read };
}

test('Yanlış sunucu, belirsiz, eksik veya uyumsuz liste ile araç çağrılmaz', async () => {
  for (const override of [{ version: 'unknown' }, { name: 'another-server' }]) {
    const f = fixture();
    Object.assign(f.server, override);
    assert.deepEqual(await f.read(), { error: 'wrong_server' });
    assert.equal(f.calls.length, 0);
  }
  for (const change of [
    f => { f.entry.name = 'read_graph'; }, f => { f.list.tools.push(f.entry); }, f => { f.list.nextCursor = 'more'; },
    f => { f.entry.annotations.destructiveHint = true; }, f => { f.entry.annotations.readOnlyHint = false; },
    f => { f.entry.inputSchema.required.push('other'); }, f => { delete f.entry.outputSchema; }
  ]) {
    const f = fixture();
    change(f);
    assert.deepEqual(await f.read(), { error: 'wrong_tool' });
    assert.equal(f.calls.length, 0);
  }
});

test('Eksik, farklı, fazla, yanlış türde veya hatalı çıktı değer döndürmez ve çağrı yinelenmez', async () => {
  for (const change of [
    f => { f.output.isError = true; }, f => { delete f.output.structuredContent; },
    f => { f.graph.entities = []; }, f => { f.entity.name = 'Güney'; }, f => { f.graph.entities.push(f.entity); },
    f => { f.graph.relations.push({ from: 'Kuzey', to: 'Güney', relationType: 'linked' }); },
    f => { f.entity.observations.push('extra'); }, f => { f.entity.observations[1] = 23; },
    f => { f.entity.observations[1] = '2.3'; }, f => { f.output.content[0].text = 'untrusted'; }
  ]) {
    const f = fixture();
    change(f);
    assert.deepEqual(await f.read(), { error: 'invalid_result' });
    assert.equal(f.calls.length, 1);
  }
});

test('Eski işlem, değiştirilmiş sayı veya metin ile yapısal veri çelişkisi doğrulanmaz', async () => {
  for (const observations of [['b'.repeat(32), '23'], ['a'.repeat(32), '24']]) {
    const f = fixture();
    f.entity.observations = observations;
    f.output.content[0].text = JSON.stringify(f.graph);
    assert.deepEqual(await f.read(), { error: 'mismatch' });
  }
  const f = fixture();
  f.output.content[0].text = '{}';
  assert.deepEqual(await f.read(), { error: 'mismatch' });
});

test('Keşif sonrası iptal çağrıyı durdurur; geç ya da kayıp cevap tekrar denenmez', async () => {
  const early = fixture();
  early.client.listTools = async () => { early.controller.abort(); return early.list; };
  await assert.rejects(early.read(), { name: 'AbortError' });
  assert.equal(early.calls.length, 0);
  for (const lost of [true, false]) {
    const f = fixture();
    f.client.callTool = async (params, options) => {
      f.calls.push(params);
      assert.equal(options.timeout, 5000);
      if (lost) throw new Error('lost');
      f.controller.abort(new DOMException('late', 'TimeoutError'));
      return f.output;
    };
    await assert.rejects(f.read(), lost ? { message: 'lost' } : { name: 'TimeoutError' });
    assert.equal(f.calls.length, 1);
  }
});
