// Only metadata for the current grant. A spent operation key survives revocation
// as an unlinked digest until the ORIGINAL expiry, never as a cached response.
export function installJournal(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS link_state (
      slot INTEGER PRIMARY KEY CHECK(slot=1), generation INTEGER NOT NULL,
      reason TEXT, closedAt INTEGER
    ) STRICT;
    INSERT OR IGNORE INTO link_state(slot,generation) VALUES(1,0);
    CREATE TABLE IF NOT EXISTS link_attempts (
      digest TEXT PRIMARY KEY, expires INTEGER NOT NULL,
      owner TEXT, sequence INTEGER, tool TEXT, stage TEXT, failure TEXT,
      UNIQUE(owner,sequence)
    ) STRICT;
    CREATE INDEX IF NOT EXISTS link_attempt_expiry ON link_attempts(expires);

    -- Follow the same transaction, including cancellations and deadline cleanup.
    CREATE TRIGGER IF NOT EXISTS link_progress AFTER UPDATE OF stage ON browser_link BEGIN
      UPDATE link_attempts SET stage=NEW.stage, failure=NEW.failure
        WHERE owner=NEW.owner AND sequence=NEW.sequence;
    END;
    CREATE TRIGGER IF NOT EXISTS link_forget AFTER DELETE ON browser_link BEGIN
      UPDATE link_attempts SET owner=NULL, sequence=NULL, tool=NULL, stage=NULL, failure=NULL
        WHERE owner=OLD.owner;
    END;
  `);
}

export function createJournal(db, hash) {
  const digest = id => hash('kenet:4:operation:' + id);
  const insert = db.prepare(`INSERT INTO link_attempts(digest,expires,owner,sequence,tool)
    VALUES(?,?,?,?,?) ON CONFLICT(digest) DO NOTHING`);
  const find = db.prepare(`SELECT sequence,tool,stage,failure FROM link_attempts WHERE owner=? AND digest=?`);
  const latest = db.prepare(`SELECT sequence,tool,stage,failure FROM link_attempts WHERE owner=? ORDER BY sequence DESC LIMIT 1`);
  const counts = db.prepare(`SELECT count(*) FILTER (WHERE stage='matched') AS verified,
    count(*) FILTER (WHERE stage='failed') AS failed FROM link_attempts WHERE owner=?`);
  const expire = db.prepare('DELETE FROM link_attempts WHERE expires<=?');
  const close = db.prepare('UPDATE link_state SET reason=?, closedAt=?');
  const clear = db.prepare('UPDATE link_state SET reason=NULL, closedAt=NULL WHERE closedAt<=?');

  return {
    // Called inside begin's write lock. A duplicate cannot consume a sequence.
    reserve: (row, tool, id) => insert.run(digest(id), row.expires, row.owner, row.sequence + 1, tool).changes === 1,
    lookup: (owner, id) => (id === undefined ? latest.get(owner) : find.get(owner, digest(id))) ?? null,
    counts: owner => counts.get(owner),
    opened: () => db.exec('UPDATE link_state SET generation=generation+1,reason=NULL,closedAt=NULL'),
    closed: (reason, now) => close.run(reason, now),
    cleanup(now, ttl) {
      expire.run(now);
      clear.run(now - ttl);
    }
  };
}
