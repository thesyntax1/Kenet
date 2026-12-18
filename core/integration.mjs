import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { execFile } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { server } from '../lab/memory/fixture.mjs';
import { connect, request } from './client.mjs';
import { nonce, operationKey, revisionKey } from './contract.mjs';
import { examine } from './executor.mjs';
import { openGateway } from './gateway.mjs';
import { dashboard } from './http.mjs';
import { Core } from './manager.mjs';
import { profiles } from './profiles.mjs';

const size = 'studio__kenet_arayuz_boyutu', atlas = 'atlas__open_nodes', pusula = 'pusula__open_nodes';
const full = Number.parseInt(process.versions.node, 10) >= 24 && existsSync(server);
const requiresMemory = { skip: !full && 'Node.js 24 ve lab/memory kurulumu gerekir.' };
const key = () => randomBytes(24).toString('hex');
const exec = promisify(execFile);

async function setup(t, options) {
  const core = new Core(options);
  const dir = mkdtempSync(join(tmpdir(), 'kenet-ipc-'));
  const stop = await openGateway(core, dir);
  const panel = dashboard(core, { preview: true });
  const clients = [];
  t.after(async () => {
    for (const client of clients) await client.close();
    core.close();
    await stop();
    await new Promise(resolve => panel.close(resolve));
    assert.deepEqual(readdirSync(dir), []);
    rmSync(dir, { recursive: true });
  });
  await core.scan();
  panel.listen(0, '0.0.0.0');
  await once(panel, 'listening');
  const owner = key();
  const get = (path, options) => fetch('http://127.0.0.1:' + panel.address().port + path, options);
  async function api(action = 'durum', { op = nonce(), who = owner, revision = core.scope().revision, expected = 200 } = {}) {
    const res = await get('/api/' + action, {
      method: action === 'durum' ? 'GET' : 'POST',
      headers: { 'X-Kenet-Core': who, 'X-Kenet-Revision': revision, 'X-Kenet-Operation': op }
    });
    const text = await res.text();
    assert.equal(res.status, expected, text.slice(0, 160));
    for (const value of [owner, who, op, 'MEMORY_FILE_PATH', 'observations', 'node_modules/', 'kenet.local/']) {
      assert.ok(!text.includes(value));
    }
    return JSON.parse(text);
  }
  const peer = async () => {
    const client = await connect(dir);
    clients.push(client);
    return client;
  };
  return { core, owner, dir, get, api, peer };
}

function capture(t) {
  const messages = [];
  const send = StdioClientTransport.prototype.send;
  t.mock.method(StdioClientTransport.prototype, 'send', function (message) {
    if (message.method) messages.push({ pid: this.pid, ...message });
    return send.call(this, message);
  });
  return messages;
}

test('HTTP: sabit dosyalar, gövdesiz istek ve tek izin sahibi. Genel MCP, URL ve komut girişi yok', async t => {
  const { api, get, dir, owner } = await setup(t, { sources: [profiles()[0]] });
  assert.equal(statSync(join(dir, 'mcp.sock')).mode & 0o777, 0o600);
  const page = await get('/');
  assert.match(await page.text(), /Bulut çalışma alanı/);
  assert.match(page.headers.get('content-security-policy'), /connect-src 'self'/);
  assert.equal(page.headers.get('cache-control'), 'no-store');
  assert.equal(page.headers.get('access-control-allow-origin'), null);
  for (const path of ['/app.js', '/transport.js', '/core.css', '/mark.svg', '/fonts/manrope-latin-ext.woff2']) assert.equal((await get(path)).status, 200);
  assert.match(await (await get('/transport.js')).text(), /desktop = false/);
  for (const path of ['/mcp', '/mcp.mjs', '/.kenet/core/mcp.sock', '/package.json', '/api/tara', '/api/izin/' + size, '/api/cagir/' + size]) {
    assert.equal((await get(path)).status, 404);
  }
  const url = '/api/izin/' + size;
  const headers = { 'X-Kenet-Core': owner };
  assert.equal((await get(url, { method: 'POST' })).status, 403);
  assert.equal((await get(url, { method: 'POST', headers: { ...headers, 'Sec-Fetch-Site': 'cross-site' } })).status, 403);
  assert.equal((await get(url, { method: 'POST', headers, body: '{}' })).status, 400);
  assert.equal((await get(url + '?url=other', { method: 'POST', headers })).status, 404);
  assert.equal((await api('izin/atlas__create_entities', { expected: 404 })).error, 'missing');
  assert.equal((await api('cagir/' + size, { expected: 403 })).error, 'forbidden');
  const initial = (await api()).state;
  assert.equal(initial.mode, 'free');
  const current = (await api('izin/' + size)).state;
  assert.equal(current.mode, 'mine');
  assert.equal(current.used, 0);
  const other = key();
  assert.equal((await api('durum', { who: other })).state.mode, 'other');
  for (const action of ['kapat', 'kaldir/' + size, 'cagir/' + size, 'tara']) {
    assert.equal((await api(action, { who: other, expected: 409 })).error, 'locked');
  }
  assert.equal((await api('cagir/' + size, { revision: initial.revision, expected: 409 })).error, 'changed');
  const op = nonce();
  const result = await api('cagir/' + size, { op });
  assert.equal(result.report.values.files, 16);
  assert.equal((await api('cagir/' + size, { op, expected: 409 })).error, 'duplicate');
  assert.equal((await api('kapat')).state.mode, 'free');
});

test('Tarama ve açma sınırları izin kaldırmayı engellemez', async t => {
  const { api } = await setup(t, { sources: [profiles()[0]], inspect: async () => ({ health: { status: 'ready' } }) });
  for (let n = 0; n < 6; n++) await api('tara');
  assert.equal((await api('tara', { expected: 429 })).error, 'rate');
  for (let n = 0; n < 60; n++) await api('izin/' + size);
  assert.equal((await api('izin/' + size, { expected: 429 })).error, 'rate');
  assert.equal((await api('kapat')).state.mode, 'free');
});

test('Özel stdio geçidi: izin olmadan boş, canlı liste bildirimi, eski liste ve argüman reddi, gerçek CLI sonucu', async t => {
  const { core, dir, api, peer } = await setup(t, { sources: [profiles()[0]] });
  const client = await peer();
  const list = () => client.listTools({}, { cacheMode: 'refresh' });
  const run = async (args, status = 0) => {
    const { stdout, code = 0 } = await exec(process.execPath, [join(import.meta.dirname, 'run.mjs'), ...args], {
      timeout: 16_000, env: { KENET_CORE_DIR: dir }
    }).catch(error => error);
    assert.equal(code, status);
    return JSON.parse(stdout);
  };
  const changed = () => new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Liste bildirimi yok.')), 3000);
    client.setNotificationHandler('notifications/tools/list_changed', () => { clearTimeout(timer); resolve(); });
  });
  assert.deepEqual((await list()).tools, []);
  const event = changed();
  await api('izin/' + size);
  await event;
  const first = await list();
  assert.deepEqual(first.tools.map(t => t.name), [size]);
  const raw = (params = {}) => client.callTool({ name: size, arguments: {}, ...params });
  const notListed = await peer();
  assert.equal((await notListed.callTool({ name: size, arguments: {} })).isError, true);
  assert.equal((await raw({ arguments: { source: 'atlas' } })).isError, true);
  assert.equal((await raw({ _meta: { [operationKey]: 'invalid' } })).isError, true);
  const removed = changed();
  await api('kapat');
  await removed;
  await api('izin/' + size);
  assert.equal((await raw()).isError, true);
  await list();
  assert.equal((await raw({ _meta: { [revisionKey]: first._meta[revisionKey] } })).isError, true);
  assert.equal((await api()).state.used, 0);
  assert.equal((await run(['liste'])).tools.length, 1);
  assert.equal((await run(['ara', 'ARAYÜZ'])).tools[0].route, size);
  assert.equal((await run(['cagir', 'open_nodes'], 2)).error, 'ambiguous');
  assert.equal((await run(['cagir', atlas], 2)).error, 'forbidden');
  assert.equal((await run(['cagir', size])).values.files, 16);
  assert.equal((await api()).state.used, 1);
  await api('kapat');
  assert.deepEqual(core.scope().routes, []);
  assert.deepEqual((await list()).tools, []);
  assert.equal((await run(['cagir', size], 2)).error, 'forbidden');
});

test('Bağlantı kurulurken iptal: kaynakları temizlemeden önce gerçek stdio süreci kapanır', async t => {
  const events = [];
  const cancel = new AbortController();
  const connect = Client.prototype.connect;
  t.mock.method(Client.prototype, 'connect', function (...args) {
    this.onclose = () => events.push('close');
    const pending = connect.apply(this, args);
    cancel.abort();
    return pending;
  });
  const studio = profiles()[0];
  const source = { ...studio, prepare: () => ({ ...studio.prepare(), dispose: () => events.push('dispose') }) };
  await assert.rejects(examine(source, { signal: cancel.signal }), /cancelled/);
  assert.deepEqual(events, ['close', 'dispose']);
});

test('Beklenmeyen sunucu kimliği veya liste değişimi gerçek araç çağrısından önce durur', async t => {
  const messages = capture(t);
  const { core, api } = await setup(t, { sources: [profiles()[0]] });
  await api('izin/' + size);
  const identity = t.mock.method(Client.prototype, 'getServerVersion', () => ({ name: 'different', version: '1' }));
  assert.equal((await api('cagir/' + size, { expected: 503 })).error, 'incompatible');
  identity.mock.restore();
  assert.deepEqual(core.scope().routes, []);
  await api('tara'); await api('izin/' + size);
  const list = Client.prototype.listTools;
  t.mock.method(Client.prototype, 'listTools', async function (...args) {
    const result = await list.apply(this, args);
    result.tools[0].annotations.readOnlyHint = false;
    return result;
  });
  assert.equal((await api('cagir/' + size, { expected: 503 })).error, 'incompatible');
  assert.deepEqual(core.scope().routes, []);
  assert.equal(messages.filter(m => m.method === 'tools/call').length, 0);
});

test('Bozuk bir işlem etiketi geçerli ölçümü başarıya çeviremez, tekrar ve sonuç yayını yok', async t => {
  const { api } = await setup(t, { sources: [profiles()[0]] });
  await api('izin/' + size);
  const call = Client.prototype.callTool;
  const mock = t.mock.method(Client.prototype, 'callTool', async function (...args) {
    const reply = await call.apply(this, args);
    reply._meta = {};
    return reply;
  });
  const data = await api('cagir/' + size, { expected: 503 });
  assert.equal(data.error, 'unverified');
  assert.equal(data.report, undefined);
  assert.equal(data.state.mode, 'free');
  assert.equal(mock.mock.callCount(), 1);
});

test('Gerçek çoklu MCP: 3+9+9 keşif, 5 aday, 20/20 hedefli okuma, 21. girişimde ret', requiresMemory, async t => {
  const log = capture(t);
  const { api, core, peer } = await setup(t);
  const state = (await api()).state;
  assert.deepEqual(state.sources.map(s => s.health.discovered), [3, 9, 9]);
  assert.equal(state.tools.length, 5);
  assert.equal(log.filter(m => m.method === 'ping').length, 3);
  assert.equal(log.filter(m => m.method === 'tools/list').length, 3);
  assert.equal(log.filter(m => m.method === 'tools/call').length, 0);
  const client = await peer();
  await api('izin/' + atlas);
  assert.deepEqual((await request(client, ['liste'])).tools.map(t => t.route), [atlas]);
  await assert.rejects(request(client, ['cagir', pusula]), /forbidden/);
  await assert.rejects(request(client, ['cagir', 'open_nodes']), /ambiguous/);
  for (const args of [{ names: ['Pusula'] }, { observationLimit: 0 }, { command: 'other' }]) {
    assert.equal((await client.callTool({ name: atlas, arguments: args })).isError, true);
  }
  assert.equal((await api()).state.used, 0);
  for (const t of state.tools.filter(tool => tool.route !== atlas)) await api('izin/' + t.route);
  assert.equal((await request(client, ['ara', 'AÇIK GÖREV'])).tools.length, 2);
  const outcomes = new Map(), durations = [];
  log.length = 0;
  for (let i = 0; i < 20; i++) {
    const target = state.tools[i % 5];
    const report = await request(client, ['cagir', target.route]);
    assert.equal(report.route, target.route);
    assert.equal(report.review, false);
    if (target.name === 'open_nodes') {
      const project = target.route === atlas ? 'Atlas' : 'Pusula';
      assert.equal(report.values.project, project);
      const tasks = report.values.openTasks;
      assert.equal(outcomes.get(project) ?? tasks, tasks);
      outcomes.set(project, tasks);
    }
    durations.push(report.ms);
  }
  assert.notEqual(outcomes.get('Atlas'), outcomes.get('Pusula'));
  assert.deepEqual(core.scope().routes, []);
  await assert.rejects(request(client, ['cagir', size]), /forbidden/);
  const sent = log.filter(m => m.method === 'tools/call' && !m.params.name.includes('__'));
  assert.equal(sent.length, 20);
  assert.equal(new Set(sent.map(m => m.pid)).size, 20);
  for (const [i, message] of sent.entries()) {
    const target = state.tools[i % 5];
    assert.equal(message.params.name, target.name);
    assert.deepEqual(message.params.arguments, target.name === 'open_nodes' ? { names: [target.route === atlas ? 'Atlas' : 'Pusula'] } : {});
    assert.deepEqual(log.filter(m => m.pid === message.pid && m.method !== 'notifications/initialized').map(m => m.method),
      ['initialize', 'ping', 'tools/list', 'tools/call']);
  }
  t.diagnostic(`20/20 soğuk çağrı, en az/ortalama/en çok: ${Math.min(...durations)}/${Math.round(durations.reduce((a,b) => a+b) / 20)}/${Math.max(...durations)} ms`);
});
