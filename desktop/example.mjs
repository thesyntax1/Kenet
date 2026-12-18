// A separate example process started only for a user-requested trial.
// It serves no files and only the three example tools, on IPv4 loopback.
import { randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import { McpServer, WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/server';
import { z } from 'zod';

// In managed mode only the worker receives this key, never the webview.
const key = process.connected ? randomBytes(16).toString('hex') : undefined;
const identity = { name: 'ornek-mcp', version: '1.0.0' };
const annotations = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
const empty = z.strictObject({});
const data = value => ({ structuredContent: value, content: [{ type: 'text', text: JSON.stringify(value) }] });

function example() {
  const api = new McpServer(identity);
  api.registerTool('get_status', {
    annotations, inputSchema: empty, outputSchema: z.strictObject({ status: z.string() })
  }, () => data({ status: 'ready' }));
  api.registerTool('get_server_version', {
    annotations, inputSchema: empty, outputSchema: z.strictObject({ version: z.string() })
  }, () => data({ version: identity.version }));
  api.registerTool('get-sum', {
    annotations, inputSchema: z.strictObject({ a: z.number(), b: z.number() }),
    outputSchema: z.strictObject({ sum: z.number() })
  }, ({ a, b }) => data({ sum: a + b }));
  return api;
}

const server = createServer({ requestTimeout: 5000, headersTimeout: 4000 }, async (req, res) => {
  const host = `127.0.0.1:${server.address().port}`;
  const h = req.headers;
  if (req.method !== 'POST' || req.url !== '/mcp' || h.host !== host || h['x-kenet-example'] !== key ||
      ['origin', 'cookie', 'authorization', 'transfer-encoding'].some(key => key in h) ||
      h['content-type'] !== 'application/json' || !(Number(h['content-length']) <= 4096)) {
    return res.writeHead(403).end();
  }
  const api = example();
  try {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const request = new Request(`http://${host}/mcp`, { method: 'POST', headers: h, body: Buffer.concat(chunks) });
    const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    await api.connect(transport);
    const reply = await transport.handleRequest(request);
    const body = Buffer.from(await reply.arrayBuffer());
    res.writeHead(reply.status, { 'content-type': 'application/json', connection: 'close' }).end(body);
  } catch { res.writeHead(400).end(); }
  finally { await api.close(); }
});
server.maxConnections = 4;
server.setTimeout(6000);
function shutdown() {
  server.close();
  server.closeAllConnections();
  if (process.connected) process.disconnect();
}
if (process.connected) process.once('disconnect', shutdown);
server.listen(0, '127.0.0.1', () => {
  const { port } = server.address();
  if (process.send) process.send({ port, key });
  else console.log(`Kenet MCP örneği · Port: ${port}`);
});
// Failsafe for a suspended/abandoned operator. The parent normally ends the
// process on click-away, rejection, cancellation, or after the first result.
setTimeout(shutdown, 180_000).unref();
