import { once } from 'node:events';
import { chmodSync } from 'node:fs';
import { createServer } from 'node:net';
import { McpServer } from '@modelcontextprotocol/server';
import { StdioServerTransport } from '@modelcontextprotocol/server/stdio';
import { codeOf, empty, ensure, identity, nonce, operationKey, readonly, revisionKey } from './contract.mjs';
import { socketPath } from './ipc.mjs';

// One SDK server per local peer. Listing never grants permission. Do not send
// an upstream definition (in particular unrestricted memory arguments) onward.
async function attach(core, socket) {
  const mcp = new McpServer(identity, { logger: {} });
  let listed;
  for (const { route, source, tool, output } of core.routes.values()) {
    mcp.registerTool(route, {
      title: `${source.title} · ${tool.title}`, description: tool.description,
      inputSchema: empty, outputSchema: output, annotations: readonly
    }, async (_, { mcpReq }) => {
      try {
        const { [revisionKey]: revision = listed?.revision, [operationKey]: operation = nonce() } = mcpReq._meta ?? {};
        ensure(listed?.routes.includes(route) && revision === listed.revision, 'not_listed');
        const report = await core.fromMcp({ route, revision, operation, signal: mcpReq.signal });
        return { structuredContent: report, content: [{ type: 'text', text: JSON.stringify(report) }],
          _meta: { [operationKey]: operation } };
      } catch (error) {
        return { isError: true, content: [{ type: 'text', text: codeOf(error) }] };
      }
    });
  }
  mcp.server.use('tools/list', async (request, ctx, next) => {
    const list = await next(request, ctx);
    listed = core.scope();
    const allowed = new Set(listed.routes);
    return { ...list, tools: list.tools.filter(t => allowed.has(t.name)), _meta: { [revisionKey]: listed.revision } };
  });
  const unsubscribe = core.onChange(() => {
    if (listed && mcp.isConnected()) mcp.server.sendToolListChanged().catch(() => socket.destroy());
  });
  socket.once('close', unsubscribe);
  mcp.server.onclose = () => socket.destroy();
  await mcp.connect(new StdioServerTransport(socket, socket, { maxBufferSize: 128 * 1024 }));
}

export async function openGateway(core, dir) {
  const path = socketPath(dir, true);
  const peers = new Set();
  const server = createServer(socket => {
    peers.add(socket);
    socket.setTimeout(16 * 60_000, () => socket.destroy());
    socket.on('error', () => socket.destroy());
    socket.once('close', () => peers.delete(socket));
    attach(core, socket).catch(() => socket.destroy());
  });
  server.maxConnections = 8;
  server.listen(path);
  await once(server, 'listening');
  try { chmodSync(path, 0o600); }
  catch (error) { server.close(); throw error; }
  const timer = setInterval(() => core.tick(), 1000).unref();
  return async () => {
    clearInterval(timer);
    for (const socket of peers) socket.destroy();
    await new Promise(resolve => server.close(resolve));
  };
}
