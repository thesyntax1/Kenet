import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { randomBytes, randomInt } from 'node:crypto';
import { once } from 'node:events';
import { tmpdir } from 'node:os';
import { setTimeout as delay } from 'node:timers/promises';
import { join } from 'node:path';
import { hash, openStore } from '../src/store.mjs';
import { createDemo } from '../src/http.mjs';

export const ticket = () => randomBytes(24).toString('hex');
export const digits = () => String(randomInt(1e8)).padStart(8, '0');
export function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'kenet-test-'));
  let now = Date.now();
  const db = openStore(dir, () => now);
  t.after(() => { db.close(); rmSync(dir, { recursive: true, force: true }); });
  return { dir, db, id: hash(ticket()), clock: () => now, advance: seconds => { now += seconds * 1000; } };
}
export async function website(t) {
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
    for (const field of ['code','ticket','id','owner','color','dice','revision','operation','digest']) assert.equal(field in body, false);
    if (path.startsWith('link/')) assert.equal('proof' in body, false);
    return { http: res.status, ...body };
  };
  return {dir,get,post};
}

export function tab(post) {
  const key = ticket();
  const send = (action, fields = {}) => post(`link/${action}`, { ticket: key, ...fields });
  async function waitFor(status) {
    const until = Date.now() + 5000;
    do {
      const reply = await send('poll');
      if (reply.status === status) return reply;
      await delay(25);
    } while (Date.now() < until);
    assert.fail(`Sekme ${status} aşamasına ulaşamadı.`);
  }
  return { send, waitFor, key };
}
