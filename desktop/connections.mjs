import { fork } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { z } from 'zod';
import { codeOf, CoreError, ensure, nonce, validId, validOwner } from '../core/contract.mjs';
import { examine } from '../core/executor.mjs';
import { limiter } from '../core/panel.mjs';
import { cities, tool, zone } from './clock/contract.mjs';
import { clockProfile } from './clock/profile.mjs';
import { discover } from './discovery.mjs';
import { inputLimits, localValues, prepareRead } from './local-tools.mjs';
import { openStorage } from './storage.mjs';

const max = 100, maxClocks = 5; // Only the bundled clocks start processes during the normal scan.
const source = z.string().regex(/^c-[a-f0-9]{16}$/);
const readSource = z.union([source, z.literal('example')]);
const title = z.string().trim().normalize().min(1).max(24).regex(/^[\p{Script=Latin}0-9][\p{Script=Latin}0-9 _.-]*$/u);
const key = name => name.toLocaleLowerCase('tr-TR').replaceAll('ı', 'i').normalize('NFD')
  .replace(/\p{M}/gu, '').replace(/ +/g, ' ');
const config = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('clock'), title, zone }),
  z.strictObject({ kind: z.literal('http'), title, port: z.number().int().min(1024).max(65535) })
]);
const id = z.string().refine(validId);
const base = { owner: z.string().refine(validOwner), revision: id };
export const edits = [
  z.strictObject({ ...base, action: z.literal('baglanti_sina'), config }),
  z.strictObject({ ...base, action: z.literal('baglanti_kaydet'), ticket: id }),
  z.strictObject({ ...base, action: z.literal('baglanti_ornek') }),
  z.strictObject({ ...base, action: z.literal('baglanti_hazirla'), source: readSource, listing: id,
    tool: z.string().regex(/^[a-zA-Z0-9_.-]{1,128}$/), values: localValues }),
  z.strictObject({ ...base, action: z.literal('baglanti_cagir'), source: readSource, ticket: id }),
  z.strictObject({ ...base, action: z.enum(['baglanti_sil', 'baglanti_listele']), source })
];

// The optional trial can start only this packaged module, without any
// arguments, account or app data path. Its lifetime belongs to the proof.
async function startExample(lifetime) {
  const { SystemRoot, WINDIR } = process.env;
  const child = fork(new URL('./example.mjs', import.meta.url), {
    execArgv: ['--no-global-search-paths'], stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
    cwd: import.meta.dirname, windowsHide: true, env: { SystemRoot, WINDIR }
  });
  const stop = () => lifetime.abort();
  lifetime.signal.addEventListener('abort', () => {
    if (child.pid && child.exitCode === null && child.signalCode === null) child.kill();
  }, { once: true });
  child.on('error', stop);
  child.once('exit', stop);
  const timeout = setTimeout(stop, 6000);
  try {
    const [{ port, key }] = await once(child, 'message', { signal: lifetime.signal });
    ensure(Number.isInteger(port) && port >= 1024 && port <= 65535 && validId(key), 'example_closed');
    return { port, key, lifetime };
  } catch { throw new CoreError('example_closed'); }
  finally { clearTimeout(timeout); }
}

export class Connections {
  #db;
  #items = [];
  #builtins;
  #pending;
  #checked;
  #expiry;
  #allow = limiter(10);
  #now;

  constructor(directory, builtins, now = () => performance.now()) {
    this.#now = now;
    this.#builtins = builtins.map(s => key(s.title));
    try {
      this.#db = openStorage(directory);
      // Treat even the app's own database as untrusted. Never partially load
      // a malformed catalog or replace it with a new, empty one on error.
      for (const row of this.#db.list(max + 1)) {
        const record = { id: source.parse(row.id), ...config.parse(row.config) };
        this.#check(record);
        this.#items.push(record);
      }
    } catch {
      this.#db?.close();
      this.#db = undefined;
      this.#items = [];
    }
  }

  clocks() { return this.#items.filter(item => item.kind === 'clock').map(clockProfile); }
  get busy() { return !!this.#pending; }
  view() { return { available: !!this.#db, max, maxClocks, cities, inputLimits, items: this.#items }; }

  #check(record) {
    ensure(this.#items.length < max, 'capacity');
    ensure(!this.#builtins.includes(key(record.title)) &&
      !this.#items.some(item => item.id === record.id || key(item.title) === key(record.title)), 'taken');
    ensure(!this.#items.some(item => item.kind === record.kind && (item.port ?? item.zone) === (record.port ?? record.zone)), 'exists');
    if (record.kind === 'clock') ensure(this.#items.filter(item => item.kind === 'clock').length < maxClocks, 'clock_limit');
  }

  #write(change) {
    try { change(); } catch { throw new CoreError('storage'); }
  }

  // Only one pending decision per window. The proof selects the next command
  // as well as the target, so a save, list or execute token is never substitutable.
  #offer(next, owner, revision, fields, ttl = 120_000) {
    const ticket = nonce();
    this.#checked = { next, owner, revision, ticket, expires: this.#now() + ttl, ...fields };
    // Do not retain a stale preview, even if the operator walks away.
    this.#expiry = setTimeout(() => this.#discard(), ttl).unref();
    return ticket;
  }

  #discard() {
    clearTimeout(this.#expiry);
    this.#checked?.sample?.lifetime.abort();
    this.#checked = undefined;
  }

  async dispatch(core, { owner, revision, action, config, ticket, source, listing, tool: name, values }) {
    const state = core.view(owner);
    ensure(this.#db, 'storage');
    ensure(state.revision === revision, 'changed');
    ensure(!state.busy && !this.busy, 'busy');
    ensure(state.mode === 'free', 'granted');
    const checked = this.#checked;
    clearTimeout(this.#expiry);
    this.#checked = undefined; // Burn it before any I/O, even on a failed or lost reply.
    const redeem = token => {
      ensure(checked && checked.next === action && checked.owner === owner && checked.revision === revision &&
        checked.ticket === token && this.#now() < checked.expires, 'stale');
      return checked;
    };
    const reviewing = action === 'baglanti_hazirla';
    if (reviewing || action === 'baglanti_cagir') {
      try {
        const proof = redeem(reviewing ? listing : ticket);
        const { record, snapshot, sample } = proof;
        ensure(record.id === source && record.kind === 'http', 'changed');
        if (sample) ensure(!sample.lifetime.signal.aborted, 'example_closed');
        else ensure(this.#items.includes(record), 'changed');
        if (!reviewing) return await this.#readOnce(core, proof);
        const intent = prepareRead(snapshot, name, values);
        const { inspection } = snapshot;
        const ttl = 60_000;
        // Only this command can turn a listing into a single specific intent.
        // No server description or schema is interpreted by the window.
        return { confirmation: {
          ticket: this.#offer('baglanti_cagir', owner, revision, { record, intent, sample }, ttl), ttl,
          source, title: record.title, port: record.port, server: inspection.name, version: inspection.version,
          name: intent.name, kind: intent.kind, args: intent.args
        } };
      } finally {
        if (!this.#checked?.sample) checked?.sample?.lifetime.abort();
      }
    }
    checked?.sample?.lifetime.abort();
    if (action === 'baglanti_kaydet') {
      const { record, add, health } = redeem(ticket);
      this.#check(record);
      core.updateCatalog(revision, { add, health, persist: () => {
        this.#write(() => this.#db.add(record));
        this.#items.push(record);
      } });
      return { saved: record.id };
    }
    const existing = this.#items.find(item => item.id === source);
    if (action === 'baglanti_sil') {
      ensure(existing, 'invalid');
      core.updateCatalog(revision, { remove: existing.id, persist: () => {
        this.#write(() => this.#db.remove(existing.id));
        this.#items = this.#items.filter(item => item !== existing);
      } });
      return {};
    }
    const testing = action === 'baglanti_sina', demo = action === 'baglanti_ornek';
    ensure(testing || demo || (action === 'baglanti_listele' && existing?.kind === 'http'), 'invalid');
    const record = demo ? { id: 'example', kind: 'http', title: 'Kenet örneği' } :
      testing ? { id: 'c-' + randomBytes(8).toString('hex'), ...config } : existing;
    if (testing) this.#check(record);
    ensure(this.#allow(), 'rate');
    this.#pending = new AbortController();
    const { signal } = this.#pending;
    try {
      const sample = demo ? await startExample(this.#pending) : undefined;
      if (sample) record.port = sample.port;
      let add, health, snapshot, inspection;
      if (record.kind === 'clock') {
        add = clockProfile(record);
        ({ health } = await examine(add, { signal }));
        inspection = { ...add.identity, names: [tool] };
      } else {
        snapshot = await discover(record.port, signal, { sample });
        inspection = snapshot.inspection;
      }
      ensure(!signal.aborted && core.scope().revision === revision, 'changed');
      if (testing) return { inspection, ticket: this.#offer('baglanti_kaydet', owner, revision, { record, add, health }) };
      if (sample) ensure(inspection.name === 'ornek-mcp' && inspection.compatible.length === 3, 'incompatible');
      if (!inspection.compatible.length) return { inspection };
      return { inspection, sample: sample ? record : undefined,
        listing: this.#offer('baglanti_hazirla', owner, revision, { record, snapshot, sample }) };
    } finally {
      if (demo && !this.#checked?.sample) this.#pending.abort();
      this.#pending = undefined;
    }
  }

  async #readOnce(core, { record, revision, expires, intent, sample }) {
    this.#pending = sample?.lifetime ?? new AbortController();
    const { signal } = this.#pending;
    let sent = false, received = false;
    const start = this.#now();
    const check = () => {
      const scope = core.scope();
      ensure(!signal.aborted, 'cancelled');
      ensure(this.#now() < expires, 'stale');
      ensure(scope.revision === revision && !scope.routes.length && (sample ? sample.port === record.port : this.#items.includes(record)), 'changed');
    };
    try {
      const result = await discover(record.port, signal, { sample, intent, authorize() {
        check();
        ensure(!sent, 'duplicate');
        sent = true;
      } });
      check(); // A cancel during delivery suppresses the result, not the remote side effect.
      ensure(sent, 'unverified');
      received = true;
      return { reading: { source: record.id, name: intent.name, kind: intent.kind, result,
        ms: Math.round(this.#now() - start), at: Date.now() } };
    } catch (error) {
      if (sent && !['bad_result', 'tool_error'].includes(codeOf(error))) throw new CoreError('uncertain');
      throw error;
    } finally {
      this.#pending = undefined;
      core.noteLocalRead(record.id, intent.name, sent, received);
    }
  }

  reset() {
    this.#discard();
    this.#pending?.abort();
  }
  close() {
    this.reset();
    this.#db?.close();
  }
}
