import { randomBytes } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { createJournal, installJournal } from './journal.mjs';
import { proofText, sampleById, samples, validSelection } from '../site/samples.js';

export const LINK_TTL = 15 * 60_000;
export const HEARTBEAT_TIMEOUT = 12_000;
export const REQUEST_TIMEOUT = 10_000;
export const MAX_REQUESTS = 20;
export const requestTool = sampleById('code').name;
export const validNonce = s => typeof s === 'string' && /^[0-9a-f]{32}$/.test(s);
export const errors = {
  closed: 'İzinli sekme yok. İzin kapalı, bağlantı kesilmiş veya süre dolmuş olabilir.',
  busy: 'Başka bir istek sürüyor.',
  active: 'Dinleyici yalnızca kapalı izinle başlar. Önce mevcut izni kaldır.',
  wait_timeout: 'Yeni izin gelmedi. Dinleyici kapandı.',
  invalid_id: 'İşlem kimliği 32 karakter olmalı. Yalnızca 0–9 ve a–f kullan.',
  duplicate: 'Bu işlem kimliği kullanılmış. Araç tekrar çalıştırılmadı.',
  uncertain: 'MCP sonucu alınamadı. İstek tekrarlanmadı. Durumu npm run status ile kontrol et.',
  limit: 'Bu iznin istek sınırına ulaşıldı.',
  forbidden: 'Bu araç için izin yok. Başka bir araç çalıştırılmadı.',
  changed: 'İzin değişti. Güncel araç listesini tekrar al.',
  unknown: 'Bilinmeyen seçim. npm run tools ile izinli araçları listele.',
  ambiguous: 'Birden fazla araç eşleşiyor. Tek bir araç adı belirt.',
  timeout: 'Sekme isteği süresinde tamamlamadı.',
  mismatch: 'Sonuç doğrulanamadı.',
  cancelled: 'İstek iptal edildi.',
  receipt: 'Alındı kaydı doğrulanamadı.'
};

// Never carry a pre-journal grant into the new protocol.
function ensureSchema(db) {
  db.exec('BEGIN IMMEDIATE');
  try {
    db.exec(`CREATE TABLE IF NOT EXISTS browser_link (
      slot INTEGER PRIMARY KEY CHECK (slot=1),
      owner TEXT NOT NULL, expires INTEGER NOT NULL, lastSeen INTEGER NOT NULL,
      sequence INTEGER NOT NULL DEFAULT 0, nonce TEXT, deadline INTEGER,
      stage TEXT NOT NULL CHECK (stage IN ('idle','requested','posted','checking','confirmed','matched','failed')),
      code TEXT, proof TEXT, failure TEXT,
      tools TEXT NOT NULL, tool TEXT, listed INTEGER NOT NULL DEFAULT 0, matchedSequence INTEGER NOT NULL DEFAULT 0
    ) STRICT;
    CREATE TABLE IF NOT EXISTS grants_used (owner TEXT PRIMARY KEY, expires INTEGER NOT NULL) STRICT;`);
    const columns = new Set(db.prepare('PRAGMA table_info(browser_link)').all().map(c => c.name));
    if (!db.prepare("SELECT 1 FROM sqlite_schema WHERE type='table' AND name='link_state'").get()) {
      db.exec('DELETE FROM browser_link');
    }
    for (const field of ["tools TEXT NOT NULL DEFAULT '[]'", 'tool TEXT',
      'listed INTEGER NOT NULL DEFAULT 0', 'matchedSequence INTEGER NOT NULL DEFAULT 0']) {
      if (!columns.has(field.split(' ')[0])) db.exec('ALTER TABLE browser_link ADD COLUMN ' + field);
    }
    installJournal(db);
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

// One browser permission shared by the web and stdio processes. Only a fixed
// sample ID and a nonce can reach the tab; never a command or free-form input.
export function createLink(db, atomic, clock, hash) {
  ensureSchema(db);
  const journal = createJournal(db, hash);
  const current = db.prepare('SELECT * FROM browser_link');
  const liveScope = db.prepare(`SELECT s.generation,s.reason,b.owner,b.expires,b.lastSeen,b.sequence,b.tools,b.listed
    FROM link_state s LEFT JOIN browser_link b ON b.slot=s.slot AND b.expires>? AND b.lastSeen>?`);
  const expire = db.prepare('DELETE FROM browser_link WHERE expires<=? OR lastSeen<=? RETURNING expires,lastSeen');
  const forget = db.prepare('DELETE FROM grants_used WHERE expires<=?');
  const timeout = db.prepare(`UPDATE browser_link SET stage='failed', failure='timeout',
    deadline=NULL, code=NULL, proof=NULL WHERE deadline<=?`);
  const fail = db.prepare(`UPDATE browser_link SET stage='failed',failure=?,
    deadline=NULL,code=NULL,proof=NULL WHERE nonce=? AND deadline IS NOT NULL`);
  const revisionOf = row => hash(`kenet:scope:${row.owner}:${row.expires}:${row.tools}`).slice(0, 32);

  function cleanup() {
    const now = clock();
    const expired = expire.get(now, now - HEARTBEAT_TIMEOUT);
    if (expired) {
      const reason = expired.expires <= expired.lastSeen + HEARTBEAT_TIMEOUT ? 'expired' : 'heartbeat';
      journal.closed(reason, Math.min(expired.expires, expired.lastSeen + HEARTBEAT_TIMEOUT));
    }
    forget.run(now);
    timeout.run(now);
    journal.cleanup(now, LINK_TTL);
  }
  function clear(reason) {
    if (db.prepare('DELETE FROM browser_link').run().changes) journal.closed(reason, clock());
  }
  // Starting or stopping a web server also invalidates listeners armed while
  // the previous instance was idle. Never cross over to a later grant.
  function reset(reason = 'restart') {
    atomic(() => {
      clear(reason);
      db.exec('UPDATE link_state SET generation=generation+1');
    });
  }
  // Discovery is a single read. It neither renews a grant nor consumes an attempt.
  function scopeOf(row) {
    if (!row.owner) return { status: 'closed', tools: [] };
    if (row.sequence >= MAX_REQUESTS) return { status: 'limit', tools: [] };
    const tools = JSON.parse(row.tools);
    if (!validSelection(tools)) return { status: 'closed', tools: [] };
    return { status: 'ready', tools, revision: revisionOf(row) };
  }
  function discovery() {
    const now = clock();
    const row = liveScope.get(now, now - HEARTBEAT_TIMEOUT);
    return { ...scopeOf(row), generation: row.generation };
  }
  function catalog() {
    const now = clock();
    return scopeOf(liveScope.get(now, now - HEARTBEAT_TIMEOUT));
  }
  // Local diagnostics only. No listing receipt, heartbeat, keys or payloads.
  function health(operation) {
    if (operation !== undefined && !validNonce(operation)) return { error: 'invalid_id' };
    return atomic(() => {
      const now = clock();
      const row = liveScope.get(now, now - HEARTBEAT_TIMEOUT);
      const { status } = scopeOf(row);
      if (status === 'closed') return { status, reason: row.reason };
      return { status, heartbeatMs: Math.max(0, now - row.lastSeen), leftMs: row.expires - now,
        listed: Boolean(row.listed), used: row.sequence, limit: MAX_REQUESTS,
        ...journal.counts(row.owner), attempt: journal.lookup(row.owner, operation) };
    });
  }
  // Separate from the result receipt: acknowledge a verified tools/list only.
  function confirmList(revision, names) {
    return atomic(() => {
      const scope = catalog();
      if (scope.status !== 'ready' || scope.revision !== revision || names.length !== scope.tools.length ||
          !scope.tools.every(id => names.includes(sampleById(id).name))) return false;
      db.exec('UPDATE browser_link SET listed=1 WHERE listed=0');
      return true;
    });
  }
  // Public replies never contain the owner, the sample, or their digests.
  function view() {
    const row = current.get();
    const now = clock();
    return { status: row.stage, leftMs: Math.max(0, row.expires - now),
      requestMs: row.deadline === null ? null : Math.max(0, row.deadline - now),
      verified: journal.counts(row.owner).verified,
      tools: JSON.parse(row.tools), tool: row.tool, listed: Boolean(row.listed),
      sequence: row.sequence, matchedSequence: row.matchedSequence, nonce: row.nonce, failure: row.failure };
  }

  // Browser side. Only allow creates a grant. Neither a heartbeat nor a repeat
  // allow may extend its TTL or increase the selected set.
  function visit(action, owner, body = {}) {
    return atomic(() => {
      const row = current.get();
      const now = clock();
      if (action === 'allow') {
        const ids = body.tools === undefined ? ['code'] : body.tools;
        if (!validSelection(ids)) return { status: 'invalid' };
        const tools = JSON.stringify(samples.map(s => s.id).filter(id => ids.includes(id)));
        if (row && row.owner !== owner) return { status: 'busy' };
        if (row) return row.tools === tools ? view() : { status: 'stale' };
        if (db.prepare('SELECT 1 FROM grants_used WHERE owner=?').get(owner)) return { status: 'closed' };
        if (db.prepare('SELECT count(*) AS n FROM grants_used').get().n >= 90) return { status: 'limited' };
        journal.opened();
        db.prepare('INSERT INTO grants_used VALUES (?,?)').run(owner, now + LINK_TTL);
        db.prepare(`INSERT INTO browser_link(slot,owner,expires,lastSeen,stage,tools)
          VALUES (1,?,?,?,'idle',?)`).run(owner, now + LINK_TTL, now, tools);
        return view();
      }
      if (!row || row.owner !== owner) return { status: 'closed' };
      if (action === 'revoke') {
        clear('revoked');
        return { status: 'closed' };
      }
      if (action === 'poll') {
        db.prepare('UPDATE browser_link SET lastSeen=?').run(now);
        return view();
      }
      if (row.nonce !== body.nonce) return { status: 'stale' };
      if (action === 'answer' && row.stage === 'requested') {
        const value = body[row.tool];
        if (!sampleById(row.tool)?.valid(value)) return { status: 'invalid' };
        // The v0.2 code column holds the canonical text form until taken once.
        db.prepare("UPDATE browser_link SET stage='posted', code=?, lastSeen=?").run(String(value), now);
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

  // Stdio side only. Re-check the exact grant and tool under the write lock:
  // visibility in an earlier tools/list is never enough to authorize a call.
  function begin(id = 'code', revision, operation = randomBytes(16).toString('hex')) {
    if (!validNonce(operation)) return { error: 'invalid_id' };
    return atomic(() => {
      const scope = catalog();
      if (scope.status !== 'ready') return { error: scope.status };
      if (revision !== undefined && revision !== scope.revision) return { error: 'changed' };
      if (!scope.tools.includes(id)) return { error: 'forbidden' };
      const row = current.get();
      if (row.deadline !== null) return { error: 'busy' };
      if (!journal.reserve(row, id, operation)) return { error: 'duplicate' };
      const nonce = randomBytes(16).toString('hex');
      db.prepare(`UPDATE browser_link SET stage='requested',sequence=sequence+1,tool=?,
        code=NULL,proof=NULL,failure=NULL,nonce=?,deadline=?`).run(id, nonce, Math.min(clock() + REQUEST_TIMEOUT, row.expires));
      return { nonce, sequence: row.sequence + 1 };
    });
  }
  function advance(nonce) {
    return atomic(() => {
      const row = current.get();
      if (!row || row.nonce !== nonce) return { error: 'closed' };
      if (row.stage === 'failed') return { error: row.failure };
      if (row.stage === 'posted') {
        const value = row.tool === 'dice' ? Number(row.code) : row.code;
        const proof = hash(proofText(row.tool, row.owner, nonce, value));
        db.prepare("UPDATE browser_link SET stage='checking',code=NULL,proof=?").run(proof);
        return { [row.tool]: value };
      }
      return { ready: row.stage === 'confirmed' };
    });
  }
  function acknowledge(result, id = 'code', operation) {
    return atomic(() => {
      const { nonce, sequence } = result;
      const row = current.get();
      if (row?.stage !== 'confirmed' || row.nonce !== nonce || row.sequence !== sequence || row.tool !== id) return false;
      if (operation !== undefined && (!validNonce(operation) || journal.lookup(row.owner, operation)?.sequence !== sequence)) return false;
      if (!sampleById(id).valid(result[id]) || hash(proofText(id, row.owner, nonce, result[id])) !== row.proof) {
        fail.run('mismatch', nonce);
        return false;
      }
      db.exec("UPDATE browser_link SET stage='matched',matchedSequence=sequence,proof=NULL,deadline=NULL");
      return true;
    });
  }
  function abort(nonce) {
    atomic(() => fail.run('cancelled', nonce));
  }
  return { visit, begin, advance, acknowledge, abort, cleanup, reset, catalog, discovery, confirmList, health };
}

// The one-time value lives only in this call between taking it and the
// browser's response. An interrupted call cannot recover it on a later run.
export async function requestSample(link, signal, id, revision, operation) {
  signal?.throwIfAborted();
  const { nonce, sequence, error } = link.begin(id, revision, operation);
  if (error) return { error };
  let value;
  try {
    for (;;) {
      signal?.throwIfAborted();
      const step = link.advance(nonce);
      if (step.error) return { error: step.error };
      if (Object.hasOwn(step, id)) value = step[id];
      if (step.ready) return { nonce, sequence, [id]: value };
      await delay(100, undefined, { signal });
    }
  } catch (e) {
    link.abort(nonce);
    throw e;
  }
}

export const requestCode = (link, signal) => requestSample(link, signal, 'code');
