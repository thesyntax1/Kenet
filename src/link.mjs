import { randomBytes } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';

export const LINK_TTL = 15 * 60_000;
export const HEARTBEAT_TIMEOUT = 12_000;
export const REQUEST_TIMEOUT = 10_000;
export const MAX_REQUESTS = 20;
export const requestTool = 'kenet_test_kodu_iste';
export const validNonce = s => typeof s === 'string' && /^[0-9a-f]{32}$/.test(s);
export const errors = {
  closed: 'İzinli sekme yok. İzin kapalı, bağlantı kesilmiş veya süre dolmuş olabilir.',
  busy: 'Başka bir istek sürüyor.',
  limit: 'Bu iznin istek sınırına ulaşıldı.',
  timeout: 'Sekme isteği süresinde tamamlamadı.',
  mismatch: 'Kod doğrulanamadı.',
  cancelled: 'İstek iptal edildi.',
  receipt: 'Alındı kaydı doğrulanamadı.'
};

// A single browser permission shared by the web and stdio processes. A request
// carries only a random nonce, never an operation or user-configurable arguments.
export function createLink(db, atomic, clock, hash) {
  db.exec(`CREATE TABLE IF NOT EXISTS browser_link (
    slot INTEGER PRIMARY KEY CHECK (slot=1),
    owner TEXT NOT NULL, expires INTEGER NOT NULL, lastSeen INTEGER NOT NULL,
    sequence INTEGER NOT NULL DEFAULT 0, nonce TEXT, deadline INTEGER,
    stage TEXT NOT NULL CHECK (stage IN ('idle','requested','posted','checking','confirmed','matched','failed')),
    code TEXT, proof TEXT, failure TEXT
  ) STRICT;
  CREATE TABLE IF NOT EXISTS grants_used (owner TEXT PRIMARY KEY, expires INTEGER NOT NULL) STRICT;`);
  const current = db.prepare('SELECT * FROM browser_link');
  const expire = db.prepare('DELETE FROM browser_link WHERE expires<=? OR lastSeen<=?');
  const forget = db.prepare('DELETE FROM grants_used WHERE expires<=?');
  const timeout = db.prepare(`UPDATE browser_link SET stage='failed', failure='timeout',
    deadline=NULL, code=NULL, proof=NULL WHERE deadline<=?`);
  const fail = db.prepare(`UPDATE browser_link SET stage='failed',failure=?,
    deadline=NULL,code=NULL,proof=NULL WHERE nonce=? AND deadline IS NOT NULL`);
  const digest = (owner, nonce, code) => hash(`kenet:2:${owner}:${nonce}:${code}`);

  function cleanup() {
    const now = clock();
    expire.run(now, now - HEARTBEAT_TIMEOUT);
    forget.run(now);
    timeout.run(now);
  }
  function reset() {
    db.exec('DELETE FROM browser_link');
  }
  // Public replies never contain the owner, the digits, or their digest.
  function view() {
    const row = current.get();
    return { status: row.stage, leftMs: Math.max(0, row.expires - clock()),
      sequence: row.sequence, nonce: row.nonce, failure: row.failure };
  }

  // Browser side. Only allow creates a grant. A heartbeat cannot extend its TTL.
  function visit(action, owner, body) {
    return atomic(() => {
      const row = current.get();
      const now = clock();
      if (action === 'allow') {
        if (row) return row.owner === owner ? view() : { status: 'busy' };
        // Don't resurrect a revoked grant on a delayed retry of its allow POST.
        if (db.prepare('SELECT 1 FROM grants_used WHERE owner=?').get(owner)) return { status: 'closed' };
        if (db.prepare('SELECT count(*) AS n FROM grants_used').get().n >= 90) return { status: 'limited' };
        db.prepare('INSERT INTO grants_used VALUES (?,?)').run(owner, now + LINK_TTL);
        db.prepare(`INSERT INTO browser_link(slot,owner,expires,lastSeen,stage)
          VALUES (1,?,?,?,'idle')`).run(owner, now + LINK_TTL, now);
        return view();
      }
      if (!row || row.owner !== owner) return { status: 'closed' };
      if (action === 'revoke') {
        reset();
        return { status: 'closed' };
      }
      if (action === 'poll') {
        db.prepare('UPDATE browser_link SET lastSeen=?').run(now);
        return view();
      }
      if (row.nonce !== body.nonce) return { status: 'stale' };
      if (action === 'answer' && row.stage === 'requested') {
        db.prepare("UPDATE browser_link SET stage='posted', code=?, lastSeen=?").run(body.code, now);
        return view();
      }
      if (action === 'confirm' && row.stage === 'checking') {
        if (body.proof !== row.proof) fail.run('mismatch', row.nonce);
        else db.prepare("UPDATE browser_link SET stage='confirmed', lastSeen=?").run(now);
        return view();
      }
      return { status: 'stale' };
    });
  }

  // Stdio side only. There is no HTTP route to start, read or acknowledge.
  function begin() {
    return atomic(() => {
      const row = current.get();
      if (!row) return { error: 'closed' };
      if (row.deadline !== null) return { error: 'busy' };
      if (row.sequence >= MAX_REQUESTS) return { error: 'limit' };
      const nonce = randomBytes(16).toString('hex');
      db.prepare(`UPDATE browser_link SET stage='requested',sequence=sequence+1,
        code=NULL,proof=NULL,failure=NULL,nonce=?,deadline=?`).run(nonce, clock() + REQUEST_TIMEOUT);
      return { nonce, sequence: row.sequence + 1 };
    });
  }
  function advance(nonce) {
    return atomic(() => {
      const row = current.get();
      if (!row || row.nonce !== nonce) return { error: 'closed' };
      if (row.stage === 'failed') return { error: row.failure };
      if (row.stage === 'posted') {
        const proof = digest(row.owner, nonce, row.code);
        db.prepare("UPDATE browser_link SET stage='checking',code=NULL,proof=?").run(proof);
        return { code: row.code };
      }
      return { ready: row.stage === 'confirmed' };
    });
  }
  // The browser's confirmation is NOT proof that a client got the MCP output.
  // Only the client, after validating that output, can mark the exchange matched.
  function acknowledge({ nonce, sequence, code }) {
    return atomic(() => {
      const row = current.get();
      if (row?.stage !== 'confirmed' || row.nonce !== nonce || row.sequence !== sequence) return false;
      if (digest(row.owner, nonce, code) !== row.proof) {
        fail.run('mismatch', nonce);
        return false;
      }
      db.exec("UPDATE browser_link SET stage='matched',proof=NULL,deadline=NULL");
      return true;
    });
  }
  function abort(nonce) {
    fail.run('cancelled', nonce);
  }
  return { visit, begin, advance, acknowledge, abort, cleanup, reset };
}

// The one-time value lives only in this call between taking it and the
// browser's response. An interrupted call cannot recover it on a later run.
export async function requestCode(link, signal) {
  signal?.throwIfAborted();
  const { nonce, sequence, error } = link.begin();
  if (error) return { error };
  let code;
  try {
    for (;;) {
      signal?.throwIfAborted();
      const step = link.advance(nonce);
      if (step.error) return { error: step.error };
      if (step.code) code = step.code;
      if (step.ready) return { nonce, sequence, code };
      await delay(100, undefined, { signal });
    }
  } catch (e) {
    link.abort(nonce);
    throw e;
  }
}
