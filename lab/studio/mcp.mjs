import { McpServer } from '@modelcontextprotocol/server';
import { StdioServerTransport } from '@modelcontextprotocol/server/stdio';
import { z } from 'zod';
import { tools } from './catalog.mjs';
import { attemptKey, identity, schemas } from './contract.mjs';
import { measure } from './measure.mjs';

// Independent of the browser grant protocol. No database, arbitrary resource
// handler, executable, URL, project selector or file argument on this endpoint.
const server = new McpServer(identity);
for (const { id, name, title, description } of tools) {
  server.registerTool(name, {
    title, description, inputSchema: z.strictObject({}), outputSchema: schemas[id],
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
  }, (_args, ctx) => {
    const attempt = ctx.mcpReq._meta?.[attemptKey];
    if (attempt !== undefined && (typeof attempt !== 'string' || !/^[0-9a-f]{32}$/.test(attempt))) {
      return { isError: true, content: [{ type: 'text', text: 'Geçersiz istek.' }] };
    }
    try {
      const data = schemas[id].parse(measure(id));
      return { content: [{ type: 'text', text: JSON.stringify(data) }], structuredContent: data,
        ...(attempt && { _meta: { [attemptKey]: attempt } }) };
    } catch {
      return { isError: true, content: [{ type: 'text', text: 'Kontrol tamamlanamadı.' }] };
    }
  });
}
await server.connect(new StdioServerTransport());
