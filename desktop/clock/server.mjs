import { McpServer } from '@modelcontextprotocol/server';
import { StdioServerTransport } from '@modelcontextprotocol/server/stdio';
import { attempt, identity, input, output, reading, tool } from './contract.mjs';

const server = new McpServer(identity);
server.registerTool(tool, {
  title: 'Dünya saati', inputSchema: input, outputSchema: output,
  annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
}, ({ zone }, ctx) => {
  const id = ctx.mcpReq._meta?.[attempt];
  if (typeof id !== 'string' || !/^[a-f0-9]{32}$/.test(id)) {
    return { isError: true, content: [{ type: 'text', text: 'İşlem kimliği eksik.' }] };
  }
  const at = Date.now();
  const data = { zone, at, values: reading(zone, at) };
  return { structuredContent: data, content: [{ type: 'text', text: JSON.stringify(data) }], _meta: { [attempt]: id } };
});
await server.connect(new StdioServerTransport());
