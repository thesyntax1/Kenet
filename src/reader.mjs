// Two isolated stdio endpoints. A web-initiated legacy self-test can never
// dispatch a request into the permission-scoped tool catalog.
import { McpServer } from '@modelcontextprotocol/server';
import { StdioServerTransport } from '@modelcontextprotocol/server/stdio';
import { z } from 'zod';
import { openStore } from './store.mjs';
import { errors, MAX_REQUESTS, requestSample } from './link.mjs';
import { samples, sampleByName } from '../site/samples.js';

process.umask(0o077);
const db = openStore(process.env.KENET_DATA);
const mcp = new McpServer({ name: 'kenet-probe', version: '0.4.0' });
const inputSchema = z.strictObject({});
const formats = {
  code: z.string().regex(/^\d{8}$/),
  color: z.string().regex(/^#[A-F0-9]{6}$/),
  dice: z.number().int().min(1).max(6)
};
const result = value => ({ structuredContent: value, content: [{ type: 'text', text: JSON.stringify(value) }] });

if (process.argv.includes('--request')) {
  let lastListed = null;
  for (const { id, name, title, description } of samples) {
    mcp.registerTool(name, {
      title, description, inputSchema,
      outputSchema: z.strictObject({ nonce: z.string().regex(/^[a-f0-9]{32}$/),
        sequence: z.number().int().min(1).max(MAX_REQUESTS), [id]: formats[id] }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false }
    }, async (_, ctx) => {
      const { 'kenet.local/revision': revision = lastListed, 'kenet.local/operation': operation } = ctx.mcpReq._meta ?? {};
      const value = await requestSample(db.link, ctx.mcpReq.signal, id, revision, operation);
      if (value.error) return { isError: true, structuredContent: value, content: [{ type: 'text', text: errors[value.error] }] };
      return result(value);
    });
  }

  // Filter the SDK's actual schema-bearing tools/list response at request time.
  // Even callers that skip discovery face the independent atomic begin() check.
  mcp.server.use('tools/list', async (request, ctx, next) => {
    const list = await next(request, ctx);
    const scope = db.link.discovery();
    lastListed = scope.revision ?? null;
    return { ...list, tools: list.tools.filter(t => scope.tools.includes(sampleByName(t.name)?.id)),
      _meta: { 'kenet.local/status': scope.status, 'kenet.local/revision': lastListed,
        'kenet.local/generation': scope.generation } };
  });

  // SQLite is shared with the browser process. Watch only the scope, never
  // payloads. No separate daemon; the observer lives with this stdio connection.
  const fingerprint = () => {
    const { generation, status } = db.link.discovery();
    return `${generation}:${status}`;
  };
  let previous = fingerprint();
  const watcher = setInterval(async () => {
    if (!mcp.isConnected()) return;
    const current = fingerprint();
    if (current === previous) return;
    previous = current;
    try { await mcp.server.sendToolListChanged(); } catch { /* Transport closing. */ }
  }, 350).unref();
  mcp.server.onclose = () => clearInterval(watcher);
} else {
  mcp.registerTool('kenet_test_kodunu_oku', {
    title: 'Kenet test kodunu bir kez oku',
    description: 'Yalnızca açık Kenet deneyi için oluşturulan sekiz haneli sentetik değeri alır ve tüketir. İkinci okumaya izin vermez.',
    inputSchema,
    outputSchema: z.strictObject({ id: z.string().regex(/^[a-f0-9]{64}$/), code: formats.code }),
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: false }
  }, async () => {
    const value = db.take(process.env.KENET_EXPECTED_ID);
    if (!value) return { isError: true, content: [{ type: 'text', text: 'Bekleyen geçerli test yok.' }] };
    return result(value);
  });
}
await mcp.connect(new StdioServerTransport());
