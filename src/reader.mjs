// Exactly one fixed tool per stdio process. In particular, the browser-initiated
// single-use self-test can never request a code from an authorized tab.
import { McpServer } from '@modelcontextprotocol/server';
import { StdioServerTransport } from '@modelcontextprotocol/server/stdio';
import { z } from 'zod';
import { openStore } from './store.mjs';
import { errors, MAX_REQUESTS, requestCode, requestTool } from './link.mjs';

process.umask(0o077);
const db = openStore(process.env.KENET_DATA);
const mcp = new McpServer({ name: 'kenet-probe', version: '0.2.0' });
const inputSchema = z.strictObject({});
const code = z.string().regex(/^\d{8}$/);
const result = value => ({ structuredContent: value, content: [{ type: 'text', text: JSON.stringify(value) }] });

if (process.argv.includes('--request')) {
  mcp.registerTool(requestTool, {
    title: 'Kenet sekmesinden test kodu iste',
    description: 'İzinli ve açık olan deneme sekmesinden yeni, rastgele sekiz rakam ister. Hesaplara ve giriş kodlarına erişmez.',
    inputSchema,
    outputSchema: z.strictObject({ nonce: z.string().regex(/^[a-f0-9]{32}$/), sequence: z.number().int().min(1).max(MAX_REQUESTS), code }),
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false }
  }, async (_, ctx) => {
    const value = await requestCode(db.link, ctx.mcpReq.signal);
    if (value.error) return { isError: true, structuredContent: value, content: [{ type: 'text', text: errors[value.error] }] };
    return result(value);
  });
} else {
  mcp.registerTool('kenet_test_kodunu_oku', {
    title: 'Kenet test kodunu bir kez oku',
    description: 'Yalnızca açık Kenet deneyi için oluşturulan sekiz haneli sentetik değeri alır ve tüketir. İkinci okumaya izin vermez.',
    inputSchema,
    outputSchema: z.strictObject({ id: z.string().regex(/^[a-f0-9]{64}$/), code }),
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: false }
  }, async () => {
    const value = db.take(process.env.KENET_EXPECTED_ID);
    if (!value) return { isError: true, content: [{ type: 'text', text: 'Bekleyen geçerli test yok.' }] };
    return result(value);
  });
}
await mcp.connect(new StdioServerTransport());
