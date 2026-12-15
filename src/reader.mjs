// A single fixed tool, stdio only. There is no remote MCP endpoint.
import { McpServer } from '@modelcontextprotocol/server';
import { StdioServerTransport } from '@modelcontextprotocol/server/stdio';
import { z } from 'zod';
import { openStore } from './store.mjs';

process.umask(0o077);
const db = openStore(process.env.KENET_DATA);
const mcp = new McpServer({ name: 'kenet-probe', version: '0.1.0' });
mcp.registerTool('kenet_test_kodunu_oku', {
  title: 'Kenet test kodunu bir kez oku',
  description: 'Yalnızca açık Kenet deneyi için oluşturulan sekiz haneli sentetik değeri alır ve tüketir. İkinci okumaya izin vermez.',
  inputSchema: z.strictObject({}),
  outputSchema: z.strictObject({ id: z.string().regex(/^[a-f0-9]{64}$/), code: z.string().regex(/^\d{8}$/) }),
  annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: false }
}, async () => {
  const value = db.take(process.env.KENET_EXPECTED_ID);
  if (!value) return { isError: true, content: [{ type: 'text', text: 'Bekleyen geçerli test yok.' }] };
  return { structuredContent: value, content: [{ type: 'text', text: JSON.stringify(value) }] };
});
await mcp.connect(new StdioServerTransport());
