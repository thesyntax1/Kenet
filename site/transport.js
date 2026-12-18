// Only network failures, timeouts and temporary server errors may lead to a
// status check. Invalid JSON, denied requests and protocol errors fail closed.
export class Interrupted extends Error {}

export async function post(action, data, { timeout = 12_000, keepalive = false, signal } = {}) {
  const ctrl = new AbortController();
  const cancel = () => ctrl.abort();
  if (signal?.aborted) throw signal.reason;
  signal?.addEventListener('abort', cancel, { once: true });
  const timer = setTimeout(cancel, timeout);
  let response, text;
  try {
    response = await fetch('/api/' + action, {
      method: 'POST', keepalive, cache: 'no-store', mode: 'same-origin', signal: ctrl.signal,
      headers: { 'Content-Type': 'application/json', 'X-Kenet-Test': '1' },
      body: JSON.stringify(data)
    });
    text = await response.text();
  } catch {
    if (signal?.aborted) throw signal.reason;
    throw new Interrupted();
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', cancel);
  }
  if ([408, 500, 502, 503, 504].includes(response.status)) throw new Interrupted();
  const payload = JSON.parse(text);
  if (response.status === 409 && ['busy', 'stale', 'replay'].includes(payload.status)) return payload;
  if (response.status === 429 && payload.status === 'limited') return payload;
  if (response.status !== 200 || !payload.status) throw new Error('Geçersiz sunucu yanıtı.');
  return payload;
}
