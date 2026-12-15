import { isDeepStrictEqual } from 'node:util';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { CoreError, ensure, identity } from '../core/contract.mjs';
import { inspectList, readResult } from './local-tools.mjs';

const methods = ['initialize', 'notifications/initialized', 'tools/list'];
const maxBytes = 256 * 1024;

// A plain visit cannot dispatch a tool. A confirmed visit repeats the same
// preflight, then allows exactly one matching POST on that same transport.
// This is private to Desktop: no arbitrary endpoint, Core route or web API.
export async function discover(port, cancel, { sample, intent, authorize } = {}) {
  ensure(Number.isInteger(port) && port >= 1024 && port <= 65535, 'invalid');
  if (sample) ensure(sample.port === port && sample.lifetime.signal === cancel, 'forbidden');
  const endpoint = `http://127.0.0.1:${port}/mcp`;
  const deadline = AbortSignal.timeout(6000);
  const stop = new AbortController();
  const signal = AbortSignal.any([cancel, deadline, stop.signal]);
  let step = 0, session, received = 0, failure = 'offline', expected;
  const reject = code => {
    failure = code;
    stop.abort();
    throw new CoreError(code);
  };
  const localFetch = async (target, init) => {
    signal.throwIfAborted();
    if (String(target) !== endpoint) return reject('incompatible');
    // Do not subscribe to a long-lived event stream, follow redirects, request
    // credentials or let server-initiated messages trigger additional requests.
    if (init.method === 'GET') return new Response(null, { status: 405 });
    const headers = new Headers(init.headers);
    if (headers.has('authorization') || headers.has('cookie')) return reject('auth');
    if (step && headers.get('mcp-session-id') !== session) return reject('incompatible');
    // Only the temporary peer launched via the private IPC channel needs this.
    if (sample) headers.set('x-kenet-example', sample.key);
    headers.set('accept-encoding', 'identity');
    headers.set('connection', 'close');
    if (init.method === 'POST') {
      const { method, params } = JSON.parse(init.body);
      if (step < methods.length) {
        if (method !== methods[step]) return reject('incompatible');
      } else {
        if (step !== methods.length || !expected || method !== 'tools/call' || !isDeepStrictEqual(params, expected)) {
          return reject('incompatible');
        }
        // Last synchronous boundary before sending. No await or retry here.
        try { authorize(); } catch (error) { return reject(error instanceof CoreError ? error.message : 'forbidden'); }
      }
      step++;
    } else if (init.method !== 'DELETE' || !session) return reject('incompatible');
    const res = await fetch(endpoint, {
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
    const responseId = res.headers.get('mcp-session-id');
    if (step === 1) {
      session = responseId;
      if (session !== null && !/^[!-~]{1,256}$/.test(session)) return reject('incompatible');
    } else if (responseId !== null && responseId !== session) return reject('incompatible');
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

  const transport = new StreamableHTTPClientTransport(new URL(endpoint), {
    fetch: localFetch, requestInit: { redirect: 'manual' }, reconnectionOptions: { maxRetries: 0 }
  });
  const client = new Client(identity, { logger: {}, inputRequired: { autoFulfill: false } });
  client.setNotificationHandler('notifications/tools/list_changed', () => {
    failure = intent ? 'definition' : 'incompatible';
    stop.abort();
  });
  // One deadline across all requests. A shorter per-request timer could
  // cause the SDK to attempt another POST on timeout.
  const options = { signal };
  let connected = false, result;
  try {
    signal.throwIfAborted();
    await client.connect(transport, options);
    connected = true;
    const capabilities = client.getServerCapabilities();
    ensure(capabilities?.tools, 'incompatible');
    const { tools, nextCursor } = await client.request({ method: 'tools/list', params: {} }, options);
    ensure(nextCursor === undefined && tools.length <= 128, 'too_large');
    const snapshot = inspectList({ info: client.getServerVersion(), protocol: client.getNegotiatedProtocolVersion(), capabilities, tools });
    signal.throwIfAborted();
    if (!intent) result = snapshot;
    else {
      ensure(snapshot.stamp === intent.stamp, 'definition');
      expected = { name: intent.name, arguments: intent.args };
      // Raw request avoids SDK schema compilation, argument header mirroring
      // and automatic callTool retries. A local adapter validates the response.
      const reply = await client.request({ method: 'tools/call', params: expected }, options);
      signal.throwIfAborted();
      ensure(step === methods.length + 1, 'unverified');
      result = readResult(intent, reply);
    }
  } catch (error) {
    if (cancel.aborted) throw new CoreError('cancelled');
    if (stop.signal.aborted) throw new CoreError(failure);
    if (deadline.aborted || error?.code === 'REQUEST_TIMEOUT') throw new CoreError('timeout');
    throw error instanceof CoreError ? error : new CoreError(failure);
  } finally {
    if (connected && session && !signal.aborted) await transport.terminateSession().catch(() => {});
    await client.close();
    const interrupted = signal.aborted;
    stop.abort();
    // A late cancellation or list change during session cleanup must not
    // turn an in-flight read into a publishable result.
    if (interrupted && result) throw new CoreError(cancel.aborted ? 'cancelled' : deadline.aborted ? 'timeout' : failure);
  }
  return result;
}
