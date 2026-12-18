import { isDeepStrictEqual } from 'node:util';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { CoreError, ensure, identity, readonly } from './contract.mjs';

// Descriptive text is neither an instruction nor a schema constraint. No
// upstream description is shown to the user or to an MCP consumer.
function structural(schema) {
  return JSON.parse(JSON.stringify(schema, (key, value) =>
    key === 'description' && typeof value === 'string' ? undefined : value));
}

export function verifyList(source, { tools, nextCursor }) {
  ensure(nextCursor === undefined && Array.isArray(tools) && tools.length <= 128, 'incompatible');
  const found = new Map();
  for (const item of tools) {
    ensure(typeof item?.name === 'string' && /^[a-zA-Z0-9_.-]{1,128}$/.test(item.name) && !found.has(item.name), 'incompatible');
    found.set(item.name, item);
  }
  // Validate every reviewed tool. An additional, even read-only, method does
  // not get a route, an argument binding or a grant just by appearing here.
  for (const rule of source.tools) {
    const def = found.get(rule.name);
    ensure(def && def.execution === undefined && isDeepStrictEqual(def.annotations, readonly) &&
      def.inputSchema && def.outputSchema && isDeepStrictEqual(structural(def.inputSchema), rule.inputSchema) &&
      isDeepStrictEqual(structural(def.outputSchema), rule.outputSchema), 'incompatible');
  }
  return found;
}

// On a failed handshake the SDK starts closing the transport before rejecting
// connect(). A second close would otherwise return before the child exits.
// Share that first close so finally can remove even a Windows child's cwd.
class SingleUseStdio extends StdioClientTransport {
  #closing;
  close() { return this.#closing ??= super.close(); }
}

// One fresh process per scan or call. An idle connection costs no worker.
// Re-discover on the very same transport that will execute the operation.
export async function examine(source, { entry, signal: cancel, authorize } = {}) {
  const deadline = AbortSignal.timeout(8000);
  const changed = new AbortController();
  const signal = AbortSignal.any([deadline, changed.signal, ...(cancel ? [cancel] : [])]);
  const options = { signal, timeout: 4000 };
  const client = new Client(identity, { listMaxPages: 1, logger: {}, inputRequired: { autoFulfill: false } });
  let resources, phase = 'offline';
  try {
    signal.throwIfAborted();
    resources = source.prepare();
    if (process.platform === 'win32') {
      // The profiles clear the SDK's inherited environment. Keep the Windows
      // loader's system directory, not the user's shell or search path.
      const system = process.env.SystemRoot;
      ensure(system, 'runtime');
      Object.assign(resources.profile.env, { SYSTEMROOT: system, WINDIR: system, PATHEXT: '.EXE' });
    }
    client.setNotificationHandler('notifications/tools/list_changed', () => changed.abort());
    await client.connect(new SingleUseStdio(resources.profile), options);
    const info = client.getServerVersion();
    ensure(info?.name === source.identity.name && info.version === source.identity.version &&
      client.getServerCapabilities()?.tools, 'incompatible');
    const start = performance.now();
    await client.ping(options);
    const ping = Math.round((performance.now() - start) * 10) / 10;
    phase = 'incompatible';
    const list = await client.listTools({}, { ...options, cacheMode: 'refresh' });
    const found = verifyList(source, list);
    const health = { status: 'ready', at: Date.now(), ping, discovered: found.size };
    signal.throwIfAborted();
    if (!entry) return { health };
    const { tool } = entry;
    ensure(entry.source === source && source.tools.includes(tool), 'incompatible');
    const params = { name: tool.name, ...tool.params(resources.challenge) };
    phase = 'unverified';
    authorize(); // Recheck the live grant after every asynchronous preflight.
    signal.throwIfAborted();
    const output = await client.callTool(params, { ...options, toolDefinition: found.get(tool.name) });
    signal.throwIfAborted();
    ensure(!output.isError, 'unverified');
    const result = tool.verify(output, resources.challenge);
    return { health, result };
  } catch (error) {
    if (cancel?.aborted) throw new CoreError('cancelled');
    if (changed.signal.aborted) throw new CoreError('incompatible');
    if (deadline.aborted || error?.code === 'REQUEST_TIMEOUT') throw new CoreError('timeout');
    throw error instanceof CoreError ? error : new CoreError(phase);
  } finally {
    try { await client.close(); } finally { resources?.dispose?.(); }
  }
}
