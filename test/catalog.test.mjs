import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { hash, openStore } from '../src/store.mjs';
import { MAX_REQUESTS, requestTool } from '../src/link.mjs';
import { listTools, requestOnce, withCatalogClient } from '../src/client.mjs';
import { chooseTool, searchTools } from '../src/catalog.mjs';
import { samples, sampleById } from '../site/samples.js';
import { fixture, tab, ticket, website } from './helpers.mjs';

const names = list => list.tools.map(t => t.name);
const colorTool = 'kenet_renk_uret';
const diceTool = 'kenet_zar_at';

test('İzin listesi boş, tekrarlı, tanımsız veya sonradan genişletilmiş olamaz', async t => {
  const { post } = await website(t);
  const { send } = tab(post);
  for (const tools of [null, [], 'code', ['code', 'code'], ['color', 'other'], [1], [['dice']], [' code'], ['__proto__']]) {
    assert.equal((await send('allow', { tools })).http, 400);
  }
  assert.equal((await send('allow', { tools: ['code'], extra: 1 })).http, 400);
  assert.equal((await send('poll')).status, 'closed');
  const grant = await send('allow', { tools: ['dice', 'color'] });
  assert.deepEqual(grant.tools, ['color', 'dice']);
  assert.equal(grant.listed, false);
  assert.equal((await send('allow', { tools: ['code', 'color', 'dice'] })).status, 'stale');
  assert.equal((await send('allow')).status, 'stale');
  assert.deepEqual((await send('poll')).tools, grant.tools);
});

test('Gerçek tools/list yalnızca izinli araçları bildirir; arama işlem başlatmaz', async t => {
  const { post, dir } = await website(t);
  const { send } = tab(post);
  assert.deepEqual(await listTools(dir), { status: 'closed', tools: [] });
  await send('allow', { tools: ['color', 'dice'] });
  assert.deepEqual(names(await listTools(dir)), [colorTool, diceTool]);
  assert.deepEqual(names(await listTools(dir, 'RENK')), [colorTool]);
  assert.deepEqual(names(await listTools(dir, 'kod')), []);
  const state = await send('poll');
  assert.equal(state.listed, true);
  assert.equal(state.sequence, 0);
  assert.equal(state.nonce, null);
  assert.equal(state.status, 'idle');
  assert.deepEqual(await requestOnce(dir), { error: 'forbidden' });
  assert.deepEqual(await requestOnce(dir, 'yok'), { error: 'unknown' });
  assert.equal((await send('poll')).sequence, 0);
});

test('Aynı stdio bağlantısında tools/list_changed: boş → iki araç → boş → farklı araç', async t => {
  const { post, dir } = await website(t);
  const a = tab(post), b = tab(post);
  const controller = new AbortController();
  let received = Promise.withResolvers();
  const watching = listTools(dir, '', { signal: controller.signal, onList: entry => received.resolve(entry) });
  async function nextList(expected) {
    let timer;
    const failure = new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('MCP liste bildirimi ulaşmadı')), 5000);
    });
    try {
      const list = await Promise.race([received.promise, watching, failure]);
      assert.deepEqual(names(list), expected);
      received = Promise.withResolvers();
    } finally { clearTimeout(timer); }
  }
  try {
    await nextList([]);
    await a.send('allow', { tools: ['code', 'dice'] });
    await nextList([requestTool, diceTool]);
    await a.send('revoke');
    await nextList([]);
    await b.send('allow', { tools: ['color'] });
    await nextList([colorTool]);
    assert.equal((await b.send('poll')).sequence, 0);
  } finally { controller.abort(); await watching; }
});

test('Listeyi atlayan çağrı, hatalı argüman ve eski izinden kalan seçim reddedilir', async t => {
  const { dir, post } = await website(t);
  const a = tab(post), b = tab(post);
  await a.send('allow', { tools: ['color'] });
  await withCatalogClient(dir, async client => {
    const first = await client.listTools();
    assert.deepEqual(names(first), [colorTool]);
    const denied = await client.callTool({ name: diceTool, arguments: {} });
    assert.equal(denied.isError, true);
    assert.equal(denied.structuredContent.error, 'forbidden');
    assert.equal((await client.callTool({ name: colorTool, arguments: { extra: 1 } })).isError, true);
    assert.equal((await a.send('poll')).sequence, 0);
    await a.send('revoke');
    await b.send('allow', { tools: ['color'] });
    const second = await client.listTools({}, { cacheMode: 'refresh' });
    assert.notEqual(first._meta['kenet.local/revision'], second._meta['kenet.local/revision']);
    const stale = await client.callTool({ name: colorTool, arguments: {}, _meta: first._meta });
    assert.equal(stale.structuredContent.error, 'changed');
    assert.equal((await b.send('poll')).sequence, 0);
  });
});

test('Seçim liste sırasına dayanmaz, belirsiz veya yaklaşık eşleşmeyi çalıştırmaz', () => {
  const tools = [...samples].reverse();
  for (const [intent, name] of [['test kodu', requestTool], ['renk üret', colorTool], ['RENK URET', colorTool],
      ['  ZAR  AT  ', diceTool], [colorTool, colorTool]]) assert.equal(chooseTool(tools, intent).tool.name, name);
  assert.deepEqual(chooseTool(tools, 'rastgele'), { error: 'ambiguous' });
  assert.deepEqual(chooseTool(tools, 'ren'), { error: 'unknown' });
  assert.deepEqual(chooseTool(tools, 'zar ve renk'), { error: 'unknown' });
  assert.deepEqual(chooseTool([samples[0]], 'zar'), { error: 'forbidden' });
  assert.equal(searchTools(tools, 'ren').length, 1);
});

test('Tek izinde üç tür: MCP → izinli sekme → doğru şema ve araca bağlı alındı', async t => {
  const { dir, post } = await website(t);
  const { send, waitFor, key } = tab(post);
  await send('allow', { tools: ['code', 'color', 'dice'] });
  assert.deepEqual(await requestOnce(dir, 'rastgele'), { error: 'ambiguous' });
  let count = 0;
  for (const [intent, id, value] of [['zar', 'dice', 6], ['renk', 'color', '#00FFB9'], ['kod', 'code', '00001230']]) {
    const result = requestOnce(dir, intent);
    const request = await waitFor('requested');
    const { nonce, sequence } = request;
    assert.equal(sequence, ++count);
    assert.equal(request.tool, id);
    assert.equal(request.matchedSequence, sequence - 1);
    const wrong = id === 'dice' ? { color: '#123456' } : { dice: 4 };
    assert.equal((await send('answer', { nonce, ...wrong })).http, 400);
    assert.equal((await send('answer', { nonce, [id]: value })).status, 'posted');
    await waitFor('checking');
    const input = id === 'code' ? `kenet:2:${hash(key)}:${nonce}:${value}` : `kenet:3:${id}:${hash(key)}:${nonce}:${value}`;
    assert.equal((await send('confirm', { nonce, proof: hash(input) })).status, 'confirmed');
    assert.deepEqual(await result, { tool: sampleById(id).name, sequence, [id]: value });
    const state = await send('poll');
    assert.equal(state.status, 'matched');
    assert.equal(state.matchedSequence, sequence);
  }
});

test('Renk veya zar yerine serbest metin, yanlış tür ve aralık dışı değer alınmaz', async t => {
  const { post } = await website(t);
  const { send } = tab(post);
  await send('allow', { tools: ['color', 'dice'] });
  const nonce = 'f'.repeat(32);
  for (const color of ['#ff1111', '#123', '123456', '#ABCDEF00', ['#123456'], 'örnek', null]) {
    assert.equal((await send('answer', { nonce, color })).http, 400);
  }
  for (const dice of [-1, 0, 7, 1.5, '1', [1], true, null]) {
    assert.equal((await send('answer', { nonce, dice })).http, 400);
  }
  assert.equal((await send('answer', { nonce, color: '#123456', dice: 1 })).http, 400);
});

test('Keşif alındısı eşleşmeli; keşif ve liste sorguları sekme ömrünü uzatmaz', t => {
  const { db: { link }, advance, id } = fixture(t);
  link.visit('allow', id, { tools: ['dice'] });
  const { revision } = link.catalog();
  assert.equal(link.confirmList(revision, [requestTool]), false);
  assert.equal(link.confirmList(revision, [diceTool, colorTool]), false);
  assert.equal(link.visit('poll', id).listed, false);
  advance(8);
  assert.equal(link.confirmList(revision, [diceTool]), true);
  advance(4);
  assert.deepEqual(link.catalog(), { status: 'closed', tools: [] });
  assert.equal(link.confirmList(revision, [diceTool]), false);
});

test('Farklı araçlar ortak hak kullanır; sınırda liste boş ve her çağrı kapalıdır', t => {
  const { db: { link }, id } = fixture(t);
  link.visit('allow', id, { tools: ['code', 'dice'] });
  const { revision } = link.catalog();
  for (let i = 0; i < MAX_REQUESTS; i++) {
    assert.deepEqual(link.begin('color', revision), { error: 'forbidden' });
    const request = link.begin(i % 2 ? 'code' : 'dice', revision);
    assert.equal(request.sequence, i + 1);
    link.abort(request.nonce);
  }
  assert.deepEqual(link.catalog(), { status: 'limit', tools: [] });
  assert.deepEqual(link.begin('code', revision), { error: 'limit' });
});

test('v0.2 veri dosyasındaki eski izin v0.3 kataloğuna taşınmaz', t => {
  const dir = mkdtempSync(join(tmpdir(), 'kenet-schema-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const old = new DatabaseSync(join(dir, 'trial.sqlite'));
  old.exec(`CREATE TABLE browser_link(slot INTEGER PRIMARY KEY, owner TEXT, expires INTEGER, lastSeen INTEGER,
    sequence INTEGER DEFAULT 0, nonce TEXT, deadline INTEGER, stage TEXT, code TEXT, proof TEXT, failure TEXT) STRICT`);
  old.prepare("INSERT INTO browser_link(slot,owner,expires,lastSeen,stage) VALUES(1,?,?,?,'idle')")
    .run(hash(ticket()), Date.now() + 10000, Date.now());
  old.close();
  const db = openStore(dir);
  try {
    assert.equal(db.link.catalog().status, 'closed');
    const grant = db.link.visit('allow', hash(ticket()));
    assert.deepEqual(grant.tools, ['code']);
    assert.deepEqual(db.link.begin('dice'), { error: 'forbidden' });
  } finally { db.close(); }
});
