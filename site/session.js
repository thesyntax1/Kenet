import { proofText, validSelection } from './samples.js';
import { Interrupted, post } from './transport.js';

const backoff = [350, 700, 1300, 2200, 3000, 3000];
const phases = ['requested', 'posted', 'checking', 'confirmed', 'matched'];
const poll = { action: 'poll' };
const invalid = () => { throw new Error('İstek durumu doğrulanamadı.'); };

// One volatile grant, one serial HTTP step at a time. Timers and rendering are
// outside this state machine. Nothing here starts an MCP call or renews a grant.
export function createExchange({ ticket, tools, limit, offlineMs, simulate, generate, digest,
  signal, send = post, now = Date.now }) {
  let next = { action: 'allow', fields: { tools } };
  let until = Infinity, contact = now(), misses = 0;
  let current = null;
  let dropOnce = simulate;

  function interrupted(simulated = false) {
    const delay = simulated ? 1400 : backoff[misses];
    if (!delay || now() + delay >= Math.min(until, contact + offlineMs)) return { status: 'lost' };
    return { status: 'recovering', delay, attempt: ++misses, simulated };
  }

  function settle(matchedSequence) {
    if (!current || current.finished) return;
    const { sequence, tool, confirms, value } = current;
    const verified = matchedSequence === sequence;
    if (verified && (!confirms || value === undefined)) invalid();
    current.finished = true;
    current.value = current.proof = undefined;
    return { tool, sequence, verified, value: verified ? value : undefined };
  }

  return async function step() {
    signal.throwIfAborted();
    const start = now();
    if (start >= until) return { status: 'expired' };
    if (start >= contact + offlineMs) return { status: 'lost' };
    if (current?.deadline <= start) next = poll;
    const { action, fields } = next;
    next = poll; // A missing response ALWAYS leads to a poll, never a blind write.
    if (action === 'answer') current.answers++;
    if (action === 'confirm') current.confirms++;
    const timeout = Math.min(3200, contact + offlineMs - start, until - start);
    let reply;
    try {
      reply = await send('link/' + action, { ticket, ...fields }, { timeout, signal });
    } catch (error) {
      if (error instanceof Interrupted) return interrupted();
      throw error;
    }
    signal.throwIfAborted();
    const { status, sequence, nonce, tool, matchedSequence, verified, leftMs, requestMs } = reply;
    if (['closed', 'busy', 'limited'].includes(status)) return { status };
    if (status === 'stale' && ['answer', 'confirm'].includes(action)) return interrupted();
    // Explicit, opt-in fault injection: discard an actual response, not the
    // request. The next poll has to prove what happened, just like a real gap.
    if (dropOnce && action === 'confirm' && status === 'confirmed') {
      dropOnce = false;
      return interrupted(true);
    }
    if ((action === 'allow' && status !== 'idle') || (action === 'answer' && status !== 'posted') ||
        (action === 'confirm' && !['confirmed', 'failed'].includes(status))) invalid();
    if (!Number.isSafeInteger(leftMs) || leftMs < 0 || typeof reply.listed !== 'boolean' ||
        !Number.isSafeInteger(sequence) || sequence < (current?.sequence ?? 0) || sequence > limit ||
        !Number.isSafeInteger(matchedSequence) || matchedSequence < 0 || matchedSequence > sequence ||
        !Number.isSafeInteger(verified) || verified < 0 || verified > matchedSequence ||
        Boolean(verified) !== Boolean(matchedSequence) || !validSelection(reply.tools) || reply.tools.join() !== tools.join()) invalid();
    until = Math.min(until, start + leftMs);
    if (now() >= until) return { status: 'expired' };
    if (now() >= start + offlineMs) return { status: 'lost' };
    contact = start;
    const state = { status, sequence, tool, verified, listed: reply.listed, until, contact,
      recovered: misses > 0, delay: 1250 };
    misses = 0;
    if (status === 'idle' && sequence === 0 && nonce === null && tool === null) return state;
    if (!sequence || !tools.includes(tool) || typeof nonce !== 'string' || !/^[a-f0-9]{32}$/.test(nonce)) invalid();

    if (sequence !== current?.sequence) {
      if (!['requested', 'failed'].includes(status)) invalid();
      // The next request may arrive before the tab sees the previous receipt.
      state.result = settle(matchedSequence);
      current = { sequence, nonce, tool, answers: 0, confirms: 0, deadline: Infinity };
    }
    if (current.nonce !== nonce || current.tool !== tool || (current.finished && current.stage !== status)) invalid();
    if (status === 'failed') {
      if (matchedSequence === sequence || !['cancelled', 'timeout', 'mismatch'].includes(reply.failure)) invalid();
      current.stage = status;
      settle(matchedSequence);
      state.failure = reply.failure;
      return state;
    }
    if (!phases.includes(status) || phases.indexOf(status) < phases.indexOf(current.stage)) invalid();
    current.stage = status;
    if (status === 'matched') {
      if (!verified || matchedSequence !== sequence) invalid();
      state.result = settle(matchedSequence);
      return state;
    }
    if (!Number.isSafeInteger(requestMs) || requestMs < 0 || matchedSequence === sequence) invalid();
    current.deadline = Math.min(current.deadline, start + requestMs);
    state.delay = 180;
    if (now() >= current.deadline) return state;

    // Only the authoritative pending phase permits resending the SAME payload
    // once. If both transmissions fail, poll until the original deadline.
    if (status === 'requested') {
      if (current.value === undefined) {
        current.value = generate(tool);
        state.created = true;
      }
      if (current.answers < 2) {
        state.resending = current.answers === 1;
        next = { action: 'answer', fields: { nonce, [tool]: current.value } };
      }
    } else if (!current.answers) invalid();
    if (status === 'checking' && current.confirms < 2) {
      current.proof ??= await digest(proofText(tool, await digest(ticket), nonce, current.value));
      signal.throwIfAborted();
      state.resending = current.confirms === 1;
      next = { action: 'confirm', fields: { nonce, proof: current.proof } };
    }
    if (status === 'confirmed' && !current.confirms) invalid();
    if (next !== poll) state.delay = 0;
    return state;
  };
}
