import { fork } from 'node:child_process';
import { hash } from 'node:crypto';
import { on } from 'node:events';
import { mkdirSync, mkdtempSync, readdirSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { ensure } from '../../core/contract.mjs';
import { lifetime, maxBytes, project, route, summary } from './protocol.mjs';

const [major, minor] = process.versions.node.split('.').map(Number);
export const supported = major > 24 || (major === 24 && minor >= 2);

// Trusted test operator, not an Arena connector. The two peers have separate
// temporary directories and private keys. No user catalogue or inherited secrets.
function launch(role, root, signal) {
  const cwd = join(root, role);
  mkdirSync(cwd, { mode: 0o700 });
  const env = { PATH: dirname(process.execPath), TEMP: cwd, TMP: cwd, TMPDIR: cwd };
  if (process.platform === 'win32') Object.assign(env, { SystemRoot: process.env.SystemRoot, WINDIR: process.env.WINDIR });
  const child = fork(new URL('./peer.mjs', import.meta.url), [role], {
    cwd, env, execArgv: ['--no-global-search-paths'], stdio: ['pipe', 'ignore', 'ignore', 'ipc'], windowsHide: true
  });
  const messages = on(child, 'message', { close: ['disconnect', 'exit'], signal });
  const exited = new Promise(resolve => {
    child.once('exit', resolve);
    child.on('error', () => { if (!child.pid) resolve(null); });
  });
  child.stdin.on('error', () => child.stdin.destroy());
  return {
    async take(type) {
      const { done, value } = await messages.next();
      ensure(!done && value[0]?.type === type, 'unverified');
      return value[0];
    },
    control(value) {
      return new Promise((resolve, reject) => child.send(value, error => error ? reject(error) : resolve()));
    },
    deliver(frame) {
      ensure(typeof frame === 'string' && Buffer.byteLength(frame) <= maxBytes, 'invalid');
      child.stdin.end(frame);
    },
    async finish() {
      ensure(await exited === 0 && readdirSync(cwd).length === 0, 'unverified');
    },
    async stop() {
      child.stdin.destroy();
      if (child.connected) child.disconnect(); // Also abort any pending Core read.
      const fallback = setTimeout(() => child.kill('SIGKILL'), 6000);
      try { await exited; } finally { clearTimeout(fallback); await messages.return(); }
    }
  };
}

// A stalled confirmation callback or child exit must not outlive the trial.
async function bounded(signal, start) {
  signal.throwIfAborted();
  const stopped = Promise.withResolvers();
  const abort = () => stopped.reject(signal.reason);
  signal.addEventListener('abort', abort, { once: true });
  try {
    const value = await Promise.race([stopped.promise, Promise.resolve().then(start)]);
    signal.throwIfAborted();
    return value;
  } finally { signal.removeEventListener('abort', abort); }
}

export async function trial(decide, cancel) {
  ensure(supported, 'runtime');
  const deadline = AbortSignal.timeout(lifetime + 10_000);
  const signal = cancel ? AbortSignal.any([cancel, deadline]) : deadline;
  signal.throwIfAborted();
  const root = mkdtempSync(join(realpathSync(tmpdir()), 'kenet-pair-'));
  const peers = [];
  try {
    peers.push(launch('requester', root, signal));
    peers.push(launch('companion', root, signal));
    const [caller, device] = peers;
    const [a, b] = await Promise.all(peers.map(peer => peer.take('key')));
    await Promise.all([caller.control(b.key), device.control(a.key)]);
    const { frame } = await caller.take('request');
    device.deliver(frame);
    const preview = await device.take('review');
    ensure(preview.project === project && preview.route === route, 'unverified');
    const decision = AbortSignal.any([signal, AbortSignal.timeout(preview.ttl)]);
    // Display reference only. Neither this short prefix nor the browser's
    // separate confirmation token is the companion's approval ticket.
    const reference = hash('sha256', frame).slice(0, 8).toUpperCase();
    const approved = await bounded(decision, () => decide({ route, project }, decision, { reference, ttl: preview.ttl }));
    if (approved !== true) return { status: 'declined' };
    await device.control(preview.ticket);
    caller.deliver((await device.take('receipt')).frame);
    const { result } = await caller.take('verified');
    await bounded(signal, () => Promise.all(peers.map(peer => peer.finish())));
    const parsed = summary.safeParse(result);
    ensure(parsed.success, 'unverified');
    return { status: 'verified', ...parsed.data };
  } finally {
    try { await Promise.all(peers.map(peer => peer.stop())); }
    finally { rmSync(root, { recursive: true, force: true, maxRetries: 3, retryDelay: 30 }); }
  }
}
