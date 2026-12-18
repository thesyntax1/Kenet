// Outbound-only relay client, prototype. The desktop dials the relay; it never
// opens a listener, so no port on the user's computer becomes reachable.
// Authority stays in the running Core: a job can only name a route that is in
// the current, revisioned grant, and every call consumes the same one-time
// operation path as a click in the window.
import { randomBytes } from 'node:crypto';

const ID = /^[0-9a-f]{32}$/;
const ROUTE = /^[a-z][a-z0-9-]{0,23}__[a-zA-Z0-9_.-]{1,96}$/;
const TOKEN = /^[0-9A-Za-z_-]{32,128}$/;
const LOOPBACK = new Set(['127.0.0.1', 'localhost', '::1']);
// The Core throws short local codes as messages. Anything else stays opaque, so
// an exception text, a server definition or upstream content never crosses the
// relay. This file intentionally imports no app module: the desktop test runs
// without the repository's dependencies installed.
const LOCAL = /^[a-z][a-z0-9_]{0,30}$/;
const nonce = () => randomBytes(16).toString('hex');
const localCode = error => (typeof error?.message === 'string' && LOCAL.test(error.message) ? error.message : 'unverified');

export class BridgeError extends Error {
  constructor(code) {
    super(code);
    this.name = 'BridgeError';
  }
}

// Plain HTTP is accepted only for a loopback test relay. A real relay must be
// HTTPS, the only scheme this prototype sends a bearer token over.
export function relayOrigin(value) {
  let url;
  try { url = new URL(value); } catch { throw new BridgeError('relay_origin'); }
  const local = LOOPBACK.has(url.hostname.replace(/^\[|\]$/g, ''));
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && local)) throw new BridgeError('relay_origin');
  if (url.username || url.password || url.search || url.hash) throw new BridgeError('relay_origin');
  return `${url.origin}${url.pathname.replace(/\/+$/, '')}`;
}

function jobOf(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new BridgeError('protocol');
  if (!ID.test(body.id) || !ROUTE.test(body.route)) throw new BridgeError('protocol');
  return { id: body.id, route: body.route };
}

// `core` is the same manager the window uses. Nothing else is imported from the
// app, so a future transport can reuse this file unchanged.
export function createBridge({ core, owner, relay, token, routes, fetch: send = globalThis.fetch, wait = 20_000 }) {
  if (typeof owner !== 'string' || !/^[0-9a-f]{48}$/.test(owner)) throw new BridgeError('owner');
  if (typeof token !== 'string' || !TOKEN.test(token)) throw new BridgeError('token');
  // Two separate layers. The window grant is one; this list is the other, and it
  // is chosen while the key is turned on, so a granted route is still unreadable
  // from outside unless it was named here.
  if (!Array.isArray(routes) || !routes.length || routes.length > 32
    || !routes.every(route => typeof route === 'string' && ROUTE.test(route))
    || new Set(routes).size !== routes.length) throw new BridgeError('routes');
  const base = relayOrigin(relay);
  const auth = { authorization: `Bearer ${token}`, accept: 'application/json' };
  const stats = { jobs: 0, calls: 0, denied: 0, errors: 0 };
  const seen = new Set();
  const open = new Set(routes);

  async function request(path, init, signal) {
    const timeout = AbortSignal.timeout(wait + 5_000);
    const res = await send(`${base}${path}`, {
      ...init, redirect: 'error', signal: AbortSignal.any([signal, timeout])
    });
    if (res.status === 401 || res.status === 403) throw new BridgeError('forbidden');
    return res;
  }

  async function next(signal) {
    const res = await request(`/isler?bekle=${wait}`, { headers: auth }, signal);
    if (res.status === 204) return null;
    if (res.status !== 200) throw new BridgeError('relay');
    return jobOf(await res.json().catch(() => { throw new BridgeError('protocol'); }));
  }

  async function reply(body, signal) {
    const res = await request('/yanit', {
      method: 'POST', headers: { ...auth, 'content-type': 'application/json' },
      body: JSON.stringify(body)
    }, signal);
    if (res.status !== 204) throw new BridgeError('relay');
  }

  async function work(job, signal) {
    stats.jobs++;
    // A relay may redeliver after a lost response. Never run the same job twice.
    if (seen.has(job.id)) return;
    seen.add(job.id);
    if (seen.size > 128) seen.delete(seen.values().next().value);
    const scope = core.scope();
    if (!open.has(job.route) || !scope.routes.includes(job.route)) {
      stats.denied++;
      await reply({ id: job.id, error: 'forbidden' }, signal);
      return;
    }
    try {
      const report = await core.fromPanel(owner, {
        route: job.route, revision: scope.revision, operation: nonce(),
        signal: AbortSignal.any([signal, AbortSignal.timeout(10_000)])
      });
      stats.calls++;
      await reply({ id: job.id, report }, signal);
    } catch (error) {
      if (error instanceof BridgeError) throw error;
      if (signal.aborted) return;
      stats.errors++;
      // Only local codes cross the relay, never an exception message.
      await reply({ id: job.id, error: localCode(error) }, signal);
    }
  }

  async function run(signal) {
    let delay = 250;
    while (!signal.aborted) {
      try {
        const job = await next(signal);
        delay = 250;
        if (job) await work(job, signal);
      } catch (error) {
        if (signal.aborted || signal.reason instanceof BridgeError) return;
        if (error instanceof BridgeError) throw error;
        // Network or relay hiccup: back off, then dial again. Nothing is retried
        // as an MCP call, so a lost reply cannot become a second read.
        stats.errors++;
        await new Promise(resolve => {
          const timer = setTimeout(resolve, delay);
          signal.addEventListener('abort', () => { clearTimeout(timer); resolve(); }, { once: true });
        });
        delay = Math.min(delay * 2, 4_000);
      }
    }
  }

  return { run, stats, origin: base };
}
