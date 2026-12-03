import { getTask } from '../data/tasks';
import { nativeShare } from './native';

export interface FriendPayload {
  taskId: string;
  from: string;
  note?: string;
}

function b64encode(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  bytes.forEach((b) => (binary += String.fromCharCode(b)));
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function b64decode(input: string): string {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(padded + '==='.slice((padded.length + 3) % 4));
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export function encodeFriendLink(payload: FriendPayload): string {
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}?arkadas=${b64encode(JSON.stringify(payload))}`;
}

export function decodeFriendLink(value: string): FriendPayload | null {
  try {
    const decoded = JSON.parse(b64decode(value)) as FriendPayload;
    if (!decoded.taskId || !getTask(decoded.taskId)) return null;
    return decoded;
  } catch {
    return null;
  }
}

export function readFriendPayload(): FriendPayload | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const raw = params.get('arkadas');
  if (!raw) return null;
  return decodeFriendLink(raw);
}

export function clearFriendPayload(): void {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  url.searchParams.delete('arkadas');
  window.history.replaceState({}, '', url.toString());
}

export async function shareOrCopy(params: { title: string; text: string; url?: string }): Promise<'share' | 'copied' | 'failed'> {
  try {
    if (await nativeShare(params)) return 'share';
    if (navigator.share) {
      await navigator.share(params);
      return 'share';
    }
    const payload = params.url ? `${params.text} ${params.url}` : params.text;
    await navigator.clipboard.writeText(payload);
    return 'copied';
  } catch {
    return 'failed';
  }
}

export function copyText(text: string): Promise<boolean> {
  try {
    return navigator.clipboard.writeText(text).then(
      () => true,
      () => false,
    );
  } catch {
    return Promise.resolve(false);
  }
}

export function shareTextForTask(text: string): string {
  return `Kutucuk’ta bugünkü görevim: “${text}”. Küçük bir cesaret, gerçek bir gün.`;
}
