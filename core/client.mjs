import { dirname, join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { Client } from '@modelcontextprotocol/client';
import { DEFAULT_INHERITED_ENV_VARS, StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { z } from 'zod';
import { catalog, empty, ensure, identity, nonce, operationKey, readonly, resolve, revisionKey, validId } from './contract.mjs';
import { directory } from './ipc.mjs';
import { profiles } from './profiles.mjs';

const local = catalog(profiles());
const normalize = text => text.trim().toLocaleLowerCase('tr-TR').replaceAll('ı', 'i').normalize('NFD').replace(/\p{M}/gu, '');

export async function connect(dir = directory) {
  const client = new Client({ name: 'kenet-core-cli', version: identity.version }, { listMaxPages: 1, logger: {} });
  const blank = Object.fromEntries(DEFAULT_INHERITED_ENV_VARS.map(key => [key, '']));
  try {
    await client.connect(new StdioClientTransport({
      command: process.execPath, args: [join(import.meta.dirname, 'mcp.mjs')],
      env: { ...blank, PATH: dirname(process.execPath), KENET_CORE_DIR: dir },
      stderr: 'ignore', maxBufferSize: 128 * 1024
    }), { timeout: 4000 });
    return client;
  } catch (error) { await client.close(); throw error; }
}

export async function request(client, args, signal = AbortSignal.timeout(14_000)) {
  const [command, query] = args;
  ensure((command === 'liste' && args.length === 1) ||
    (['ara', 'cagir'].includes(command) && args.length === 2 && query.trim() && query.length <= 128), 'usage');
  const selected = command === 'cagir' ? resolve(local, query) : null;
  const server = client.getServerVersion();
  ensure(server?.name === identity.name && server.version === identity.version, 'wrong_server');
  const list = await client.listTools({}, { signal, timeout: 4000, cacheMode: 'refresh' });
  const revision = list._meta?.[revisionKey];
  const tools = new Map();
  ensure(validId(revision) && list.nextCursor === undefined, 'incompatible');
  for (const def of list.tools) {
    const entry = local.get(def.name);
    ensure(entry && !tools.has(def.name) && isDeepStrictEqual(def.annotations, readonly) &&
      isDeepStrictEqual(def.inputSchema, z.toJSONSchema(empty)) &&
      isDeepStrictEqual(def.outputSchema, z.toJSONSchema(entry.output)), 'incompatible');
    tools.set(def.name, def);
  }
  if (!selected) {
    const results = [...tools.keys()].map(route => {
      const { tool, source } = local.get(route);
      return { route, source: source.title, title: tool.title, description: tool.description };
    });
    return { tools: results.filter(t => !query || normalize(Object.values(t).join(' ')).includes(normalize(query))) };
  }
  const { route, output } = selected;
  ensure(tools.has(route), 'forbidden');
  signal.throwIfAborted();
  const operation = nonce();
  const reply = await client.callTool({
    name: route, arguments: {}, _meta: { [revisionKey]: revision, [operationKey]: operation }
  }, { signal, timeout: 12_000, toolDefinition: tools.get(route) });
  signal.throwIfAborted();
  ensure(!reply.isError && reply._meta?.[operationKey] === operation &&
    reply.content?.length === 1 && reply.content[0].type === 'text', 'unverified');
  const report = output.parse(reply.structuredContent);
  ensure(isDeepStrictEqual(JSON.parse(reply.content[0].text), report), 'unverified');
  return report;
}
