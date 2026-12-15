// Optional load check, deliberately separate from the fast suite. These are
// 100 synthetic profiles of *one* published MCP, not 100 service accounts.
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core, limits } from './manager.mjs';
import { examine } from './executor.mjs';
import { sampleProject } from './profiles.mjs';
import { openGateway } from './gateway.mjs';
import { connect } from './client.mjs';

test('100 ayrı örnek proje: sınırlı paralel keşif ve tek geçitte aynı isimli iki hedef', { timeout: 180_000 }, async t => {
  assert.ok(Number.parseInt(process.versions.node, 10) >= 24, 'Node.js 24 gerekir.');
  const letter = n => String.fromCharCode(65 + n);
  const sources = Array.from({ length: 100 }, (_, i) => sampleProject(`sample-${i}`,
    `Proje${letter(Math.floor(i / 10))}${letter(i % 10)}`, 1 + i % 99));
  let active = 0, peak = 0;
  const core = new Core({ sources, async inspect(...args) {
    peak = Math.max(peak, ++active);
    try { return await examine(...args); } finally { active--; }
  } });
  const dir = mkdtempSync(join(tmpdir(), 'kenet-core-scale-'));
  const stop = await openGateway(core, dir);
  const owner = randomBytes(24).toString('hex');
  let client;
  try {
    const start = performance.now();
    await core.scan();
    const duration = Math.round(performance.now() - start);
    assert.equal(active, 0);
    assert.equal(peak, limits.parallel);
    assert.equal(core.view(owner).sources.filter(s => s.health.status === 'ready' && s.health.discovered === 9).length, 100);
    assert.deepEqual(core.scope().routes, []);
    const targets = [0, 98].map(i => `${sources[i].id}__open_nodes`);
    for (const route of targets) core.setAccess(owner, core.scope().revision, route, true);
    client = await connect(dir);
    const list = await client.listTools({}, { cacheMode: 'refresh' });
    assert.deepEqual(list.tools.map(t => t.name).sort(), targets);
    for (const i of [0, 98]) {
      const reply = await client.callTool({ name: `${sources[i].id}__open_nodes`, arguments: {} });
      assert.deepEqual(reply.structuredContent.values, { project: sources[i].title, openTasks: i + 1 });
    }
    core.release(owner);
    assert.deepEqual((await client.listTools({}, { cacheMode: 'refresh' })).tools, []);
    t.diagnostic(`100/100 profil kontrolü: ${duration} ms, aynı anda en çok ${peak}. İzinli 2/2 çağrı doğrulandı.`);
  } finally {
    await client?.close();
    core.close(); await stop(); rmSync(dir, { recursive: true, force: true });
  }
});
