import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { fonts } from '../lab/studio/catalog.mjs';
import { readInput } from '../lab/studio/measure.mjs';
import { codeOf, validOwner } from './contract.mjs';

function assets(preview) {
  const files = new Map();
  for (const [file, mime] of [['index.html', 'text/html'], ['core.css', 'text/css'], ['app.js', 'text/javascript']]) {
    let data = readFileSync(new URL(`./web/${file}`, import.meta.url));
    if (file === 'index.html') data = Buffer.from(data.toString().replaceAll('@location@', preview ? 'Bulut çalışma alanı' : 'Yerel çalışma alanı'));
    files.set(file === 'index.html' ? '/' : `/${file}`, { data, type: mime + '; charset=utf-8' });
  }
  for (const file of ['mark.svg', ...fonts]) {
    const data = readInput('site/' + file);
    if (data) files.set('/' + file, { data, type: file === 'mark.svg' ? 'image/svg+xml' : 'font/woff2' });
  }
  return files;
}

function limiter(max) {
  const times = [];
  return () => {
    const now = performance.now();
    while (times.length && now - times[0] >= 60_000) times.shift();
    if (times.length >= max) return false;
    times.push(now);
    return true;
  };
}

const status = {
  invalid: 400, forbidden: 403, locked: 409, busy: 409, changed: 409, duplicate: 409, limit: 429, rate: 429, timeout: 504
};

export function dashboard(core, { preview = false } = {}) {
  const files = assets(preview);
  const scan = limiter(6), start = limiter(60);
  const actions = new Map([['/api/tara', { action: 'tara' }], ['/api/kapat', { action: 'kapat' }]]);
  for (const route of core.routes.keys()) {
    for (const action of ['izin', 'kaldir', 'cagir']) actions.set(`/api/${action}/${route}`, { action, route });
  }
  return createServer({ requestTimeout: 6000, headersTimeout: 5000 }, async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'");
    const send = (code, data) => {
      if (res.destroyed) return;
      res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(data));
    };
    const read = req.method === 'GET' || req.method === 'HEAD';
    if (read && files.has(req.url)) {
      const { data, type } = files.get(req.url);
      res.writeHead(200, { 'Content-Type': type, 'Content-Length': data.length });
      return res.end(req.method === 'HEAD' ? undefined : data);
    }
    const target = actions.get(req.url);
    if (!(read && req.url === '/api/durum') && !(req.method === 'POST' && target)) return send(404, { error: 'missing' });
    const owner = req.headers['x-kenet-core'];
    const site = req.headers['sec-fetch-site'];
    if (!validOwner(owner) || (site && site !== 'same-origin')) return send(403, { error: 'forbidden' });
    if (req.headers['transfer-encoding'] || Number(req.headers['content-length'] ?? 0) !== 0) {
      req.resume();
      return send(400, { error: 'no_input' });
    }
    if (read) {
      core.heartbeat(owner);
      return send(200, { state: core.view(owner) });
    }
    const { action, route } = target;
    // Removal and heartbeat are never starved by a busy read or rate limit.
    if ((action === 'tara' && !scan()) || (['izin', 'cagir'].includes(action) && !start())) {
      return send(429, { error: 'rate', state: core.view(owner) });
    }
    const revision = req.headers['x-kenet-revision'];
    try {
      let report;
      if (action === 'tara') await core.scan(owner);
      else if (action === 'kapat') core.release(owner);
      else if (action === 'cagir') {
        const controller = new AbortController();
        res.once('close', () => { if (!res.writableFinished) controller.abort(); });
        report = await core.fromPanel(owner, { route, revision, operation: req.headers['x-kenet-operation'], signal: controller.signal });
      } else core.setAccess(owner, revision, route, action === 'izin');
      send(200, { state: core.view(owner), report });
    } catch (error) {
      const reason = codeOf(error);
      send(status[reason] ?? 503, { error: reason, state: core.view(owner) });
    }
  });
}
