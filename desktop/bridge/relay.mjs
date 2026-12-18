import { randomBytes, createHash, timingSafeEqual } from 'node:crypto';
import { createServer } from 'node:http';

const ID = /^[0-9a-f]{32}$/;
const TOKEN = /^[0-9A-Za-z_-]{32,128}$/;
const MAX_BODY = 64 * 1024;

const digest = value => createHash('sha256').update(value).digest();

export async function startRelay({ token, wait = 20_000 } = {}) {
  if (typeof token !== 'string' || !TOKEN.test(token)) throw new Error('relay_token');
  const expected = digest(`Bearer ${token}`);
  const queue = [];
  const replies = [];
  let hold = null;
  let closed = false;

  const authorized = header => typeof header === 'string' && header.length < 512
    && timingSafeEqual(digest(header), expected);

  function hand(job, res) {
    res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(job));
  }

  const server = createServer({ requestTimeout: wait + 5_000, headersTimeout: 5_000 }, (req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    const local = req.headers.host?.startsWith('127.0.0.1:');
    if (closed || !local || !authorized(req.headers.authorization)) {
      res.writeHead(401, { connection: 'close' }).end();
      return;
    }
    if (req.method === 'GET' && url.pathname === '/isler') {
      const job = queue.shift();
      if (job) return hand(job, res);
      const leave = Number(url.searchParams.get('bekle')) || 0;
      const timer = setTimeout(() => {
        hold = null;
        if (!res.writableEnded) res.writeHead(204).end();
      }, Math.min(Math.max(leave, 100), wait));
      hold = {
        settle: next => { hold = null; clearTimeout(timer); if (!res.writableEnded) hand(next, res); },
        leave: () => { hold = null; clearTimeout(timer); if (!res.writableEnded) res.writeHead(204).end(); }
      };
      res.on('close', () => {
        clearTimeout(timer);
        if (hold) hold = null;
      });
      return;
    }
    if (req.method === 'POST' && url.pathname === '/yanit') {
      let size = 0;
      const parts = [];
      req.on('data', chunk => {
        size += chunk.length;
        if (size > MAX_BODY) { res.writeHead(413, { connection: 'close' }).end(); req.destroy(); }
        else parts.push(chunk);
      });
      req.on('end', () => {
        if (res.writableEnded) return;
        let body;
        try { body = JSON.parse(Buffer.concat(parts).toString('utf8')); } catch { res.writeHead(400).end(); return; }
        if (!body || !ID.test(body.id) || ('report' in body) === ('error' in body)) { res.writeHead(400).end(); return; }
        replies.push(body);
        res.writeHead(204).end();
      });
      return;
    }
    res.writeHead(404).end();
  });
  server.maxConnections = 4;
  server.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  const { port } = server.address();

  return {
    url: `http://127.0.0.1:${port}`,
    token,
    replies,
    // Only the test process can queue a job; there is no arrival endpoint.
    push(route, id = randomBytes(16).toString('hex')) {
      const job = { id, route };
      if (hold) hold.settle(job);
      else queue.push(job);
      return job;
    },
    async close() {
      if (closed) return;
      closed = true;
      if (hold) hold.leave();
      await new Promise(resolve => server.close(resolve));
    }
  };
}
