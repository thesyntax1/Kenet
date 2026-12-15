import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { randomBytes, randomInt } from 'node:crypto';
import { once } from 'node:events';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { hash, openStore, TTL } from '../src/store.mjs';
import { readOnce, toolName, withClient } from '../src/client.mjs';
import { createDemo } from '../src/http.mjs';

const ticket = () => randomBytes(24).toString('hex');
const digits = () => String(randomInt(1e8)).padStart(8, '0');
function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'kenet-test-'));
  let now = Date.now();
  const db = openStore(dir, () => now);
  t.after(() => { db.close(); rmSync(dir, { recursive: true, force: true }); });
  return { dir, db, id: hash(ticket()), advance: seconds => { now += seconds * 1000; } };
}
async function website(t) {
  const dir = mkdtempSync(join(tmpdir(), 'kenet-web-'));
  const server = createDemo({dir});
  server.listen(0, '0.0.0.0');
  await once(server, 'listening');
  t.after(async () => {
    await new Promise(resolve => server.close(resolve));
    rmSync(dir, {recursive:true, force:true});
  });
  const get = (path,options) => fetch(`http://127.0.0.1:${server.address().port}` + path,options);
  const post = async (path, payload, headers = {}) => {
    const res = await get('/api/' + path, {
      method: 'POST', headers: { 'X-Kenet-Test':'1', 'Content-Type':'application/json', ...headers },
      body: JSON.stringify(payload)
    });
    const body = await res.json();
    for (const field of ['code','ticket','id']) assert.equal(field in body, false);
    return { http: res.status, ...body };
  };
  return {dir,get,post};
}

test('Tarayıcı biçimindeki kod HTTP → stdio MCP → doğrulama özeti yolunu tamamlar', async t => {
  const { dir, post } = await website(t);
  const key = ticket(), code = digits();
  assert.equal((await post('submit',{ticket:key,code})).status,'pending');
  const reply = await readOnce(dir);
  assert.deepEqual(reply,{tool:'kenet_test_kodunu_oku',code});
  const state = await post('status',{ticket:key});
  assert.equal(state.status,'seen');
  assert.equal(state.via,'terminal');
  assert.equal(state.proof,hash('kenet:0:'+hash(key)+':'+code));
  assert.equal(await readOnce(dir),null);
});

test('MCP yalnızca tek bir parametresiz araç sunar; ek alanlar işlemi tetiklemez', async t => {
  const { dir, db, id }=fixture(t);
  db.submit(id, '00012345');
  await withClient(dir,undefined,async c => {
    const {tools} = await c.listTools();
    assert.deepEqual(tools.map(x=>x.name),[toolName]);
    const invalid = await c.callTool({ name:toolName,arguments:{extra:'not-supported'} });
    assert.equal(invalid.isError,true);
    assert.equal(db.status(id).status,'pending');
  });
  assert.equal((await readOnce(dir)).code,'00012345');
});

test('Aynı anda iki MCP okuyucusundan yalnızca biri kodu alır', async t => {
  const { dir, db, id }=fixture(t);
  const code = digits();
  db.submit(id,code);
  const replies=await Promise.all([readOnce(dir),readOnce(dir)]);
  assert.deepEqual(replies.filter(Boolean),[{tool:toolName,code}]);
  assert.equal(db.status(id).status,'seen');
});

test('İptal hemen geçerlidir, aynı oturum yeniden etkinleştirilemez', async t => {
  const { dir, db, id }=fixture(t);
  db.submit(id,digits());
  assert.equal(db.cancel(id).status,'cancelled');
  assert.equal(db.submit(id,digits()).status,'replay');
  assert.equal(await readOnce(dir),null);
});

test('Süre sonunda kod okunamaz; aynı istek süreyi uzatmaz', t => {
  const {db, id, advance}=fixture(t);
  const value=digits();
  assert.equal(db.submit(id,value).leftMs, TTL);
  advance(60);
  assert.equal(db.submit(id,value).leftMs, TTL - 60_000);
  advance(TTL/1000-60);
  assert.equal(db.take(),null);
  assert.equal(db.status(id).status,'gone');
});

test('Yarım kalan okuma başarı gibi gösterilmez ve ikinci kez tüketilemez', t => {
  const {db, id, advance}=fixture(t);
  db.submit(id,digits());
  const v=db.take();
  assert.equal(db.status(id).status,'taken');
  advance(31);
  assert.equal(db.status(id).status,'lost');
  assert.equal(db.acknowledge(id,v.code,'terminal'),false);
  assert.equal(db.take(),null);
  assert.equal(db.submit(hash(ticket()),digits()).status,'pending');
});

test('Başka bir sekme bekleyen kodu göremez, silemez veya değiştiremez', async t => {
  const {post,dir}=await website(t);
  const a=ticket(),b=ticket(),code=digits();
  await post('submit',{ticket:a,code});
  assert.equal((await post('status',{ticket:b})).status,'gone');
  assert.equal((await post('try-locally',{ticket:b})).status,'gone');
  assert.equal((await post('cancel',{ticket:b})).status,'gone');
  assert.equal((await post('submit',{ticket:b,code:digits()})).status,'busy');
  assert.equal(await readOnce(dir,hash(b)),null);
  assert.equal((await post('status',{ticket:a})).status,'pending');
  assert.equal((await readOnce(dir)).code,code);
});

test('Sohbetsiz kontrol ayrı etiketlidir, farklı veya ikinci bir kod döndürmez', async t => {
  const {post,dir}=await website(t);
  const a=ticket(),code=digits();
  await post('submit',{ticket:a,code});
  const state=await post('try-locally',{ticket:a});
  assert.equal(state.status,'seen');
  assert.equal(state.via,'local');
  assert.equal(state.proof,hash('kenet:0:'+hash(a)+':'+code));
  assert.equal(await readOnce(dir),null);
  assert.equal((await post('submit',{ticket:a,code})).status,'replay');
});

test('Yalnızca sabit format kabul edilir; genel metin, yabancı kaynak ve fazladan alanlar reddedilir', async t => {
  const {post,dir}=await website(t);
  const a=ticket();
  for (const code of ['abcdef12', '12345', '012345678', 23454321, null, [], '0'.repeat(300)]) {
    assert.equal((await post('submit',{ticket:a,code})).http,400);
  }
  const valid={ticket:a,code:digits()};
  assert.equal((await post('submit',{...valid,other:'irrelevant'})).http,400);
  assert.equal((await post('submit',valid,{'sec-fetch-site':'cross-site'})).http,403);
  assert.equal((await post('submit',valid,{'X-Kenet-Test':'0'})).http,403);
  assert.equal((await post('submit',valid,{'Content-Type':'text/plain'})).http,403);
  assert.equal(await readOnce(dir),null);
});

test('HTTP sunucusu okuma, dosya dizini veya genel MCP uç noktası sunmaz', async t => {
  const {get}=await website(t);
  const start=await get('/');
  assert.equal(start.status,200);
  assert.match(await start.text(),/data-mode="local"/);
  for(const path of ['/api/status','/api/read','/mcp','/.kenet/trial.sqlite','/src/store.mjs','/.env']) {
    const response=await get(path);assert.equal(response.status,404);
  }
  const preflight=await get('/api/submit',{method:'OPTIONS'});
  assert.equal(preflight.status,405);
  assert.equal(preflight.headers.has('access-control-allow-origin'),false);
});
