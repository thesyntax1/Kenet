import { z } from 'zod';
import { ensure, nonce, validId, validOwner } from '../../core/contract.mjs';
import { lifetime, project, route, summary } from './protocol.mjs';
import { trial } from './trial.mjs';

const verified = summary.extend({ status: z.literal('verified') });

// One live trial for the entire demo. A window can inspect only its own
// operation, including for two minutes after a lost HTTP reply. No disk log.
export function createApprovals({ run = trial, publish = () => {}, now = () => performance.now() } = {}) {
  const completed = new Map();
  const starts = [];
  let active, closed = false;

  const remaining = job => Math.max(0, Math.floor(job.expires - now()));
  function view(job) {
    const { status, reference, approved } = job;
    const result = { status, approved };
    if (reference) result.reference = reference;
    if (status === 'waiting') {
      result.confirmation = job.confirmation;
      result.remainingMs = remaining(job);
    }
    if (status === 'verified') result.openTasks = job.openTasks;
    return result;
  }

  function stop(job, reason = 'cancelled') {
    if (active !== job || job.stopped) return;
    job.stopped = reason;
    job.status = 'stopping';
    job.controller.abort();
  }

  async function execute(job, ready) {
    let terminal = 'failed';
    try {
      const outcome = await run((target, signal, { reference, ttl }) => {
        ensure(job.status === 'preparing' && target.route === route && target.project === project &&
          Number.isInteger(ttl) && ttl > 0 && ttl <= lifetime && typeof reference === 'string' &&
          /^[A-F0-9]{8}$/.test(reference), 'invalid');
        job.reference = reference;
        job.expires = now() + ttl;
        job.signal = signal;
        job.confirmation = nonce();
        job.choice = Promise.withResolvers();
        job.status = 'waiting';
        ready();
        return job.choice.promise;
      }, job.controller.signal);
      if (job.status === 'declining' && outcome?.status === 'declined') terminal = 'declined';
      if (job.status === 'reading' && job.approved) {
        const parsed = verified.safeParse(outcome);
        if (parsed.success) {
          job.openTasks = parsed.data.openTasks;
          terminal = 'verified';
        }
      }
    } catch (error) {
      if (error?.name === 'TimeoutError') terminal = 'expired';
    }
    // A completed read cannot be undone. Suppress publication if cancellation
    // won while the peers were closing, even if the runner returned a number.
    if (job.signal?.aborted || (job.expires && now() >= job.expires)) terminal = 'expired';
    job.status = job.stopped ?? terminal;
    active = undefined;
    const result = view(job);
    if (!closed) retain(job.id, job.owner, result);
  }

  // Keep the normalized answer for recovery, not the pending job or its gate.
  function retain(id, owner, result) {
    const timer = setTimeout(() => completed.delete(id), 120_000).unref();
    completed.set(id, { owner, result, timer });
    publish({ ...result });
  }

  async function wait(job, promise, signal) {
    const disconnect = () => stop(job);
    signal?.addEventListener('abort', disconnect, { once: true });
    try {
      await promise;
      return view(job);
    } finally { signal?.removeEventListener('abort', disconnect); }
  }

  async function handle({ action, owner, id, confirmation, signal }) {
    ensure(!closed && !signal?.aborted, 'closed');
    ensure(validOwner(owner) && validId(id), 'forbidden');
    if (action === 'prepare') {
      ensure(!completed.has(id) && active?.id !== id, 'duplicate');
      ensure(!active, 'busy');
      const time = now();
      while (starts.length && time - starts[0] >= 60_000) starts.shift();
      ensure(starts.length < 8, 'rate');
      starts.push(time);
      const ready = Promise.withResolvers();
      const job = { owner, id, approved: false, status: 'preparing', controller: new AbortController() };
      active = job;
      job.done = execute(job, ready.resolve);
      return wait(job, Promise.race([ready.promise, job.done]), signal);
    }

    const previous = completed.get(id);
    if (previous?.owner === owner) {
      ensure(action === 'status', 'spent');
      return { ...previous.result };
    }
    const job = active;
    ensure(job?.id === id && job.owner === owner, 'gone');
    if (action === 'status') return view(job);
    if (action === 'cancel') {
      stop(job);
    } else {
      ensure(action === 'approve' || action === 'decline', 'invalid');
      ensure(job.status === 'waiting', 'spent');
      ensure(validId(confirmation) && job.confirmation === confirmation, 'forbidden');
      if (job.signal.aborted || remaining(job) <= 0) stop(job, 'expired');
      else {
        // Consume the browser decision synchronously, before any MCP I/O.
        job.confirmation = undefined;
        job.approved = action === 'approve';
        job.status = job.approved ? 'reading' : 'declining';
        job.choice.resolve(job.approved);
      }
    }
    return wait(job, job.done, signal);
  }

  async function close() {
    closed = true;
    for (const { timer } of completed.values()) clearTimeout(timer);
    completed.clear();
    if (active) {
      stop(active);
      await active.done;
    }
  }
  return { handle, close };
}
