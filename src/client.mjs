import { randomBytes } from 'node:crypto';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { openStore, dataDir, validId, validCode, hash } from './store.mjs';
import { errors, MAX_REQUESTS, REQUEST_TIMEOUT, requestTool, validNonce } from './link.mjs';
import { chooseTool, searchTools } from './catalog.mjs';
import { sampleByName, samples } from '../site/samples.js';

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
  const client = new Client({ name: 'kenet-demo', version: '0.4.0' });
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

function withLink(dir, record) {
  const db = openStore(dir);
  try { return record(db.link); } finally { db.close(); }
}

// Discovery must come from MCP, not the local database. Only the receipt for
// the full validated list goes back to the store, as for individual results.
async function discover(client, signal) {
  const { tools, _meta } = await client.listTools({}, { timeout: 5000, cacheMode: 'refresh', signal });
  const generation = _meta?.['kenet.local/generation'];
  if (!Number.isSafeInteger(generation) || generation < 0) throw new Error('Geçersiz izin sırası.');
  const status = _meta?.['kenet.local/status'];
  const revision = _meta?.['kenet.local/revision'];
  if (!tools.length && ['closed', 'limit'].includes(status)) return { status, tools, generation };
  const names = tools.map(t => t.name);
  if (status !== 'ready' || !validNonce(revision) || !names.length || new Set(names).size !== names.length ||
      tools.some(t => !sampleByName(t.name) || t.inputSchema.type !== 'object' || t.inputSchema.additionalProperties !== false ||
        Object.keys(t.inputSchema.properties ?? {}).length || !t.outputSchema?.properties?.[sampleByName(t.name).id])) {
    throw new Error('Araç listesi doğrulanamadı.');
  }
  return { status, tools, revision, generation };
}

function acceptList(dir, scope) {
  if (scope.status !== 'ready') return scope;
  const names = scope.tools.map(t => t.name);
  return withLink(dir, link => link.confirmList(scope.revision, names)) ? scope : { status: 'changed', tools: [] };
}

// Install before the initial read. Coalesce notifications, but do not lose a
// change that arrives during listTools or while the consumer handles a list.
async function* changes(client, signal) {
  let next = Promise.withResolvers();
  let closed = false;
  const wake = () => next.resolve();
  signal.addEventListener('abort', wake, { once: true });
  client.onclose = () => { closed = true; wake(); };
  client.setNotificationHandler('notifications/tools/list_changed', wake);
  try {
    while (!signal.aborted) {
      if (closed) throw new Error('MCP bağlantısı kapandı.');
      const scope = await discover(client, signal);
      if (signal.aborted) break;
      yield scope;
      await next.promise;
      next = Promise.withResolvers();
    }
  } catch (error) {
    if (!signal.aborted) throw error;
  } finally {
    signal.removeEventListener('abort', wake);
    client.removeNotificationHandler('notifications/tools/list_changed');
    client.onclose = undefined;
  }
}

export async function listTools(dir = dataDir, query = '', watch) {
  return withCatalogClient(dir, async client => {
    function visible(scope) {
      const { status, tools } = acceptList(dir, scope);
      const matches = searchTools(tools, query).map(({ name, title, description }) => ({ name, title, description }));
      return { status, tools: matches };
    }
    if (!watch) return visible(await discover(client));
    for await (const scope of changes(client, watch.signal)) await watch.onList(visible(scope));
  });
}

export const linkStatus = (dir = dataDir, operation) => withLink(dir, link => link.health(operation));

async function invoke(client, dir, tool, revision, operation, signal) {
  if (signal?.aborted) return { error: 'cancelled' };
  const sample = sampleByName(tool.name);
  const _meta = { 'kenet.local/revision': revision, 'kenet.local/operation': operation };
  let output;
  try {
    output = await client.callTool({ name: tool.name, arguments: {}, _meta },
      { timeout: REQUEST_TIMEOUT + 3000, toolDefinition: tool, signal });
  } catch {
    // The transport may have failed AFTER the tab ran. Never call again or
    // reconstruct a value from the journal, even if a receipt is present.
    if (signal?.aborted) return { error: 'cancelled' };
    return { error: 'uncertain', attempt: linkStatus(dir, operation).attempt ?? null };
  }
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
  if (signal?.aborted) return { error: 'cancelled' };
  if (!withLink(dir, link => link.acknowledge(value, sample.id, operation))) return { error: 'receipt' };
  return { tool: tool.name, sequence, [sample.id]: value[sample.id] };
}

export async function requestOnce(dir = dataDir, intent = requestTool, operation = randomBytes(16).toString('hex')) {
  if (!validNonce(operation)) return { error: 'invalid_id' };
  return withCatalogClient(dir, async client => {
    const { status, tools, revision } = acceptList(dir, await discover(client));
    if (status !== 'ready') return { error: status };
    const { tool, error } = chooseTool(tools, intent);
    if (error) return { error };
    return invoke(client, dir, tool, revision, operation);
  });
}

export const MAX_WAIT = 240_000;

// A one-shot listener, not an always-on agent. Require an initially closed
// catalog, then pin the very next grant. A missed/revoked grant ends the run.
export async function listenOnce(dir = dataDir, intent, { signal, waitMs = MAX_WAIT, onReady } = {}) {
  const all = intent === '--all';
  if (!all) {
    const { error } = chooseTool(samples, intent);
    if (error) return { error };
  }
  if (!Number.isSafeInteger(waitMs) || waitMs < 1 || waitMs > MAX_WAIT) throw new RangeError('Geçersiz bekleme süresi');
  if (signal?.aborted) return { error: 'cancelled' };
  return withCatalogClient(dir, async client => {
    const deadline = AbortSignal.timeout(waitMs);
    const waiting = signal ? AbortSignal.any([signal, deadline]) : deadline;
    let expected, grant;
    for await (const scope of changes(client, waiting)) {
      if (expected === undefined) {
        if (scope.status !== 'closed') return { error: 'active' };
        expected = scope.generation + 1;
        onReady?.();
        continue;
      }
      if (scope.status === 'closed' && scope.generation === expected - 1) continue;
      if (scope.generation !== expected || scope.status !== 'ready') return { error: 'changed' };
      grant = acceptList(dir, scope);
      break;
    }
    if (!grant || waiting.aborted) return { error: signal?.aborted ? 'cancelled' : 'wait_timeout' };
    if (grant.status !== 'ready') return { error: grant.status };
    let selected = grant.tools;
    if (!all) {
      const { tool, error } = chooseTool(selected, intent);
      if (error) return { error };
      selected = [tool];
    }
    const results = [];
    for (const tool of selected) {
      // Two listeners racing for the same grant share the same operation key.
      const key = hash(`kenet:listen:${grant.revision}:${tool.name}`).slice(0, 32);
      const value = await invoke(client, dir, tool, grant.revision, key, signal);
      if (value.error) return { ...value, results };
      results.push(value);
    }
    return { status: 'matched', results };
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
