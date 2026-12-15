import { z } from 'zod';
import { assets, entries, fileLimit, groups, packages, scripts, versionPattern } from './catalog.mjs';

export const identity = { name: 'kenet-studio', version: '0.5.0-tools.1' };
export const attemptKey = 'kenet.local/attempt';
const count = z.number().int().min(0).max(fileLimit);
const release = z.string().regex(versionPattern).nullable();
export const schemas = {
  boyut: z.strictObject({ files: z.array(z.strictObject({
    file: z.enum(assets), bytes: count.nullable(), packed: count.nullable()
  })).length(assets.length) }),
  modul: z.strictObject({ files: z.array(z.strictObject({
    file: z.enum(scripts), state: z.enum(['ok', 'syntax', 'unavailable']),
    imports: z.array(z.enum(scripts)).max(scripts.length), outside: count
  })).length(scripts.length) }),
  kilit: z.strictObject({ lock: z.strictObject({
    aligned: z.boolean(), direct: count, matched: count, total: count, registry: count, integrity: count,
    known: z.array(z.strictObject({ name: z.enum(packages), declared: release, locked: release })).length(packages.length)
  }).nullable() })
};

function requireValid(valid) {
  if (!valid) throw new Error('Ölçüm verileri tutarsız.');
}

// Follow the bounded, validated graph in memory. A node is in a cycle only
// when one of its own edges leads back to it, not just to another cycle.
function graphSummary(files) {
  const edges = new Map(files.map(row => [row.file, row.imports]));
  requireValid(edges.size === scripts.length && files.every(row =>
    row.imports.length === new Set(row.imports).size && (row.state === 'ok' || (!row.imports.length && !row.outside))));
  function reachable(start) {
    const seen = new Set(start);
    for (const node of seen) for (const next of edges.get(node)) seen.add(next);
    return seen;
  }
  const active = reachable(entries);
  const cycles = scripts.filter(s => reachable(edges.get(s)).has(s));
  const unused = scripts.filter(s => !active.has(s));
  const outside = files.reduce((n, row) => n + row.outside, 0);
  const links = files.reduce((n, row) => n + row.imports.length, 0);
  const invalid = files.filter(row => row.state !== 'ok').length;
  return { review: !!(invalid || outside || cycles.length || unused.length), links, outside, cycles, unused, invalid };
}

// Compute the displayed totals locally. Never accept a server-supplied
// success flag in place of all the constituent measurements.
export function summarize(id, data) {
  if (id === 'modul') return graphSummary(data.files);
  if (id === 'boyut') {
    const rows = new Map(data.files.map(row => [row.file, row]));
    requireValid(rows.size === assets.length && data.files.every(({ bytes, packed }) =>
      bytes === null ? packed === null : packed > 0 && packed <= bytes));
    const sum = (files, key) => files.reduce((n, file) => n + (rows.get(file)[key] ?? 0), 0);
    const missing = assets.filter(file => rows.get(file).bytes === null);
    return { review: !!missing.length, missing, bytes: sum(assets, 'bytes'), packed: sum(assets, 'packed'),
      distribution: groups.map(group => sum(group.files, 'bytes')) };
  }
  if (id !== 'kilit') throw new Error('Tanımsız kontrol.');
  const stats = data.lock;
  if (!stats) return { review: true };
  const { total, registry, integrity, direct, matched, known } = stats;
  requireValid(new Set(known.map(p => p.name)).size === packages.length && matched <= direct &&
    registry <= total && integrity <= total && known.filter(p => p.declared).length <= direct &&
    known.filter(p => p.locked).length <= total && known.filter(p => p.declared && p.declared === p.locked).length <= matched);
  return { review: !stats.aligned || !total || registry !== total || integrity !== total || matched !== direct ||
    known.some(p => !p.declared || p.declared !== p.locked) };
}
