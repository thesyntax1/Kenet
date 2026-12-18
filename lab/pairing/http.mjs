import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { codeOf, ensure } from '../../core/contract.mjs';
import { fonts } from '../studio/catalog.mjs';
import { readInput } from '../studio/measure.mjs';
import { createApprovals } from './approvals.mjs';

const file = name => readFileSync(new URL(name, import.meta.url));
const escape = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

function page(preview) {
  // The only draft is the published, fixed text. No telemetry, result, page URL
  // or account identifier can be added to the mail link by an HTTP request.
  const draft = file('./ARENA.md').toString().replaceAll('\r\n', '\n');
  const subject = draft.match(/^\*\*Subject:\*\* (.+)$/m)?.[1];
  const body = draft.match(/```text\n([^`]+)\n```/)?.[1];
  // The draft is a fixed, plain-text message from this repository. No request
// data reaches it, so the allowed set only has to admit ordinary prose: no
// angle brackets, quotes, ampersands, backticks or line breaks inside a line.
  ensure(subject && /^[a-z0-9 .,!'()/-]{1,120}$/i.test(subject)
    && body && /^[a-z0-9 .,?!'();:\-\n]{1,1600}$/i.test(body), 'invalid');
  const address = 'privacy@arena.ai';
  const message = body.split('\n\n').map(p => p.replaceAll('\n', ' ')).join('\n\n');
  const mailto = 'mailto:' + address + '?subject=' + encodeURIComponent(subject) +
    '&body=' + encodeURIComponent(message.replaceAll('\n', '\r\n'));
  return Buffer.from(file('./web/index.html').toString()
    .replace('@mode@', preview ? 'preview' : 'local')
    .replace('@location@', preview ? 'Bulut çalışma alanı' : 'Yerel çalışma alanı')
    .replace('@art@', file('./web/route.svg').toString())
    .replaceAll('@mail@', escape(mailto)).replace('@address@', address)
    .replace('@subject@', escape(subject)).replace('@message@', escape(message)));
}

const actions = new Map([
  ['POST /api/istek', 'prepare'], ['POST /api/onay', 'approve'], ['POST /api/reddet', 'decline'],
  ['POST /api/iptal', 'cancel'], ['GET /api/durum', 'status']
]);
const codes = { invalid: 400, forbidden: 403, busy: 409, duplicate: 409, spent: 409, gone: 410, rate: 429 };

export function approvalPanel({ preview = false, ...options } = {}) {
  const approvals = createApprovals(options);
  const assets = new Map([
    ['/', ['text/html; charset=utf-8', page(preview)]],
    ['/app.js', ['text/javascript; charset=utf-8', file('./web/app.js')]],
    ['/panel.css', ['text/css; charset=utf-8', file('./web/panel.css')]]
  ]);
  for (const name of ['mark.svg', ...fonts]) {
    const data = readInput('site/' + name);
    if (data) assets.set('/' + name, [name === 'mark.svg' ? 'image/svg+xml' : 'font/woff2', data]);
  }

  const server = createServer({ headersTimeout: 5000, requestTimeout: 6000 }, async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('Content-Security-Policy', "default-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'");
    const json = (status, data) => {
      if (res.destroyed) return;
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(data));
    };
    if ((req.method === 'GET' || req.method === 'HEAD') && assets.has(req.url)) {
      const [type, data] = assets.get(req.url);
      res.writeHead(200, { 'Content-Type': type, 'Content-Length': data.length });
      return res.end(req.method === 'GET' ? data : undefined);
    }
    const action = actions.get(req.method + ' ' + req.url);
    if (!action) return json(404, { error: 'missing' });
    const site = req.headers['sec-fetch-site'];
    if (site && site !== 'same-origin') return json(403, { error: 'forbidden' });
    if (req.headers['transfer-encoding'] || Number(req.headers['content-length'] ?? 0) !== 0) {
      req.resume();
      return json(400, { error: 'invalid' });
    }
    const controller = new AbortController();
    res.once('close', () => { if (!res.writableFinished) controller.abort(); });
    try {
      json(200, await approvals.handle({
        action, owner: req.headers['x-kenet-owner'], id: req.headers['x-kenet-operation'],
        confirmation: req.headers['x-kenet-confirmation'], signal: controller.signal
      }));
    } catch (error) {
      const reason = codeOf(error);
      json(codes[reason] ?? 503, { error: codes[reason] ? reason : 'failed' });
    }
  });

  async function close() {
    const stopped = server.listening ? new Promise(resolve => server.close(resolve)) : undefined;
    await approvals.close();
    await stopped;
  }
  return { server, close };
}
