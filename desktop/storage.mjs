import { lstatSync, mkdirSync } from 'node:fs';
import { isAbsolute, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { ensure } from '../core/contract.mjs';

// The directory comes from Tauri, never the renderer. An exclusive connection
// prevents a second app window/process from managing a stale copy of the list.
export function openStorage(directory) {
  ensure(directory && isAbsolute(directory), 'storage');
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const file = join(directory, 'connections.sqlite');
  ensure(lstatSync(directory).isDirectory(), 'storage');
  const entry = lstatSync(file, { throwIfNoEntry: false });
  ensure(!entry || (entry.isFile() && entry.nlink === 1), 'storage');
  const db = new DatabaseSync(file);
  try {
    db.exec('PRAGMA trusted_schema=OFF; PRAGMA locking_mode=EXCLUSIVE; BEGIN EXCLUSIVE;');
    const { user_version: version } = db.prepare('PRAGMA user_version').get();
    ensure(version === 0 || version === 1, 'storage');
    if (version === 0) db.exec(`
      CREATE TABLE connections (id TEXT PRIMARY KEY, settings TEXT NOT NULL CHECK(length(settings) <= 256)) STRICT;
      PRAGMA user_version=1;
    `);
    db.exec('COMMIT');
    const insert = db.prepare('INSERT INTO connections (id, settings) VALUES (?, ?)');
    const remove = db.prepare('DELETE FROM connections WHERE id = ?');
    return {
      list(limit) {
        return db.prepare('SELECT id, settings FROM connections ORDER BY rowid LIMIT ?').all(limit)
          .map(({ id, settings }) => ({ id, config: JSON.parse(settings) }));
      },
      add({ id, ...config }) { ensure(insert.run(id, JSON.stringify(config)).changes === 1, 'storage'); },
      remove(id) { ensure(remove.run(id).changes === 1, 'storage'); },
      close() { db.close(); }
    };
  } catch (error) {
    db.close();
    throw error;
  }
}
