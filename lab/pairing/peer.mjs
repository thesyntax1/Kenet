// Private fork entry point. Signed data enters only through stdin (one bounded
// frame + EOF). Pairing and the local decision never come from that stream.
import { on } from 'node:events';
import { ensure } from '../../core/contract.mjs';
import { companion, maxBytes, requester } from './protocol.mjs';

async function input() {
  let text = '';
  for await (const chunk of process.stdin) {
    ensure(text.length + chunk.length <= maxBytes, 'invalid');
    text += chunk.toString('latin1'); // The only permitted encoding is canonical ASCII.
  }
  return text;
}

function post(message) {
  return new Promise((resolve, reject) => process.send(message, error => error ? reject(error) : resolve()));
}

async function run(role) {
  ensure(process.send && process.argv.length === 3 && ['requester', 'companion'].includes(role), 'invalid');
  const controls = on(process, 'message', { close: ['disconnect'] });
  async function control() {
    const { value, done } = await controls.next();
    ensure(!done, 'closed');
    return value[0];
  }
  const device = role === 'companion';
  const side = device ? companion((await import('./atlas.mjs')).readAtlas) : requester();
  const stop = () => { side.cancel(); process.stdin.destroy(); };
  process.once('disconnect', stop);
  try {
    await post({ type: 'key', key: side.key });
    side.pin(await control());
    if (device) {
      const preview = side.review(await input());
      await post({ type: 'review', ...preview });
      const frame = await side.approve(await control());
      await post({ type: 'receipt', frame });
    } else {
      await post({ type: 'request', frame: side.issue() });
      const result = side.accept(await input());
      await post({ type: 'verified', result });
    }
  } finally {
    stop();
    await controls.return();
  }
}

try { await run(process.argv[2]); }
catch { process.exitCode = 1; } // Do not forward raw errors, frames or paths.
finally { if (process.connected) process.disconnect(); }
