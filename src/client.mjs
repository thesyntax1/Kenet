import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { openStore, dataDir, validId, validCode } from './store.mjs';

export const toolName = 'kenet_test_kodunu_oku';
const reader = fileURLToPath(new URL('./reader.mjs', import.meta.url));

export async function withClient(dir, expectedId, run) {
  if (expectedId !== undefined && !validId(expectedId)) throw new TypeError('Geçersiz oturum');
  const env = { KENET_DATA: resolve(dir) };
  if (expectedId) env.KENET_EXPECTED_ID = expectedId;
  const transport = new StdioClientTransport({
    command: process.execPath, args: ['--disable-warning=ExperimentalWarning', reader],
    env, stderr: 'inherit', maxBufferSize: 128 * 1024
  });
  const client = new Client({ name: 'kenet-demo', version: '0.1.0' });
  try {
    await client.connect(transport, { timeout: 5000 });
    return await run(client);
  } finally {
    await client.close();
  }
}

export async function readOnce(dir = dataDir, expectedId) {
  return withClient(dir, expectedId, async client => {
    const { tools } = await client.listTools({}, { timeout: 5000 });
    if (tools.length !== 1 || tools[0].name !== toolName) throw new Error('Araç listesi doğrulanamadı.');
    const output = await client.callTool({ name: toolName, arguments: {} }, { timeout: 5000 });
    if (output.isError) return null;
    const { id, code } = output.structuredContent ?? {};
    if (!validId(id) || !validCode(code) || (expectedId !== undefined && id !== expectedId)) {
      throw new Error('MCP yanıtı doğrulanamadı.');
    }
    const db = openStore(dir);
    try {
      if (!db.acknowledge(id, code, expectedId === undefined ? 'terminal' : 'local')) throw new Error('Alındı kaydı oluşturulamadı.');
    } finally { db.close(); }
    return { tool: toolName, code };
  });
}
