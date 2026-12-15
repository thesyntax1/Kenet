import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { CoreError, ensure, identity } from '../core/contract.mjs';

// This client is intentionally not an executor. It runs only after a click in
// the installed app. Neither saved endpoints nor tool metadata enter Core.
const methods = ['initialize', 'notifications/initialized', 'tools/list'];
const maxBytes = 256 * 1024;
const safeName = /^[a-zA-Z0-9_.-]{1,128}$/;

export async function discover(port, cancel) {
  ensure(Number.isInteger(port) && port >= 1024 && port <= 65535, 'invalid');
  const url = new URL(`http://127.0.0.1:${port}/mcp`);
  const deadline = AbortSignal.timeout(6000);
  const stop = new AbortController();
  const signal = AbortSignal.any([cancel, deadline, stop.signal]);
  let step = 0, session, received = 0, failure = 'offline';
  const reject = code => {
    failure = code;
    stop.abort();
    throw new CoreError(code);
  };
  const localFetch = async (target, init) => {
    signal.throwIfAborted();
    if (String(target) !== url.href) return reject('incompatible');
    // Do not subscribe to a long-lived event stream, follow redirects, request
    // credentials or let server-initiated messages trigger additional requests.
    if (init.method === 'GET') return new Response(null, { status: 405 });
    const headers = new Headers(init.headers);
    if (headers.has('authorization') || headers.has('cookie')) return reject('auth');
    if (init.method === 'POST') {
      if (step >= methods.length || JSON.parse(init.body).method !== methods[step++]) return reject('incompatible');
    } else if (init.method !== 'DELETE' || !session || headers.get('mcp-session-id') !== session) {
      return reject('incompatible');
    }
    headers.set('accept-encoding', 'identity');
    headers.set('connection', 'close');
    const res = await fetch(url, {
      method: init.method, body: init.body, headers, redirect: 'manual', credentials: 'omit',
      signal: AbortSignal.any([signal, init.signal])
    });
    if (res.status === 401 || res.status === 403) return reject('auth');
    if (res.status >= 300 && res.status < 400) return reject('redirect');
    if (init.method === 'DELETE' && res.status === 405) {
      await res.body?.cancel();
      return new Response(null, { status: 405 });
    }
    if (!res.ok) return reject('incompatible');
    failure = 'incompatible';
    if (step === 1) {
      session = res.headers.get('mcp-session-id');
      if (session !== null && !/^[!-~]{1,256}$/.test(session)) return reject('incompatible');
    }
    if (Number(res.headers.get('content-length')) > maxBytes - received) return reject('too_large');
    const body = res.body?.pipeThrough(new TransformStream({
      transform(chunk, controller) {
        received += chunk.byteLength;
        if (received > maxBytes) return reject('too_large');
        controller.enqueue(chunk);
      }
    }));
    return new Response(body, { status: res.status, headers: res.headers });
  };

  const transport = new StreamableHTTPClientTransport(url, {
    fetch: localFetch, requestInit: { redirect: 'manual' }, reconnectionOptions: { maxRetries: 0 }
  });
  const client = new Client(identity, { logger: {}, inputRequired: { autoFulfill: false } });
  client.setNotificationHandler('notifications/tools/list_changed', () => stop.abort());
  // A single deadline spans the handshake and list. A shorter per-request
  // timer would ask the SDK to POST a fourth message on timeout.
  const options = { signal };
  let connected = false;
  try {
    signal.throwIfAborted();
    await client.connect(transport, options);
    connected = true;
    ensure(client.getServerCapabilities()?.tools, 'incompatible');
    // One bounded page, no tool schema compilation, prompts, icons or descriptions.
    const { tools, nextCursor } = await client.request({ method: 'tools/list', params: {} }, options);
    ensure(nextCursor === undefined && tools.length <= 128, 'too_large');
    const names = tools.map(t => t.name);
    ensure(names.every(n => typeof n === 'string' && safeName.test(n)) &&
      new Set(names).size === names.length, 'incompatible');
    signal.throwIfAborted();
    const info = client.getServerVersion();
    return { name: safeName.test(info.name) ? info.name : 'Yerel MCP',
      version: safeName.test(info.version) ? info.version : '—', names };
  } catch (error) {
    if (cancel.aborted) throw new CoreError('cancelled');
    if (stop.signal.aborted) throw new CoreError(failure);
    if (deadline.aborted || error?.code === 'REQUEST_TIMEOUT') throw new CoreError('timeout');
    throw error instanceof CoreError ? error : new CoreError(failure);
  } finally {
    // Close only the short-lived MCP session issued by this very endpoint.
    if (connected && session && !signal.aborted) await transport.terminateSession().catch(() => {});
    await client.close();
    stop.abort();
  }
}
