import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { openStore, dataDir, validId, validCode } from './store.mjs';
import { errors, MAX_REQUESTS, REQUEST_TIMEOUT, requestTool, validNonce } from './link.mjs';

export const toolName = 'kenet_test_kodunu_oku';
const reader = fileURLToPath(new URL('./reader.mjs', import.meta.url));

export async function withClient(dir, expectedId, run, tool = toolName) {
  if (![toolName, requestTool].includes(tool) || (expectedId !== undefined && (tool !== toolName || !validId(expectedId)))) {
    throw new TypeError('Geçersiz araç veya oturum');
  }
  const env = { KENET_DATA: resolve(dir) };
  if (expectedId) env.KENET_EXPECTED_ID = expectedId;
  const args = ['--disable-warning=ExperimentalWarning', reader];
  if (tool === requestTool) args.push('--request');
  const transport = new StdioClientTransport({
    command: process.execPath, args, env, stderr: 'inherit', maxBufferSize: 128 * 1024
  });
  const client = new Client({ name: 'kenet-demo', version: '0.2.0' });
  try {
    await client.connect(transport, { timeout: 5000 });
    return await run(client);
  } finally {
    await client.close();
  }
}

async function callOnly(client, name, timeout) {
  const { tools } = await client.listTools({}, { timeout: 5000 });
  if (tools.length !== 1 || tools[0].name !== name) throw new Error('Araç listesi doğrulanamadı.');
  return client.callTool({ name, arguments: {} }, { timeout });
}

export async function requestOnce(dir = dataDir) {
  return withClient(dir, undefined, async client => {
    const output = await callOnly(client, requestTool, REQUEST_TIMEOUT + 3000);
    if (output.isError) {
      const reason = output.structuredContent?.error;
      if (!Object.hasOwn(errors, reason)) throw new Error('Beklenmeyen MCP hatası.');
      return { error: reason };
    }
    const { nonce, sequence, code } = output.structuredContent ?? {};
    if (!validNonce(nonce) || !Number.isSafeInteger(sequence) || sequence < 1 || sequence > MAX_REQUESTS || !validCode(code)) {
      throw new Error('MCP yanıtı doğrulanamadı.');
    }
    const db = openStore(dir);
    try {
      if (!db.link.acknowledge({ nonce, sequence, code })) return { error: 'receipt' };
    } finally { db.close(); }
    return { tool: requestTool, sequence, code };
  }, requestTool);
}

export async function readOnce(dir = dataDir, expectedId) {
  return withClient(dir, expectedId, async client => {
    const output = await callOnly(client, toolName, 5000);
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
