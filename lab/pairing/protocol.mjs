// One fresh key per role per trial. No network transport, persistent identity
// or key enrolment over the signed data channel. The local operator pins both
// public keys independently *before* either endpoint handles a data frame.
import { createPublicKey, generateKeyPairSync, hash, sign, verify } from 'node:crypto';
import { z } from 'zod';
import { CoreError, ensure, nonce } from '../../core/contract.mjs';

export const route = 'atlas__open_nodes';
export const project = 'Atlas';
export const lifetime = 60_000;
export const maxBytes = 384;
const target = z.literal(route);
const count = z.number().int().min(1).max(99);
const values = z.strictObject({ project: z.literal(project), openTasks: count });
export const summary = z.strictObject({ route: target, ...values.shape });
const signature = z.string().regex(/^[0-9a-f]{128}$/);
const request = z.tuple([
  z.tuple([z.literal('read'), target, z.string().regex(/^[0-9a-f]{32}$/), z.number().int().positive()]),
  signature
]);
const receipt = z.tuple([
  z.tuple([z.literal('result'), z.string().regex(/^[0-9a-f]{64}$/), z.literal(project), count]),
  signature
]);
const report = z.strictObject({
  route: target, review: z.literal(false), at: z.number().int().positive(), ms: z.number().int().nonnegative(), values
});
const encode = key => key.export({ type: 'spki', format: 'der' }).toString('hex');

function identity(isDevice) {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519');
  const key = encode(publicKey);
  let peer, orderedKeys;
  function pin(other) {
    ensure(!peer && typeof other === 'string' && other !== key && /^[0-9a-f]{88}$/.test(other), 'pair');
    let parsed;
    try { parsed = createPublicKey({ key: Buffer.from(other, 'hex'), type: 'spki', format: 'der' }); }
    catch { throw new CoreError('pair'); }
    ensure(parsed.asymmetricKeyType === 'ed25519' && encode(parsed) === other, 'pair');
    orderedKeys = isDevice ? [other, key] : [key, other];
    peer = parsed;
  }
  // Fixed tuples, not arbitrary JSON objects. Include both identities in role
  // order so even a valid request for another receiver fails verification.
  function bytes(body) {
    ensure(peer, 'pair');
    return Buffer.from(JSON.stringify(['kenet/atlas-lab/1', ...orderedKeys, body]));
  }
  function seal(body) {
    return JSON.stringify([body, sign(null, bytes(body), privateKey).toString('hex')]);
  }
  function open(text, schema) {
    ensure(typeof text === 'string' && Buffer.byteLength(text) <= maxBytes, 'invalid');
    let parsed;
    try { parsed = schema.parse(JSON.parse(text)); }
    catch { throw new CoreError('invalid'); }
    ensure(JSON.stringify(parsed) === text, 'invalid');
    const [body, proof] = parsed;
    ensure(verify(null, bytes(body), peer, Buffer.from(proof, 'hex')), 'signature');
    return body;
  }
  return { key, pin, seal, open };
}

function remaining(issued, now) {
  const age = now() - issued;
  ensure(Number.isSafeInteger(age) && age >= 0 && age < lifetime, 'expired');
  return lifetime - age;
}

export function requester(now = Date.now) {
  const local = identity(false);
  let started = false, pending;
  return Object.freeze({
    key: local.key, pin: local.pin,
    issue() {
      ensure(!started, 'spent');
      started = true;
      const issued = now();
      const frame = local.seal(['read', route, nonce(), issued]);
      pending = { issued, digest: hash('sha256', frame), deadline: AbortSignal.timeout(lifetime) };
      return frame;
    },
    accept(frame) {
      ensure(pending, 'spent');
      const { digest, issued, deadline } = pending;
      pending = undefined; // No fallback to a second or corrected reply.
      const [, echoed, name, openTasks] = local.open(frame, receipt);
      ensure(echoed === digest, 'mismatch');
      ensure(!deadline.aborted, 'expired');
      remaining(issued, now);
      return { route, project: name, openTasks };
    },
    cancel() { started = true; pending = undefined; }
  });
}

export function companion(read, now = Date.now) {
  const local = identity(true);
  const revoked = new AbortController();
  let seen = false, pending;
  const active = () => ensure(!revoked.signal.aborted, 'cancelled');
  return Object.freeze({
    key: local.key, pin: local.pin,
    review(frame) {
      active();
      ensure(!seen, 'spent');
      seen = true;
      const [, requested, operation, issued] = local.open(frame, request);
      const ttl = remaining(issued, now);
      const ticket = nonce(); // Only the operator channel sees this, not the requester.
      // Time spent at the confirmation prompt is part of the same deadline.
      pending = { ticket, operation, issued, digest: hash('sha256', frame), deadline: AbortSignal.timeout(ttl) };
      return { ticket, route: requested, project, ttl };
    },
    async approve(ticket) {
      active();
      ensure(pending, 'spent');
      const attempt = pending;
      pending = undefined; // Burn before any asynchronous work, including discovery.
      ensure(ticket === attempt.ticket, 'forbidden');
      const { deadline } = attempt;
      const signal = AbortSignal.any([revoked.signal, deadline]);
      function check() {
        active();
        ensure(!deadline.aborted, 'expired');
        remaining(attempt.issued, now);
      }
      check();
      let result;
      try { result = await read({ operation: attempt.operation, signal, check }); }
      catch { check(); throw new CoreError('unverified'); }
      check();
      const parsed = report.safeParse(result);
      ensure(parsed.success, 'unverified');
      return local.seal(['result', attempt.digest, project, parsed.data.values.openTasks]);
    },
    cancel() { pending = undefined; revoked.abort(); }
  });
}
