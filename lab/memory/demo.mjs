import { randomBytes, randomInt } from 'node:crypto';
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, sep } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { Client } from '@modelcontextprotocol/client';
import { DEFAULT_INHERITED_ENV_VARS, StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { fingerprint, project, readProject, timeout, tool } from './client.mjs';

if (Number.parseInt(process.versions.node, 10) < 24 || import.meta.main === undefined) {
  throw new Error('Ayrı Memory deneyi için Node.js 24.2 veya daha yenisi gerekir.');
}

const modules = join(import.meta.dirname, 'node_modules');
const server = join(modules, '@modelcontextprotocol/server-memory/dist/index.js');

// The published server loads the entire JSONL file even for an exact lookup.
// Never put the other project in the same file.
function seed(dir, name) {
  const observations = [randomBytes(16).toString('hex'), String(randomInt(1, 100))];
  const row = { type: 'entity', name, entityType: 'demo-project', observations };
  writeFileSync(join(dir, `${name}.jsonl`), JSON.stringify(row) + '\n', { mode: 0o600, flag: 'wx' });
  return fingerprint(observations);
}

export function serverProfile(dir) {
  const file = join(dir, `${project}.jsonl`);
  if (modules.includes('*') || file.includes('*') || file.split(sep).includes('node_modules')) {
    throw new Error('Geçersiz deney klasörü.');
  }
  // The SDK merges its standard environment into env. Override those defaults
  // as well; never pass the parent environment or an existing memory file.
  const blank = Object.fromEntries(DEFAULT_INHERITED_ENV_VARS.map(key => [key, '']));
  return {
    command: process.execPath,
    args: ['--permission', `--allow-fs-read=${modules}`, `--allow-fs-read=${file}`, server, '--transport=stdio'],
    cwd: dir,
    env: { ...blank, HOME: dir, PATH: dirname(process.execPath), MEMORY_FILE_PATH: file },
    stderr: 'ignore',
    maxBufferSize: 128 * 1024
  };
}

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
