// One disposable, single-user experiment per running instance. No service credentials.
import { createHash } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { createLink } from './link.mjs';

export const TTL = 15 * 60 * 1000;
const RECEIPT_WINDOW = 30_000;
export const dataDir = fileURLToPath(new URL('../.kenet/', import.meta.url));
export const hash = text => createHash('sha256').update(text).digest('hex');
export const validCode = s => typeof s === 'string' && /^[0-9]{8}$/.test(s);
export const validTicket = s => typeof s === 'string' && /^[0-9a-f]{48}$/.test(s);
export const validId = s => typeof s === 'string' && /^[0-9a-f]{64}$/.test(s);

export function openStore(dir = dataDir, clock = Date.now) {
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(join(dir, 'trial.sqlite'));
  db.exec(`PRAGMA busy_timeout=2000; PRAGMA secure_delete=ON;
    CREATE TABLE IF NOT EXISTS samples(
      id TEXT PRIMARY KEY, code TEXT, expires INTEGER NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('pending','taken','seen','cancelled','lost')),
      via TEXT, proof TEXT, takenAt INTEGER
    ) STRICT;`);
  const link = createLink(db, atomic, clock, hash);
  const cleanup = () => {
    link.cleanup();
    db.prepare('DELETE FROM samples WHERE expires <= ?').run(clock());
    db.prepare("UPDATE samples SET status='lost' WHERE status='taken' AND takenAt <= ?").run(clock() - RECEIPT_WINDOW);
  };
  function atomic(operation) {
    db.exec('BEGIN IMMEDIATE');
    try {
      cleanup();
      const result = operation?.();
      db.exec('COMMIT');
      return result;
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
  }
  function status(id) {
    // Public responses never include code, id or ticket.
    const row = db.prepare('SELECT status, expires, via, proof, takenAt FROM samples WHERE id = ? AND expires > ?').get(id, clock());
    if (!row) return { status: 'gone' };
    if (row.status === 'taken' && row.takenAt <= clock() - RECEIPT_WINDOW) return { status: 'lost' };
    return { status: row.status, leftMs: Math.max(0, row.expires - clock()), via: row.via, proof: row.proof };
  }
  function submit(id, code) {
    if (!validId(id) || !validCode(code)) throw new TypeError('Biçim hatası');
    return atomic(() => {
      const found = db.prepare('SELECT status, code FROM samples WHERE id=?').get(id);
      if (found) {
        if (found.status === 'pending' && found.code === code) return status(id);
        return { status: 'replay' };
      }
      // Do not silently replace a live test with a different tab's sample.
      if (db.prepare("SELECT 1 FROM samples WHERE status IN ('pending','taken') LIMIT 1").get()) return { status: 'busy' };
      if (db.prepare('SELECT count(*) AS n FROM samples').get().n >= 90) return { status: 'limited' };
      db.prepare("INSERT INTO samples(id, code, expires, status) VALUES (?, ?, ?, 'pending')").run(id, code, clock() + TTL);
      return status(id);
    });
  }
  function cancel(id) {
    return atomic(() => {
      db.prepare("UPDATE samples SET code=NULL, status='cancelled' WHERE id=? AND status='pending'").run(id);
      return status(id);
    });
  }
  function take(expectedId) {
    return atomic(() => {
      const row = db.prepare("SELECT id, code FROM samples WHERE status='pending'").get();
      if (!row || (expectedId !== undefined && expectedId !== row.id)) return null;
      db.prepare("UPDATE samples SET code=NULL, status='taken', takenAt=? WHERE id=?").run(clock(), row.id);
      return { id: row.id, code: row.code };
    });
  }
  function acknowledge(id, code, via) {
    if (!validId(id) || !validCode(code) || !['terminal','local'].includes(via)) return false;
    // Only the client that has received the tool output writes the proof.
    const proof = hash('kenet:0:' + id + ':' + code);
    return db.prepare("UPDATE samples SET status='seen', via=?, proof=? WHERE id=? AND status='taken' AND expires>? AND takenAt>?")
      .run(via, proof, id, clock(), clock() - RECEIPT_WINDOW).changes === 1;
  }
  return { link, submit, status, take, cancel, acknowledge, cleanup: () => atomic(), close: () => db.close() };
}
