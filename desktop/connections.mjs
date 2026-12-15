import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { CoreError, ensure, nonce, validId, validOwner } from '../core/contract.mjs';
import { examine } from '../core/executor.mjs';
import { limiter } from '../core/panel.mjs';
import { cities, tool, zone } from './clock/contract.mjs';
import { clockProfile } from './clock/profile.mjs';
import { discover } from './discovery.mjs';
import { openStorage } from './storage.mjs';

const max = 100, maxClocks = 5; // Only the bundled clocks start processes during the normal scan.
const source = z.string().regex(/^c-[a-f0-9]{16}$/);
const title = z.string().trim().normalize().min(1).max(24).regex(/^[\p{Script=Latin}0-9][\p{Script=Latin}0-9 _.-]*$/u);
const key = name => name.toLocaleLowerCase('tr-TR').replaceAll('ı', 'i').normalize('NFD')
  .replace(/\p{M}/gu, '').replace(/ +/g, ' ');
const config = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('clock'), title, zone }),
  z.strictObject({ kind: z.literal('http'), title, port: z.number().int().min(1024).max(65535) })
]);
const base = { owner: z.string().refine(validOwner), revision: z.string().refine(validId) };
export const edits = [
  z.strictObject({ ...base, action: z.literal('baglanti_sina'), config }),
  z.strictObject({ ...base, action: z.literal('baglanti_kaydet'), ticket: z.string().refine(validId) }),
  z.strictObject({ ...base, action: z.enum(['baglanti_sil', 'baglanti_listele']), source })
];

export class Connections {
  #db;
  #items = [];
  #builtins;
  #pending;
  #checked;
  #allow = limiter(10);

  constructor(directory, builtins) {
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
  view() { return { available: !!this.#db, max, maxClocks, cities, items: this.#items }; }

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

  async dispatch(core, { owner, revision, action, config, ticket, source }) {
    const state = core.view(owner);
    ensure(this.#db, 'storage');
    ensure(state.revision === revision, 'changed');
    ensure(!state.busy && !this.busy, 'busy');
    ensure(state.mode === 'free', 'granted');
    const checked = this.#checked;
    this.#checked = undefined;
    if (action === 'baglanti_kaydet') {
      ensure(checked && checked.owner === owner && checked.revision === revision &&
        checked.ticket === ticket && performance.now() < checked.expires, 'stale');
      const { record, add, health } = checked;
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
    const testing = action === 'baglanti_sina';
    ensure(testing || (action === 'baglanti_listele' && existing?.kind === 'http'), 'invalid');
    const record = testing ? { id: 'c-' + randomBytes(8).toString('hex'), ...config } : existing;
    if (testing) this.#check(record);
    ensure(this.#allow(), 'rate');
    this.#pending = new AbortController();
    const { signal } = this.#pending;
    try {
      let add, health, inspection;
      if (record.kind === 'clock') {
        add = clockProfile(record);
        ({ health } = await examine(add, { signal }));
        inspection = { ...add.identity, names: [tool] };
      } else {
        inspection = await discover(record.port, signal);
      }
      ensure(!signal.aborted && core.scope().revision === revision, 'changed');
      if (!testing) return { inspection };
      // The confirmation refers to one tested configuration. It cannot swap a
      // port, name or time zone, or be reused by a reloaded page.
      const proof = nonce();
      this.#checked = { owner, revision, ticket: proof, record, add, health, expires: performance.now() + 120_000 };
      return { ticket: proof, inspection };
    } finally { this.#pending = undefined; }
  }

  reset() {
    this.#checked = undefined;
    this.#pending?.abort();
  }
  close() {
    this.reset();
    this.#db?.close();
  }
}
