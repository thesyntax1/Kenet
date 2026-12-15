import { mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { graphProfile, seed } from './fixture.mjs';
import { project, readProject, timeout, tool } from './client.mjs';

if (Number.parseInt(process.versions.node, 10) < 24 || import.meta.main === undefined) {
  throw new Error('Ayrı Memory deneyi için Node.js 24.2 veya daha yenisi gerekir.');
}

export const serverProfile = dir => graphProfile(dir, project);

export async function runDemo(args, cancel) {
  if (!isDeepStrictEqual(args, [tool, project])) return { error: 'forbidden' };
  const deadline = AbortSignal.timeout(10_000);
  const signal = cancel ? AbortSignal.any([cancel, deadline]) : deadline;
  signal.throwIfAborted();
  const dir = mkdtempSync(join(realpathSync(tmpdir()), 'kenet-memory-'));
  try {
    const transport = new StdioClientTransport(serverProfile(dir));
    seed(dir, 'Güney');
    const expectedHash = seed(dir, project);
    const client = new Client({ name: 'kenet-memory-lab', version: '0.5.0-lab.1' });
    try {
      await client.connect(transport, { timeout, signal });
      return await readProject(client, expectedHash, signal);
    } finally {
      await client.close();
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

if (import.meta.main) {
  process.umask(0o077);
  const controller = new AbortController();
  for (const event of ['SIGINT', 'SIGTERM']) process.once(event, () => controller.abort());
  try {
    const result = await runDemo(process.argv.slice(2), controller.signal);
    console.log(JSON.stringify(result));
    if (result.error) process.exitCode = 2;
  } catch {
    console.error('Memory deneyi doğrulanamadı. Çağrı tekrarlanmadı.');
    process.exitCode = 1;
  }
}
