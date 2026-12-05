import { isBackdropId, type ProfileBackdropId } from '../data/profileLooks';

export const DISPLAY_NAME_MAX = 24;
export const USERNAME_MAX = 20;
export const BIO_MAX = 160;
export const STATUS_MAX = 60;
export const STATUS_DAYS = 7;
export const USERNAME_RE = /^[a-z0-9_]{3,20}$/;

/** Taklit edilmemesi gereken, uygulamanın kendi adları. */
const RESERVED = new Set(['kutucuk', 'admin', 'destek', 'support', 'moderator', 'mod', 'anonim', 'kutu']);

export function normalizeUsername(raw: string): string {
  return raw.trim().replace(/^@+/, '').toLowerCase();
}

/** Boş bırakmak serbest; doluysa kurallara uymalı. */
export function usernameProblem(raw: string): string | null {
  const value = normalizeUsername(raw);
  if (!value) return null;
  if (!USERNAME_RE.test(value)) return '3–20 karakter; yalnızca küçük harf, sayı ve alt çizgi.';
  if (RESERVED.has(value)) return 'Bu kullanıcı adı ayrılmış.';
  return null;
}

export function cleanDisplayName(raw: string): string {
  return raw.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, DISPLAY_NAME_MAX);
}

export function cleanBio(raw: string): string {
  return raw.replace(/\r\n/g, '\n').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').replace(/\n{3,}/g, '\n\n').trim().slice(0, BIO_MAX);
}

export function cleanBackdrop(value: unknown, fallback: ProfileBackdropId): ProfileBackdropId {
  return isBackdropId(value) ? value : fallback;
}

export function cleanStatusText(raw: string): string {
  return raw.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, STATUS_MAX);
}

export function cleanStatusEmoji(raw: string): string {
  return raw.replace(/[\u0000-\u001f\u007f\s]/g, '').slice(0, 8);
}

export interface StatusLike {
  statusText?: string | null;
  statusEmoji?: string | null;
  statusUntil?: string | null;
}

export interface ActiveStatus {
  text: string;
  emoji: string;
  until: string;
}

/** Durum yalnızca metni varsa ve son kullanma tarihi geçmemişse görünür. */
export function activeStatus(input: StatusLike, now = Date.now()): ActiveStatus | null {
  const text = cleanStatusText(input.statusText ?? '');
  if (!text || !input.statusUntil) return null;
  const until = Date.parse(input.statusUntil);
  if (!Number.isFinite(until) || until <= now) return null;
  return {
    text,
    emoji: cleanStatusEmoji(input.statusEmoji ?? ''),
    until: new Date(until).toISOString(),
  };
}

export function statusEndsAt(now = Date.now()): string {
  return new Date(now + STATUS_DAYS * 86400000).toISOString();
}


/** Hesap yazma/silme yetkisi için yüksek entropili, cihazda kalan anahtar. */
export function newAccountToken(): string {
  const bytes = new Uint8Array(18);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let index = 0; index < bytes.length; index += 1) {
      bytes[index] = Math.floor(Math.random() * 256);
    }
  }
  return `hesap_${Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')}`;
}
