import { randomInt } from 'node:crypto';
import { existsSync, mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { z } from 'zod';
import { graphProfile, seed, server } from '../lab/memory/fixture.mjs';
import { tool as openNodes, verifyProject } from '../lab/memory/client.mjs';
import { tools as studioTools } from '../lab/studio/catalog.mjs';
import { profile as studioProfile } from '../lab/studio/client.mjs';
import { attemptKey, identity, schemas, summarize } from '../lab/studio/contract.mjs';
import { empty, ensure, nonce } from './contract.mjs';

// Profiles are reviewed local code. The server supplies schemas and results,
// not routing data, titles, executable commands, policies or instructions.
const count = z.number().int().nonnegative();
const measurements = {
  boyut: {
    values: z.strictObject({ files: count, bytes: count, fonts: count, packed: count, missing: count }),
    fields: { files: 'Ölçülen dosya', bytes: 'Toplam bayt', fonts: 'Yazı tipi baytı', packed: 'Gzip tahmini (bayt)', missing: 'Okunamayan dosya' },
    project: (s, data) => ({ files: data.files.length - s.missing.length, bytes: s.bytes, fonts: s.distribution[0], packed: s.packed, missing: s.missing.length })
  },
  modul: {
    values: z.strictObject({ modules: count, links: count, cycles: count, outside: count, unused: count, invalid: count }),
    fields: { modules: 'Modül', links: 'Bağlantı', cycles: 'Döngüdeki modül', outside: 'Kapsam dışı', unused: 'Ulaşılamayan', invalid: 'İncelenemeyen' },
    project: (s, data) => ({ modules: data.files.length, links: s.links, cycles: s.cycles.length, outside: s.outside, unused: s.unused.length, invalid: s.invalid })
  },
  kilit: {
    values: z.strictObject({ matched: count, direct: count, total: count, registry: count, integrity: count }).nullable(),
    fields: { matched: 'Eşleşen sürüm', direct: 'Doğrudan bağımlılık', total: 'Paket', registry: 'npm adresi', integrity: 'SHA-512 alanı' },
    project: (_, { lock }) => lock && ({ matched: lock.matched, direct: lock.direct, total: lock.total, registry: lock.registry, integrity: lock.integrity })
  }
};

const studio = {
  id: 'studio', title: 'Kenet Studio', subtitle: 'Proje kontrolleri', identity,
  scope: 'Kenet Faz 0’ın 16 arayüz dosyası ve iki paket dosyası. Kaynak metni aktarılmaz.',
  prepare: () => ({ profile: studioProfile(), challenge: nonce() }),
  tools: studioTools.map(({ id, name, title, description }) => ({
    id, name, title, description, ...measurements[id],
    inputSchema: z.toJSONSchema(empty), outputSchema: z.toJSONSchema(schemas[id]),
    params: challenge => ({ arguments: {}, _meta: { [attemptKey]: challenge } }),
    verify(output, challenge) {
      ensure(output._meta?.[attemptKey] === challenge && output.content?.length === 1 && output.content[0].type === 'text', 'unverified');
      const data = schemas[id].parse(output.structuredContent);
      ensure(isDeepStrictEqual(JSON.parse(output.content[0].text), data), 'unverified');
      const summary = summarize(id, data);
      return { review: summary.review, values: measurements[id].project(summary, data) };
    }
  }))
};

// These are the *declared* schemas for server-memory 2.2.3. A caller never
// gets the generic names/observationLimit arguments: the profile binds them.
const inputSchema = z.toJSONSchema(z.object({
  names: z.array(z.string()), observationLimit: count.optional()
}), { io: 'input' });
const outputSchema = z.toJSONSchema(z.strictObject({
  entities: z.array(z.strictObject({ name: z.string(), entityType: z.string(),
    observations: z.array(z.string()), observationCount: count.optional() })),
  relations: z.array(z.strictObject({ from: z.string(), to: z.string(), relationType: z.string() }))
}));

export function sampleProject(id, project, tasks) {
  return {
    id, title: project, subtitle: 'Örnek proje', identity: { name: 'memory-server', version: '2.2.3' },
    scope: `Yalnızca ${project} örnek kaydı. Diğer projeler, genel arama ve yazma kapalıdır. Gerçek hesap verisi içermez.`,
    prepare() {
      ensure(Number.parseInt(process.versions.node, 10) >= 24, 'runtime');
      ensure(existsSync(server), 'package');
      // Keep the demo count stable for this application run, but bind each
      // read to a fresh file, process and random receipt. No shared graph.
      const dir = mkdtempSync(join(realpathSync(tmpdir()), 'kenet-core-graph-'));
      // Windows can briefly keep the child's working directory locked after
      // exit. Retry only its removal, never the read. Persistent errors surface.
      const dispose = () => rmSync(dir, { recursive: true, force: true, maxRetries: 3, retryDelay: 30 });
      try { return { profile: graphProfile(dir, project), challenge: seed(dir, project, tasks), dispose }; }
      catch (error) { dispose(); throw error; }
    },
    tools: [{
      id: 'tasks', name: openNodes, title: 'Açık görevler',
      description: `${project} örnek projesindeki açık görev sayısını okur.`,
      inputSchema, outputSchema, params: () => ({ arguments: { names: [project] } }),
      values: z.strictObject({ project: z.literal(project), openTasks: z.number().int().min(1).max(99) }),
      fields: { project: 'Örnek proje', openTasks: 'Açık görev' },
      verify(output, challenge) {
        const result = verifyProject(output, project, challenge);
        ensure(!result.error, 'unverified');
        return { review: false, values: { project, openTasks: result.openTasks } };
      }
    }]
  };
}

export function profiles() {
  const atlas = randomInt(1, 100);
  const pusula = ((atlas - 1 + randomInt(1, 99)) % 99) + 1;
  return [studio, sampleProject('atlas', 'Atlas', atlas), sampleProject('pusula', 'Pusula', pusula)];
}
