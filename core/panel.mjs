import { codeOf, validOwner } from './contract.mjs';

export function limiter(max) {
  const times = [];
  return () => {
    const now = performance.now();
    while (times.length && now - times[0] >= 60_000) times.shift();
    if (times.length >= max) return false;
    times.push(now);
    return true;
  };
}

// One operator interface for HTTP and the desktop's private pipe. The transport
// validates its own inputs; neither gets a second set of grants or quotas.
export function createPanel(core) {
  const scan = limiter(6), start = limiter(60);
  return async function dispatch({ action, owner, route, revision, operation, signal }) {
    if (!validOwner(owner)) return { error: 'forbidden' };
    // Removal and heartbeat must not wait for a pending read or a rate limit.
    if ((action === 'tara' && !scan()) || (['izin', 'cagir'].includes(action) && !start())) {
      return { error: 'rate', state: core.view(owner) };
    }
    try {
      let report;
      switch (action) {
        case 'durum': core.heartbeat(owner); break;
        case 'tara': await core.scan(owner); break;
        case 'kapat': core.release(owner); break;
        case 'izin': case 'kaldir': core.setAccess(owner, revision, route, action === 'izin'); break;
        case 'cagir': report = await core.fromPanel(owner, { route, revision, operation, signal }); break;
        default: return { error: 'invalid' };
      }
      return { state: core.view(owner), report };
    } catch (error) {
      return { error: codeOf(error), state: core.view(owner) };
    }
  };
}
