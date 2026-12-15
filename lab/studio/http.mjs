import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { fonts, tools } from './catalog.mjs';
import { readInput } from './measure.mjs';

function publicFiles(preview) {
  const files = new Map();
  function add(path, source, type) {
    files.set(path, { type, data: readFileSync(new URL(source, import.meta.url)) });
  }
  add('/', './web/index.html', 'text/html; charset=utf-8');
  const index = files.get('/');
  index.data = Buffer.from(index.data.toString().replaceAll('@location@', preview ? 'Bulut çalışma alanı' : 'Yerel proje'));
  add('/app.js', './web/app.js', 'text/javascript; charset=utf-8');
  add('/catalog.mjs', './catalog.mjs', 'text/javascript; charset=utf-8');
  add('/studio.css', './web/studio.css', 'text/css; charset=utf-8');
  for (const name of ['mark.svg', ...fonts]) {
    const data = readInput('site/' + name);
    if (data) files.set('/' + name, { data, type: name === 'mark.svg' ? 'image/svg+xml' : 'font/woff2' });
  }
  return files;
}

// A shared demo of the *public release*, not a general MCP bridge. Reuse the
// one stdio session opened by the operator. No process creation per visitor.
export async function createStudio(run, { preview = false } = {}) {
  const files = publicFiles(preview);
  const actions = new Map([...tools.map(t => t.id), 'hepsi'].map(id => ['/api/kontrol/' + id, id]));
  const latest = new Map();
  const activity = [];
  const starts = [];
  let busy = false;
  async function update(id) {
    const { reports } = await run(id);
    // Publish the whole batch only after the client verifies every response.
    for (const report of reports) {
      latest.set(report.id, report);
      const { name, at, ms, summary } = report;
      activity.unshift({ name, at, ms, review: summary.review });
    }
    activity.splice(12);
  }
  await update('hepsi');
  return createServer({ requestTimeout: 6000, headersTimeout: 5000 }, async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'");
    const send = (status, body) => {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(body));
    };
    const snapshot = () => send(200, { reports: [...latest.values()], activity });
    if (req.method === 'GET' || req.method === 'HEAD') {
      if (req.url === '/api/rapor') return snapshot();
      const file = files.get(req.url);
      if (!file) return send(404, { error: 'missing' });
      res.writeHead(200, { 'Content-Type': file.type, 'Content-Length': file.data.length });
      return res.end(req.method === 'GET' ? file.data : undefined);
    }
    const id = actions.get(req.url);
    if (req.method !== 'POST' || !id) return send(405, { error: 'unsupported' });
    if (req.headers['x-kenet-studio'] !== '1' ||
        (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site'] !== 'same-origin')) {
      return send(403, { error: 'denied' });
    }
    if (req.headers['transfer-encoding'] || Number(req.headers['content-length'] ?? 0) !== 0) {
      req.resume();
      return send(400, { error: 'no_input' });
    }
    if (busy) return send(409, { error: 'busy' });
    const now = performance.now();
    while (starts.length && now - starts[0] >= 60_000) starts.shift();
    if (starts.length >= 60) return send(429, { error: 'limit' });
    starts.push(now);
    busy = true;
    try {
      await update(id);
      snapshot();
    } catch { send(503, { error: 'unverified' }); }
    finally { busy = false; }
  });
}
