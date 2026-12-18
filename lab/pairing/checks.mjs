import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { generateKeyPairSync, hash, sign, verify } from 'node:crypto';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { CoreError, nonce } from '../../core/contract.mjs';
import { Core } from '../../core/manager.mjs';
import { server } from '../memory/fixture.mjs';
import { readAtlas } from './atlas.mjs';
import { supported, trial } from './trial.mjs';
import { companion, lifetime, maxBytes, requester, route } from './protocol.mjs';

const full = supported && existsSync(server);
const real = { skip: !full && 'Node.js 24.2+ ve lab/memory kurulumu gerekir.' };
const code = expected => error => error instanceof CoreError && error.message === expected;
const sample = () => ({ route, review: false, at: Date.now(), ms: 1, values: { project: 'Atlas', openTasks: 31 } });
function pair(read = sample) {
  let time = Date.now();
  const now = () => time;
  const a = requester(now), b = companion(read, now);
  a.pin(b.key); b.pin(a.key);
  return { a, b, advance: ms => { time += ms; } };
}

// Independent signer for cases where *the pinned party itself* sends invalid
// data. Altering unsigned text alone would only test signature failure.
function signer() {
  const { privateKey, publicKey } = generateKeyPairSync('ed25519');
  const key = publicKey.export({ type: 'spki', format: 'der' }).toString('hex');
  const bytes = (a, b, body) => Buffer.from(JSON.stringify(['kenet/atlas-lab/1', a, b, body]));
  return { key, sign(a, b, body) {
    const payload = bytes(a, b, body);
    const proof = sign(null, payload, privateKey);
    assert.ok(verify(null, payload, publicKey, proof));
    return JSON.stringify([body, proof.toString('hex')]);
  } };
}

test('İki ayrı anahtar gerekir; eş ilk kayıttan sonra değiştirilemez, veri çerçevesi eş kaydetmez', () => {
  const a = requester(), b = companion(sample);
  assert.notEqual(a.key, b.key);
  for (const bad of [a.key, null, '00'.repeat(44), b.key + '00', 'ed25519']) assert.throws(() => a.pin(bad), code('pair'));
  a.pin(b.key);
  assert.throws(() => a.pin(requester().key), code('pair'));
  assert.throws(() => b.review(a.issue()), code('pair'));
  assert.throws(() => requester().issue(), code('pair'));
});

test('Başka hedef için imzalanan istek ve yanlış göndericinin imzası reddedilir', async () => {
  let reads = 0;
  const read = () => { reads++; return sample(); };
  const { a, b } = pair(read);
  const other = companion(read), foreign = requester();
  other.pin(a.key); foreign.pin(b.key);
  assert.throws(() => other.review(a.issue()), code('signature'));
  assert.throws(() => b.review(foreign.issue()), code('signature'));
  await assert.rejects(other.approve(nonce()), code('spent'));
  await assert.rejects(b.approve(nonce()), code('spent'));
  assert.equal(reads, 0);
});

test('Eşin geçerli imzası bile Pusula, eksik ad, yazma, ek argüman veya onay gönderemez', () => {
  const peer = signer();
  for (const [name, extra] of [['pusula__open_nodes'], ['open_nodes'], ['atlas__delete_entities'],
    [route, { names: ['Atlas'] }], [route, { action: 'approve' }]]) {
    const b = companion(sample); b.pin(peer.key);
    const body = ['read', name, nonce(), Date.now()];
    if (extra) body.push(extra);
    const text = peer.sign(peer.key, b.key, body);
    assert.throws(() => b.review(text), code('invalid'));
  }
});

test('Tek çerçeve: bozuk, aşırı büyük, farklı kodlanmış veya değiştirilmiş istek reddedilir', () => {
  for (const change of [() => '', () => 'A'.repeat(maxBytes + 1), text => text + '\n', text => text + text,
    text => text.slice(0, -1), () => '{"action":"approve"}', text => text.replace('read', '\\u0072ead')]) {
    const { a, b } = pair();
    const text = a.issue();
    assert.throws(() => b.review(change(text)), code('invalid'));
    assert.throws(() => b.review(text), code('spent'));
  }
  const { a, b } = pair();
  const changed = JSON.parse(a.issue());
  changed[0][2] = nonce();
  assert.throws(() => b.review(JSON.stringify(changed)), code('signature'));
});

test('İnceleme okuma değildir; başka oturumun onayı reddedilir, hatalı onay da tek kullanımlıktır', async () => {
  let reads = 0;
  const { a, b } = pair(() => { reads++; return sample(); });
  const second = pair();
  const one = b.review(a.issue()), two = second.b.review(second.a.issue());
  assert.equal(one.project, 'Atlas'); assert.equal(one.route, route);
  assert.notEqual(one.ticket, two.ticket);
  await assert.rejects(b.approve(two.ticket), code('forbidden'));
  await assert.rejects(b.approve(one.ticket), code('spent'));
  assert.equal(reads, 0);
});

test('Çift onay, tekrar teslim ve yeniden başlatma: tek okuma, tek kabul', async () => {
  const operations = [];
  const gate = Promise.withResolvers();
  const { a, b } = pair(({ operation }) => { operations.push(operation); return gate.promise; });
  const request = a.issue();
  const { ticket } = b.review(request);
  assert.deepEqual(operations, []);
  assert.throws(() => a.issue(), code('spent'));
  const first = b.approve(ticket);
  assert.throws(() => b.review(request), code('spent'));
  await assert.rejects(b.approve(ticket), code('spent'));
  gate.resolve(sample());
  const answer = await first;
  assert.deepEqual(operations, [JSON.parse(request)[0][2]]);
  assert.equal(JSON.parse(answer)[0][1], hash('sha256', request));
  assert.ok(!request.includes(ticket) && !answer.includes(ticket));
  assert.deepEqual(a.accept(answer), { route, project: 'Atlas', openTasks: 31 });
  assert.throws(() => a.accept(answer), code('spent'));
  const fresh = pair();
  fresh.a.issue();
  assert.throws(() => fresh.b.review(request), code('signature'));
  assert.throws(() => fresh.a.accept(answer), code('signature'));
});

test('Eski isteğin özeti, yanlış proje, ek alan ve sınır dışı değer: imzalı yanıt bile kabul edilmez', () => {
  const device = signer();
  for (const mutate of [body => { body[1] = hash('sha256', 'old request'); }, body => { body[2] = 'Pusula'; },
    body => body.push({ details: 'unexpected' }), ...[0, 100, 1.1, '1'].map(v => body => { body[3] = v; })]) {
    const a = requester(); a.pin(device.key);
    const digest = hash('sha256', a.issue());
    const reply = ['result', digest, 'Atlas', 9];
    mutate(reply);
    const wrong = device.sign(a.key, device.key, reply);
    assert.throws(() => a.accept(wrong), code(reply[1] !== digest ? 'mismatch' : 'invalid'));
    const valid = device.sign(a.key, device.key, ['result', digest, 'Atlas', 9]);
    assert.throws(() => a.accept(valid), code('spent'));
  }
});

test('Geçerli aralıktaki sayı bile yolda değişirse veya başka anahtarla imzalanırsa ret', async () => {
  for (const changeSigner of [true, false]) {
    const { a, b } = pair();
    const { ticket } = b.review(a.issue());
    const frame = JSON.parse(await b.approve(ticket));
    if (changeSigner) {
      const forged = signer().sign(a.key, b.key, frame[0]);
      assert.throws(() => a.accept(forged), code('signature'));
    } else {
      frame[0][3]++;
      assert.throws(() => a.accept(JSON.stringify(frame)), code('signature'));
    }
  }
});

test('Gelecekten gelen istek, süre bitimi ve geç yanıt hiçbir aşamada başarıya dönüşmez', async () => {
  for (const delta of [-1, lifetime]) {
    const { a, b, advance } = pair();
    const text = a.issue(); advance(delta);
    assert.throws(() => b.review(text), code('expired'));
  }
  for (const point of ['approval', 'read', 'delivery']) {
    let calls = 0;
    const { a, b, advance } = pair(() => { calls++; if (point === 'read') advance(lifetime); return sample(); });
    const { ticket } = b.review(a.issue());
    if (point === 'approval') advance(lifetime);
    const pending = b.approve(ticket);
    if (point === 'delivery') {
      const text = await pending; advance(lifetime);
      assert.throws(() => a.accept(text), code('expired'));
    } else await assert.rejects(pending, code('expired'));
    assert.equal(calls, point === 'approval' ? 0 : 1);
    await assert.rejects(b.approve(ticket), code('spent'));
  }
});

test('İptal onaydan önce çağrıyı, okuma sırasında imzayı, teslimden önce kabulü engeller', async () => {
  for (const point of ['approval', 'read', 'delivery']) {
    let calls = 0, signal;
    const gate = Promise.withResolvers();
    const { a, b } = pair(input => { calls++; signal = input.signal; return gate.promise; });
    const { ticket } = b.review(a.issue());
    if (point === 'approval') b.cancel();
    const pending = b.approve(ticket);
    if (point === 'read') { b.cancel(); assert.ok(signal.aborted); }
    gate.resolve(sample());
    if (point === 'delivery') {
      const answer = await pending; a.cancel();
      assert.throws(() => a.accept(answer), code('spent'));
    } else await assert.rejects(pending, code('cancelled'));
    assert.equal(calls, point === 'approval' ? 0 : 1);
  }
});

test('Hatalı Core sonucu veya kayıp yanıt: imza, hata metni sızıntısı ve otomatik tekrar yok', async () => {
  for (const read of [() => { throw new Error('private diagnostic'); }, () => undefined,
    () => ({ ...sample(), review: true }), () => ({ ...sample(), route: 'pusula__open_nodes' }),
    () => ({ ...sample(), extra: 1 }), () => ({ ...sample(), values: { ...sample().values, raw: 'secret' } }),
    () => ({ ...sample(), values: { project: 'Pusula', openTasks: 4 } })]) {
    let calls = 0;
    const { a, b } = pair(() => { calls++; return read(); });
    const { ticket } = b.review(a.issue());
    await assert.rejects(b.approve(ticket), code('unverified'));
    await assert.rejects(b.approve(ticket), code('spent'));
    assert.equal(calls, 1);
  }
});

// Observe the real transport without replacing the server or its responses.
function observe(t, sent = () => {}) {
  const messages = [];
  const original = StdioClientTransport.prototype.send;
  t.mock.method(StdioClientTransport.prototype, 'send', function (message) {
    const pending = original.call(this, message);
    messages.push({ pid: this.pid, ...message });
    sent(message);
    return pending;
  });
  return messages;
}

test('Gerçek Core: önce sıfır trafik, yalnız Atlas’a bir tools/call, imzadan önce izin kapanır', real, async t => {
  const messages = observe(t);
  const close = Core.prototype.close;
  let scope;
  t.mock.method(Core.prototype, 'close', function () { close.call(this); scope = this.scope(); });
  const { a, b } = pair(readAtlas);
  const { ticket } = b.review(a.issue());
  assert.deepEqual(messages, []);
  const frame = await b.approve(ticket);
  assert.deepEqual(scope.routes, []);
  await assert.rejects(b.approve(ticket), code('spent'));
  const result = a.accept(frame);
  assert.equal(result.project, 'Atlas');
  assert.ok(Number.isInteger(result.openTasks) && result.openTasks >= 1 && result.openTasks <= 99);
  const calls = messages.filter(m => m.method === 'tools/call');
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0].params, { name: 'open_nodes', arguments: { names: ['Atlas'] } });
  const lists = messages.filter(m => m.method === 'tools/list');
  assert.equal(lists.length, 2);
  assert.ok(Number.isInteger(calls[0].pid) && calls[0].pid > 0);
  assert.equal(lists[1].pid, calls[0].pid);
  assert.ok(!frame.includes('observations') && !frame.includes(ticket));
});

for (const phase of ['preflight', 'dispatched']) {
  test(`Gerçek Memory: ${phase === 'preflight' ? 'son keşifte süre aşımı' : 'gönderimden hemen sonra iptal'} ve tekrar yok`, real, async t => {
    const { a, b, advance } = pair(readAtlas);
    let lists = 0;
    const log = observe(t, message => {
      if (phase === 'preflight' && message.method === 'tools/list' && ++lists === 2) advance(lifetime);
      if (phase === 'dispatched' && message.method === 'tools/call') b.cancel();
    });
    const { ticket } = b.review(a.issue());
    await assert.rejects(b.approve(ticket), code(phase === 'preflight' ? 'expired' : 'cancelled'));
    await assert.rejects(b.approve(ticket));
    assert.equal(log.filter(m => m.method === 'tools/call').length, phase === 'preflight' ? 0 : 1);
  });
}

function verified(result) {
  assert.deepEqual(result, { status: 'verified', route: 'atlas__open_nodes', project: 'Atlas', openTasks: result.openTasks });
  assert.ok(Number.isInteger(result.openTasks) && result.openTasks >= 1 && result.openTasks <= 99);
}

test('İki alt süreç: yerel karar yalnız tam hedefi görür, varsayılan ret ve tek doğrulanmış sayı', real, async () => {
  const asked = [];
  const ask = decision => trial(preview => { asked.push(preview); return decision; });
  assert.deepEqual(await ask(undefined), { status: 'declined' });
  const result = await ask(true);
  assert.deepEqual(asked, Array(2).fill({ route, project: 'Atlas' }));
  verified(result);
});

test('Yerel karar sırasında operatör kapatırsa olumlu cevap bile işleme dönüşmez', real, async () => {
  const stop = new AbortController();
  await assert.rejects(trial(() => { stop.abort(); return true; }, stop.signal), { name: 'AbortError' });
});

test('Yerel karar yanıt vermezse iptal beklemeyi de sonlandırır', { ...real, timeout: 15_000 }, async () => {
  const stop = new AbortController();
  await assert.rejects(trial(() => {
    setImmediate(() => stop.abort());
    return new Promise(() => {});
  }, stop.signal), { name: 'AbortError' });
});

test('Komut ilk satırda yalnız OKU kabul eder; ek argüman ve ikinci satır izin vermez', real, () => {
  const cli = (input, ...args) => spawnSync(process.execPath, [join(import.meta.dirname, 'demo.mjs'), ...args], {
    input, encoding: 'utf8', timeout: 15_000, windowsHide: true
  });
  const extra = cli('OKU\n', '--approve');
  assert.equal(extra.status, 2);
  assert.equal(extra.stdout, '');
  const no = cli('oku\nOKU\n');
  assert.equal(no.status, 2);
  assert.deepEqual(JSON.parse(no.stdout), { status: 'declined' });
  const yes = cli('OKU\nOKU\n');
  assert.equal(yes.status, 0);
  assert.match(yes.stderr, /atlas__open_nodes/);
  assert.doesNotMatch(yes.stderr, /[0-9a-f]{32}/i);
  verified(JSON.parse(yes.stdout));
});
