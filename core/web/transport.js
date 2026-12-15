export const desktop = false;

export async function request({ action, owner, route, revision, operation }, leaving = false) {
  const headers = { 'X-Kenet-Core': owner };
  if (revision) headers['X-Kenet-Revision'] = revision;
  if (operation) headers['X-Kenet-Operation'] = operation;
  const response = await fetch(`/api/${action}` + (route ? `/${route}` : ''), {
    method: action === 'durum' ? 'GET' : 'POST', headers, keepalive: leaving,
    signal: AbortSignal.timeout(action === 'tara' ? 24_000 : 14_000)
  });
  if (leaving) return;
  const result = await response.json();
  if (!response.ok && !result?.error) throw Error();
  return result;
}
