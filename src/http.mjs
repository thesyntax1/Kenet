import { createServer } from 'node:http';
import { existsSync, readFileSync } from 'node:fs';
import { dataDir, hash, openStore, validCode, validId, validTicket } from './store.mjs';
import { HEARTBEAT_TIMEOUT, LINK_TTL, MAX_REQUESTS, validNonce } from './link.mjs';
import { readOnce } from './client.mjs';
import { samples, validSelection } from '../site/samples.js';

// Only the allowlisted assets below are public. No file browser, MCP-over-HTTP,
// proxy, arbitrary URL, command, credentials or user-supplied free text.
function assets(preview) {
  const map = new Map();
  const file = s => new URL('../site/' + s, import.meta.url);
  function add(name, type) { map.set('/' + name, { type, data: readFileSync(file(name)) }); }
  for (const name of ['app.js', 'link.js', 'once.js', 'samples.js', 'choices.js', 'transport.js', 'session.js']) add(name, 'text/javascript; charset=utf-8');
  add('style.css', 'text/css; charset=utf-8');
  add('mark.svg', 'image/svg+xml');
  for (const family of ['manrope', 'space-grotesk', 'plex']) {
    for (const range of ['latin','latin-ext']) add(`fonts/${family}-${range}.woff2`, 'font/woff2');
  }
  const zip = new URL('../kenet-faz0.zip', import.meta.url);
  const downloadable = existsSync(zip);
  if (downloadable) map.set('/kenet-faz0.zip', { type: 'application/zip', data: readFileSync(zip) });
  const html = readFileSync(file('index.html'), 'utf8')
    .replaceAll('@mode@', preview ? 'preview' : 'local')
    .replaceAll('@minutes@', String(LINK_TTL / 60_000))
    .replaceAll('@limit@', String(MAX_REQUESTS))
    .replaceAll('@offline@', String(HEARTBEAT_TIMEOUT / 1000))
    .replaceAll('@download@', downloadable ? '' : 'hidden');
  for (const [path, flow] of [['/', 'link'], ['/tek', 'once']]) {
    const page = html.replaceAll('@flow@', flow).replaceAll('@title@', flow === 'link' ? 'Araç keşfi' : 'Bağlantı testi');
    map.set(path, { type: 'text/html; charset=utf-8', data: Buffer.from(page) });
  }
  return map;
}

async function readBody(req) {
  if (Number(req.headers['content-length']) > 200) return null;
  let data = '';
  for await (const chunk of req) {
    if (chunk.length + data.length > 200) return null;
    data += chunk.toString('utf8');
  }
  try { return JSON.parse(data); } catch { return null; }
}

const operations = new Set(['/api/submit', '/api/status', '/api/cancel', '/api/try-locally']);
const linkActions = new Map(['allow', 'poll', 'answer', 'confirm', 'revoke'].map(action => ['/api/link/' + action, action]));
function validLinkBody(action, data) {
  if (action === 'allow' && Object.hasOwn(data, 'tools')) return Object.keys(data).length === 2 && validSelection(data.tools);
  if (action !== 'answer' && action !== 'confirm') return Object.keys(data).length === 1;
  if (!validNonce(data.nonce) || Object.keys(data).length !== 3) return false;
  return action === 'answer' ? samples.some(s => s.valid(data[s.id])) : validId(data.proof);
}

export function createDemo({ dir = dataDir, preview = false, onReady = () => {}, onAllowed = () => {} } = {}) {
  const files = assets(preview);
  const store = openStore(dir);
  store.link.reset(); // A restarted HTTP server must not inherit an open permission.
  const gc = setInterval(store.cleanup, 5000).unref();
  let running = false;
  const server = createServer({ requestTimeout: 10_000, headersTimeout: 8_000 }, async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('Content-Security-Policy', "default-src 'self'; base-uri 'none'; script-src 'self'; connect-src 'self'; font-src 'self'; style-src 'self'; img-src 'self'; form-action 'none'; object-src 'none'");
    const reply = (status, body) => {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(body));
    };
    const fail = (status, error) => reply(status, { status: error });
    try {
      const path = req.url.split('?')[0];
      if (req.method === 'HEAD' || req.method === 'GET') {
        const asset = files.get(path);
        if (!asset) return fail(404, 'missing');
        if (path === '/kenet-faz0.zip') res.setHeader('Content-Disposition', 'attachment; filename="Kenet-Faz0.zip"');
        res.writeHead(200, { 'Content-Type': asset.type, 'Content-Length': asset.data.length });
        res.end(req.method === 'HEAD' ? undefined : asset.data);
        return;
      }
      const action = linkActions.get(path);
      if ((!action && !operations.has(path)) || req.method !== 'POST' || path !== req.url) return fail(405, 'unsupported');
      // Non-simple requests only. No permissive CORS or preflight route.
      if ((req.headers['sec-fetch-site'] && req.headers['sec-fetch-site'] !== 'same-origin') ||
          req.headers['x-kenet-test'] !== '1' || req.headers['content-type']?.split(';')[0] !== 'application/json') {
        return fail(403, 'not_allowed');
      }
      const data = await readBody(req);
      if (!data || !validTicket(data.ticket)) return fail(400, 'invalid');
      const id = hash(data.ticket);
      if (action) {
        if (!validLinkBody(action, data)) return fail(400, 'invalid');
        const state = store.link.visit(action, id, data);
        if (state.status === 'invalid') return fail(400, 'invalid');
        if (action === 'allow' && state.status === 'idle') onAllowed();
        if (state.status === 'limited') return fail(429, 'limited');
        return reply(['busy', 'stale'].includes(state.status) ? 409 : 200, state);
      }
      const isSubmit = path === '/api/submit';
      if ((isSubmit && !validCode(data.code)) || Object.keys(data).length !== (isSubmit ? 2 : 1)) return fail(400, 'invalid');
      if (isSubmit) {
        const state = store.submit(id, data.code);
        if (state.status === 'limited') return fail(429, 'limited');
        if (state.status !== 'pending') return reply(409, state);
        onReady();
        return reply(200, state);
      }
      if (path === '/api/cancel') return reply(200, store.cancel(id));
      if (path === '/api/try-locally' && !running && store.status(id).status === 'pending') {
        // Optional self-test: this browser can ONLY consume its OWN pending sample.
        // The HTTP response is a digest, never the original 8 digits.
        running = true;
        try { await readOnce(dir, id); } finally { running = false; }
      }
      return reply(200, store.status(id));
    } catch {
      if (!res.headersSent) fail(503, 'unavailable');
      else res.end();
    }
  });
  server.on('close', () => {
    clearInterval(gc);
    store.link.reset('shutdown');
    store.close();
  });
  return server;
}
