import { lstatSync, mkdirSync, realpathSync } from 'node:fs';
import { join, resolve } from 'node:path';

export const directory = resolve(process.env.KENET_CORE_DIR ?? join(import.meta.dirname, '../.kenet/core'));

// Private Unix socket only. The preview's HTTP port is never an MCP endpoint.
// Do not remove a path on startup: it may belong to a running instance.
export function socketPath(dir = directory, create = false) {
  if (process.platform === 'win32') throw new Error('Bu deneyde Unix soketi gerekir.');
  const path = resolve(dir);
  const file = join(path, 'mcp.sock');
  if (Buffer.byteLength(file) > 100) throw new Error('Soket yolu çok uzun.');
  if (create) mkdirSync(path, { recursive: true, mode: 0o700 });
  const stat = lstatSync(path);
  if (!stat.isDirectory() || realpathSync(path) !== path || stat.uid !== process.getuid() || (stat.mode & 0o077)) {
    throw new Error('Özel klasör gerekli.');
  }
  return file;
}
