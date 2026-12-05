import { toBlob } from 'html-to-image';
import { getTask } from '../data/tasks';
import { isNative, nativeShare, nativeShareImage } from './native';
import { SITE_ORIGIN } from './appInfo';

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

export type ImageShareOutcome = 'shared' | 'downloaded' | 'copied' | 'failed';

/** Bir DOM düğümünü PNG'ye çevirir. Kartpostal ve zafer kartı için kullanılır. */
export async function nodeToPngBlob(node: HTMLElement): Promise<Blob | null> {
  try {
    return await toBlob(node, {
      pixelRatio: 2,
      backgroundColor: '#08070d',
      cacheBust: true,
    });
  } catch {
    return null;
  }
}

function blobToBase64(blob: Blob): Promise<string | null> {
  return new Promise((resolve) => {
    try {
      const reader = new FileReader();
      reader.onload = () => {
        const result = typeof reader.result === 'string' ? reader.result : '';
        resolve(result.includes(',') ? result.slice(result.indexOf(',') + 1) : null);
      };
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    } catch {
      resolve(null);
    }
  });
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/**
 * Kartı görsel olarak paylaş: dosya paylaşımı destekleniyorsa paylaşım sayfası,
 * desteklenmiyorsa indirme. Görsel üretilemezse metin paylaşımına düşer.
 */
export async function shareNodeImage(
  node: HTMLElement | null,
  params: { filename: string; title: string; text: string; url?: string },
): Promise<ImageShareOutcome> {
  const blob = node ? await nodeToPngBlob(node) : null;
  if (!blob) {
    const outcome = await shareOrCopy(params);
    return outcome === 'copied' ? 'copied' : outcome === 'share' ? 'shared' : 'failed';
  }
  if (isNative()) {
    const base64 = await blobToBase64(blob);
    if (base64 && (await nativeShareImage(base64, params.filename, params.title))) return 'shared';
  }
  const file = new File([blob], params.filename, { type: 'image/png' });
  try {
    if (typeof navigator !== 'undefined' && navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: params.title, text: params.text });
      return 'shared';
    }
  } catch {
    // Kullanıcı paylaşım penceresini kapatmış olabilir; indirmeye düşmüyoruz.
    return 'failed';
  }
  downloadBlob(blob, params.filename);
  return 'downloaded';
}

/** Paylaşılabilir profil adresi; native uygulamada web köprüsüne yönlendirir. */
export function profileLink(username: string): string {
  const handle = username.trim().replace(/^@+/, '').toLowerCase();
  const path = `/u/${encodeURIComponent(handle)}`;
  if (typeof window === 'undefined') return path;
  if (isNative()) return `${SITE_ORIGIN}${path}`;
  return `${window.location.origin}${path}`;
}
