import { hash } from 'node:crypto';
import { catalog, codeOf, CoreError, ensure, nonce, resolve, validId, validOwner } from './contract.mjs';
import { examine } from './executor.mjs';
import { profiles } from './profiles.mjs';

export const limits = { minutes: 15, calls: 20, idleMs: 60_000, history: 24, parallel: 2 };

// One volatile operator session per instance. Only the dashboard can grant;
// the local MCP interface is a consumer of this exact, revisioned scope.
export class Core {
  #sources;
  #inspect;
  #now;
  #health = new Map();
  #scannedAt = null;
  #revision = nonce();
  #grant = null;
  #pending = null;
  #events = [];
  #seen = new Map();
  #listeners = new Set();
  #closed = false;

  constructor({ sources = profiles(), inspect = examine, now = Date.now } = {}) {
    this.#sources = sources;
    this.#inspect = inspect;
    this.#now = now;
    this.routes = catalog(sources);
  }

  #record(type, fields = {}) {
    this.#events.unshift({ type, at: this.#now(), ...fields });
    this.#events.splice(limits.history);
  }

  onChange(listener) {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  #changed() {
    this.#revision = nonce();
    if (this.#pending?.entry) this.#pending.abort.abort();
    for (const notify of this.#listeners) notify();
  }

  #stop(reason) {
    if (!this.#grant) return;
    this.#grant = null;
    this.#record(reason);
    this.#changed();
  }

  tick() {
    const now = this.#now();
    for (const [digest, until] of this.#seen) {
      if (until <= now) this.#seen.delete(digest);
    }
    const grant = this.#grant;
    if (!grant) return;
    if (now >= grant.expires) this.#stop('expired');
    else if (now - grant.last >= limits.idleMs || now < grant.last) this.#stop('idle');
  }

  heartbeat(owner) {
    this.tick();
    if (this.#grant?.owner === owner && validOwner(owner)) this.#grant.last = this.#now();
  }

  scope() {
    this.tick();
    return { revision: this.#revision, routes: [...(this.#grant?.allowed ?? [])] };
  }

  view(owner) {
    this.tick();
    const grant = this.#grant;
    const mine = grant !== null && grant.owner === owner;
    return {
      revision: this.#revision, limits, scannedAt: this.#scannedAt,
      busy: this.#pending ? this.#pending.entry?.route ?? 'scan' : null,
      mode: !grant ? 'free' : mine ? 'mine' : 'other',
      remainingMs: mine ? Math.max(0, grant.expires - this.#now()) : 0,
      used: mine ? grant.used : 0,
      sources: this.#sources.map(({ id, title, subtitle, icon, identity, scope }) => ({
        id, title, subtitle, icon: icon ?? id, identity, scope, health: this.#health.get(id) ?? { status: 'unchecked' }
      })),
      tools: [...this.routes.values()].map(({ route, source, tool }) => ({
        route, source: source.id, id: tool.id, name: tool.name, title: tool.title,
        description: tool.description, fields: tool.fields, enabled: mine && grant.allowed.has(route)
      })),
      events: grant && !mine ? [] : this.#events.slice()
    };
  }

  #healthFailure(source, status) {
    this.#health.set(source.id, { status, at: this.#now() });
    const grant = this.#grant;
    if (!grant) return;
    let removed = 0;
    for (const route of grant.allowed) {
      if (this.routes.get(route).source === source) {
        grant.allowed.delete(route);
        removed++;
      }
    }
    if (!removed) return;
    if (!grant.allowed.size) this.#grant = null;
    this.#record('isolated', { source: source.id });
    this.#changed();
  }

  // At most two concurrent child processes, even for a large registry.
  async scan(owner) {
    this.tick();
    ensure(!this.#closed, 'closed');
    ensure(!this.#grant || this.#grant.owner === owner, 'locked');
    ensure(!this.#pending, 'busy');
    const abort = new AbortController();
    this.#pending = { abort };
    const queue = this.#sources.values();
    const results = new Map();
    const worker = async () => {
      for (const source of queue) {
        if (abort.signal.aborted) return;
        try { results.set(source, (await this.#inspect(source, { signal: abort.signal })).health); }
        catch (error) { results.set(source, { status: codeOf(error) }); }
      }
    };
    try {
      await Promise.all(Array.from({ length: limits.parallel }, worker));
      ensure(!abort.signal.aborted, 'closed');
      let ready = 0;
      for (const [source, health] of results) {
        if (health.status === 'ready') {
          this.#health.set(source.id, health);
          ready++;
        } else this.#healthFailure(source, health.status);
      }
      this.#scannedAt = this.#now();
      this.#record('scan', { ready, total: this.#sources.length });
    } finally { this.#pending = null; }
  }

  // Local operator only. Rebuild from reviewed profiles, never from a server's
  // tools/list. Commit storage synchronously before publishing a new revision.
  // A local HTTP entry changes no Core routes, but still consumes the revision.
  updateCatalog(revision, { add, health, remove, persist }) {
    this.tick();
    ensure(!this.#closed, 'closed');
    ensure(this.#revision === revision, 'changed');
    ensure(!this.#pending, 'busy');
    ensure(!this.#grant, 'granted');
    const next = this.#sources.filter(source => source.id !== remove);
    if (add) {
      ensure(health?.status === 'ready', 'unavailable');
      next.push(add);
    }
    const routes = catalog(next);
    persist();
    this.#sources = next;
    this.routes = routes;
    if (remove) this.#health.delete(remove);
    if (add) this.#health.set(add.id, health);
    this.#record(remove ? 'removed' : 'added');
    this.#changed();
  }

  // Desktop-only audit entry. A single-use HTTP read never joins the Core
  // grant or gateway. No addresses, arguments, proofs or results in history.
  noteLocalRead(source, method, sent, received) {
    this.#record(received ? 'local_result' : sent ? 'local_unknown' : 'local_skipped', { source, method });
  }

  setAccess(owner, revision, route, enable) {
    this.tick();
    ensure(!this.#closed && validOwner(owner) && typeof enable === 'boolean', 'forbidden');
    ensure(!this.#grant || this.#grant.owner === owner, 'locked');
    ensure(revision === this.#revision, 'changed');
    const { source } = resolve(this.routes, route);
    if (enable) {
      ensure(!this.#pending, 'busy');
      ensure(this.#health.get(source.id)?.status === 'ready', 'unavailable');
      if (!this.#grant) {
        const now = this.#now();
        this.#grant = { owner, allowed: new Set(), used: 0, last: now, expires: now + limits.minutes * 60_000 };
      }
      if (this.#grant.allowed.has(route)) return;
      this.#grant.allowed.add(route);
    } else {
      if (!this.#grant?.allowed.delete(route)) return;
      if (!this.#grant.allowed.size) this.#grant = null;
    }
    this.#record(enable ? 'grant' : 'revoke', { route });
    this.#changed();
  }

  release(owner) {
    this.tick();
    ensure(validOwner(owner) && (!this.#grant || this.#grant.owner === owner), 'locked');
    this.#stop('released'); // Never queue revocation behind another operation.
  }

  fromPanel(owner, request) {
    ensure(validOwner(owner), 'forbidden');
    return this.#execute('panel', owner, request);
  }

  fromMcp(request) {
    return this.#execute('mcp', null, request);
  }

  async #execute(via, owner, request) {
    ensure(request && Object.keys(request).every(key => ['route', 'revision', 'operation', 'signal'].includes(key)), 'invalid');
    const { route, revision, operation, signal } = request;
    this.tick();
    const entry = resolve(this.routes, route);
    const grant = this.#grant;
    ensure(!this.#closed && grant && grant.allowed.has(route), 'forbidden');
    ensure(via === 'mcp' || owner === grant.owner, 'locked');
    ensure(validId(operation) && !signal?.aborted, 'invalid');
    const digest = hash('sha256', operation);
    ensure(!this.#seen.has(digest), 'duplicate');
    ensure(!this.#pending, 'busy');
    const abort = new AbortController();
    const active = signal ? AbortSignal.any([signal, abort.signal]) : abort.signal;
    const check = () => {
      this.tick();
      ensure(this.#revision === revision && this.#grant === grant && grant.allowed.has(route), 'changed');
      ensure(!active.aborted, 'cancelled');
      ensure(this.#health.get(entry.source.id)?.status === 'ready', 'unavailable');
    };
    check();
    ensure(grant.used < limits.calls, 'limit');
    // Keep only a digest until the original deadline. Closing a grant does
    // not turn an old operation into a new one on a different connection.
    ensure(this.#seen.size < 4096, 'rate');
    this.#seen.set(digest, grant.expires);
    grant.used++;
    this.#pending = { entry, abort };
    const start = performance.now();
    let dispatched = false;
    try {
      const { health, result } = await this.#inspect(entry.source, {
        entry, signal: active, authorize() {
          check();
          ensure(!dispatched, 'duplicate');
          dispatched = true;
        }
      });
      // Revocation after dispatch cannot undo a read. Do not publish its result.
      check();
      ensure(dispatched && health.status === 'ready', 'unverified');
      const ms = Math.round(performance.now() - start);
      const report = entry.output.parse({ ...result, route, ms, at: this.#now() });
      this.#health.set(entry.source.id, health);
      this.#record(report.review ? 'review' : 'verified', { route, via, ms });
      return report;
    } catch (error) {
      const reason = this.#revision !== revision ? 'changed' : active.aborted ? 'cancelled' : codeOf(error);
      if (!['changed', 'cancelled'].includes(reason)) this.#healthFailure(entry.source, reason);
      this.#record('stopped', { route, via, reason });
      throw new CoreError(reason);
    } finally {
      this.#pending = null;
      if (this.#grant === grant && grant.used >= limits.calls) this.#stop('limit');
    }
  }

  close() {
    this.#closed = true;
    this.#stop('closed');
    this.#pending?.abort.abort();
    this.#listeners.clear();
    this.#seen.clear();
  }
}
