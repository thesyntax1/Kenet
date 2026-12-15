import { randomBytes, randomInt } from 'node:crypto';
import { ensure } from '../../core/contract.mjs';
import { examine } from '../../core/executor.mjs';
import { Core } from '../../core/manager.mjs';
import { sampleProject } from '../../core/profiles.mjs';
import { project, route } from './protocol.mjs';

// This isolated Core is created only after local approval. No application
// catalogue, personal connections, shared grants or caller-selected arguments.
export async function readAtlas({ operation, signal, check }) {
  check();
  const core = new Core({
    sources: [sampleProject('atlas', project, randomInt(1, 100))],
    inspect(source, options) {
      if (!options.entry) return examine(source, options);
      return examine(source, {
        ...options,
        authorize() {
          check(); // Last possible moment before tools/call, after discovery.
          options.authorize();
        }
      });
    }
  });
  const owner = randomBytes(24).toString('hex');
  const stop = () => core.close();
  signal.addEventListener('abort', stop, { once: true });
  try {
    await core.scan();
    check();
    core.setAccess(owner, core.scope().revision, route, true);
    const result = await core.fromPanel(owner, { route, operation, revision: core.scope().revision, signal });
    check();
    ensure(core.view(owner).used === 1, 'unverified');
    return result;
  } finally {
    signal.removeEventListener('abort', stop);
    stop(); // Release the grant before the companion can sign the result.
  }
}
