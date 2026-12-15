import { hash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { z } from 'zod';

// A single lab policy, not a registry populated by the server or the caller.
export const tool = 'open_nodes';
export const project = 'Kuzey';
export const timeout = 5000;

export const fingerprint = observations => hash('sha256', JSON.stringify(observations));

function compatible(definition) {
  const { annotations, inputSchema, outputSchema } = definition;
  const names = inputSchema?.properties?.names;
  return annotations?.readOnlyHint === true && annotations.destructiveHint === false &&
    annotations.openWorldHint === false && inputSchema?.type === 'object' &&
    isDeepStrictEqual(inputSchema.required, ['names']) && names?.type === 'array' && names.items?.type === 'string' &&
    outputSchema?.type === 'object' && outputSchema.properties?.entities?.type === 'array' &&
    outputSchema.properties?.relations?.type === 'array';
}

// open_nodes can include edges to unrequested nodes. A successful MCP response
// alone is insufficient: allow one record and no edges or other observations.
const response = z.strictObject({
  isError: z.literal(false).optional(),
  content: z.tuple([z.strictObject({ type: z.literal('text'), text: z.string().max(1024) })]),
  structuredContent: z.strictObject({
    entities: z.tuple([z.strictObject({
      name: z.string(),
      entityType: z.literal('demo-project'),
      observations: z.tuple([z.string().regex(/^[0-9a-f]{32}$/), z.string().regex(/^[1-9][0-9]?$/)])
    })]),
    relations: z.tuple([])
  })
});

export function verifyProject(output, expectedProject, expectedHash) {
  const parsed = response.safeParse(output);
  if (!parsed.success) return { error: 'invalid_result' };
  const { structuredContent, content } = parsed.data;
  const { name, observations } = structuredContent.entities[0];
  if (name !== expectedProject) return { error: 'invalid_result' };
  if (fingerprint(observations) !== expectedHash) return { error: 'mismatch' };
  // Never treat free text as instructions or as a fallback for structured data.
  try {
    if (!isDeepStrictEqual(JSON.parse(content[0].text), structuredContent)) return { error: 'mismatch' };
  } catch { return { error: 'invalid_result' }; }
  return { openTasks: Number(observations[1]) };
}

// This part has no file path, SQLite handle, browser ticket or expected value.
export async function readProject(client, expectedHash, signal) {
  signal.throwIfAborted();
  const server = client.getServerVersion();
  if (server?.name !== 'memory-server' || server.version !== '2.2.3') return { error: 'wrong_server' };

  const options = { timeout, signal };
  const { tools, nextCursor } = await client.listTools({}, { ...options, cacheMode: 'refresh' });
  const matches = tools.filter(t => t.name === tool);
  if (nextCursor !== undefined || matches.length !== 1 || !compatible(matches[0])) return { error: 'wrong_tool' };

  signal.throwIfAborted();
  const output = await client.callTool({ name: tool, arguments: { names: [project] } },
    { ...options, toolDefinition: matches[0] });
  signal.throwIfAborted();
  const result = verifyProject(output, project, expectedHash);
  if (result.error) return result;
  return { status: 'verified', discovered: tools.length, tool, project, openTasks: result.openTasks };
}
