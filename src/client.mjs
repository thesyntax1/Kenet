import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { openStore, dataDir, validId, validCode } from './store.mjs';
import { errors, MAX_REQUESTS, REQUEST_TIMEOUT, requestTool, validNonce } from './link.mjs';
import { chooseTool, searchTools } from './catalog.mjs';
import { sampleByName } from '../site/samples.js';

export const toolName = 'kenet_test_kodunu_oku';
const reader = fileURLToPath(new URL('./reader.mjs', import.meta.url));

// Choose a fixed process profile, not a tool by name. Only the manual
// profile can target a single-use ticket via KENET_EXPECTED_ID.
async function connectStdio(dir, { catalog, expectedId }, run) {
  if (expectedId !== undefined && (catalog || !validId(expectedId))) {
    throw new TypeError('Geçersiz araç veya oturum');
  }
  const env = { KENET_DATA: resolve(dir) };
  if (expectedId) env.KENET_EXPECTED_ID = expectedId;
  const args = ['--disable-warning=ExperimentalWarning', reader];
  if (catalog) args.push('--request');
  const transport = new StdioClientTransport({
    command: process.execPath, args, env, stderr: 'inherit', maxBufferSize: 128 * 1024
  });
  const client = new Client({ name: 'kenet-demo', version: '0.3.0' });
  try {
    await client.connect(transport, { timeout: 5000 });
    return await run(client);
  } finally {
    await client.close();
  }
}

export const withCatalogClient = (dir, run) => connectStdio(dir, { catalog: true }, run);
// Retain the v0.2 helper's fourth argument for code-only clients.
export async function withClient(dir, expectedId, run, tool = toolName) {
  if (![toolName, requestTool].includes(tool)) throw new TypeError('Geçersiz araç');
  return connectStdio(dir, { catalog: tool === requestTool, expectedId }, run);
}

function withReceipt(dir, record) {
  const db = openStore(dir);
  try { return record(db.link); } finally { db.close(); }
}

// Discovery must come from MCP, not the local database. Only the receipt for
// the full validated list goes back to the store, as for individual results.
async function discover(client, dir) {
  const { tools, _meta } = await client.listTools({}, { timeout: 5000, cacheMode: 'refresh' });
  const status = _meta?.['kenet.local/status'];
  const revision = _meta?.['kenet.local/revision'];
  if (!tools.length && ['closed', 'limit'].includes(status)) return { status, tools };
  const names = tools.map(t => t.name);
  if (status !== 'ready' || !validNonce(revision) || !names.length || new Set(names).size !== names.length ||
      tools.some(t => !sampleByName(t.name) || t.inputSchema.type !== 'object' || t.inputSchema.additionalProperties !== false ||
        Object.keys(t.inputSchema.properties ?? {}).length || !t.outputSchema?.properties?.[sampleByName(t.name).id])) {
    throw new Error('Araç listesi doğrulanamadı.');
  }
  if (!withReceipt(dir, link => link.confirmList(revision, names))) return { status: 'changed', tools: [] };
  return { status, tools, revision };
}

export async function listTools(dir = dataDir, query = '', watch) {
  return withCatalogClient(dir, async client => {
    async function refresh() {
      const { status, tools } = await discover(client, dir);
      const matches = searchTools(tools, query).map(({ name, title, description }) => ({ name, title, description }));
      return { status, tools: matches };
    }
    if (!watch) return refresh();
    // One stdio connection; refresh on MCP notifications, not a CLI polling loop.
    const done = Promise.withResolvers();
    let pending = Promise.resolve();
    const update = () => {
      pending = pending.then(refresh).then(watch.onList).catch(done.reject);
      return pending;
    };
    if (watch.signal.aborted) return;
    watch.signal.addEventListener('abort', done.resolve, { once: true });
    client.onclose = () => done.reject(new Error('MCP bağlantısı kapandı.'));
    client.setNotificationHandler('notifications/tools/list_changed', update);
    update();
    try {
      await done.promise;
      await pending;
    } finally {
      watch.signal.removeEventListener('abort', done.resolve);
    }
  });
}

export async function requestOnce(dir = dataDir, intent = requestTool) {
  return withCatalogClient(dir, async client => {
    const { status, tools, revision } = await discover(client, dir);
    if (status !== 'ready') return { error: status };
    const { tool, sample, error } = chooseTool(tools, intent);
    if (error) return { error };
    const output = await client.callTool({ name: tool.name, arguments: {}, _meta: { 'kenet.local/revision': revision } },
      { timeout: REQUEST_TIMEOUT + 3000, toolDefinition: tool });
    if (output.isError) {
      const reason = output.structuredContent?.error;
      if (!Object.hasOwn(errors, reason)) throw new Error('Beklenmeyen MCP hatası.');
      return { error: reason };
    }
    const value = output.structuredContent ?? {};
    const { nonce, sequence } = value;
    if (!validNonce(nonce) || !Number.isSafeInteger(sequence) || sequence < 1 || sequence > MAX_REQUESTS || !sample.valid(value[sample.id])) {
      throw new Error('MCP yanıtı doğrulanamadı.');
    }
    if (!withReceipt(dir, link => link.acknowledge(value, sample.id))) return { error: 'receipt' };
    return { tool: tool.name, sequence, [sample.id]: value[sample.id] };
  });
}

export async function readOnce(dir = dataDir, expectedId) {
  return withClient(dir, expectedId, async client => {
    const { tools } = await client.listTools({}, { timeout: 5000 });
    if (tools.length !== 1 || tools[0].name !== toolName) throw new Error('Araç listesi doğrulanamadı.');
    const output = await client.callTool({ name: toolName, arguments: {} }, { timeout: 5000 });
    if (output.isError) return null;
    const { id, code } = output.structuredContent ?? {};
    if (!validId(id) || !validCode(code) || (expectedId !== undefined && id !== expectedId)) {
      throw new Error('MCP yanıtı doğrulanamadı.');
    }
    const db = openStore(dir);
    try {
      if (!db.acknowledge(id, code, expectedId === undefined ? 'terminal' : 'local')) throw new Error('Alındı kaydı oluşturulamadı.');
    } finally { db.close(); }
    return { tool: toolName, code };
  });
}
