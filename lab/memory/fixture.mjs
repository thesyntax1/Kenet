import { randomBytes, randomInt } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { dirname, join, sep } from 'node:path';
import { DEFAULT_INHERITED_ENV_VARS } from '@modelcontextprotocol/client/stdio';
import { fingerprint } from './client.mjs';

const modules = join(import.meta.dirname, 'node_modules');
export const server = join(modules, '@modelcontextprotocol/server-memory/dist/index.js');

// The published server loads the entire JSONL file even for an exact lookup.
// Never put the other project in the same file.
export function seed(dir, name, tasks = randomInt(1, 100)) {
  if (!Number.isInteger(tasks) || tasks < 1 || tasks > 99) throw new Error('Geçersiz örnek.');
  const observations = [randomBytes(16).toString('hex'), String(tasks)];
  const row = { type: 'entity', name, entityType: 'demo-project', observations };
  writeFileSync(graph(dir, name), JSON.stringify(row) + '\n', { mode: 0o600, flag: 'wx' });
  return fingerprint(observations);
}

// Project names come from local policy, never from the MCP caller.
function graph(dir, name) {
  if (typeof name !== 'string' || !/^\p{L}{1,24}$/u.test(name)) throw new Error('Geçersiz proje.');
  return join(dir, `${name}.jsonl`);
}

export function graphProfile(dir, name) {
  const file = graph(dir, name);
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
