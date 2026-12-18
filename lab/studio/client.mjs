import { randomBytes } from 'node:crypto';
import { dirname, join, resolve } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { Client } from '@modelcontextprotocol/client';
import { DEFAULT_INHERITED_ENV_VARS, StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { findTool, inputs, tools } from './catalog.mjs';
import { attemptKey, identity, schemas, summarize } from './contract.mjs';

export function profile() {
  const here = import.meta.dirname;
  const root = resolve(here, '../..');
  if (root.includes('*')) throw new Error('Geçersiz çalışma alanı.');
  const files = [here, join(root, 'node_modules'), ...inputs.map(name => join(root, name))];
  const blank = Object.fromEntries(DEFAULT_INHERITED_ENV_VARS.map(key => [key, '']));
  return {
    command: process.execPath,
    args: ['--permission', ...files.map(path => `--allow-fs-read=${path}`),
      '--experimental-vm-modules', '--disable-warning=ExperimentalWarning', join(here, 'mcp.mjs')],
    env: { ...blank, PATH: dirname(process.execPath) }, cwd: here, stderr: 'ignore', maxBufferSize: 128 * 1024
  };
}

export async function connect() {
  const client = new Client({ name: 'kenet-studio-client', version: identity.version });
  try {
    await client.connect(new StdioClientTransport(profile()), { timeout: 5000 });
    return client;
  } catch (error) {
    await client.close();
    throw error;
  }
}

function check(condition) {
  if (!condition) throw new Error('MCP sonucu doğrulanamadı.');
}

export async function inspect(client, selection, signal = AbortSignal.timeout(10_000)) {
  const selected = findTool(selection);
  if (!selected && selection !== 'hepsi' && selection !== 'liste') throw new Error('Geçersiz seçim.');
  signal.throwIfAborted();
  const server = client.getServerVersion();
  check(server?.name === identity.name && server.version === identity.version);
  const opts = { timeout: 4000, signal };
  const list = await client.listTools({}, { ...opts, cacheMode: 'refresh' });
  const definitions = new Map(list.tools.map(t => [t.name, t]));
  check(list.nextCursor === undefined && list.tools.length === tools.length && tools.every(tool => {
    const def = definitions.get(tool.name);
    return def?.annotations?.readOnlyHint === true && def.annotations.destructiveHint === false &&
      def.annotations.idempotentHint === true && def.annotations.openWorldHint === false &&
      def.inputSchema?.type === 'object' && def.inputSchema.additionalProperties === false &&
      !Object.keys(def.inputSchema.properties ?? {}).length && !def.inputSchema.required?.length &&
      def.outputSchema?.type === 'object' && def.outputSchema.additionalProperties === false &&
      def.outputSchema.properties?.[tool.id === 'kilit' ? 'lock' : 'files'];
  }));
  if (selection === 'liste') return { tools }; // Only locally defined titles and descriptions.

  const reports = [];
  for (const { id, name } of selected ? [selected] : tools) {
    signal.throwIfAborted();
    const attempt = randomBytes(16).toString('hex');
    const started = performance.now();
    const output = await client.callTool({ name, arguments: {}, _meta: { [attemptKey]: attempt } },
      { ...opts, toolDefinition: definitions.get(name) });
    signal.throwIfAborted();
    check(!output.isError && output._meta?.[attemptKey] === attempt &&
      output.content?.length === 1 && output.content[0].type === 'text');
    const data = schemas[id].parse(output.structuredContent);
    check(isDeepStrictEqual(JSON.parse(output.content[0].text), data));
    const summary = summarize(id, data);
    reports.push({ id, name, at: Date.now(), ms: Math.round((performance.now() - started) * 10) / 10, summary, data });
  }
  return { reports };
}
