import { normalizeUsername, USERNAME_RE } from './account';

/**
 * Android kısayolları, widget ve paylaşılan `kutucuk://...` adreslerini
 * uygulama rotalarına çevirir. Bilinmeyen hedefler ana kutuya döner.
 */
const KNOWN_ROUTES = new Set([
  'meydan',
  'gunluk',
  'takvim',
  'sosyal',
  'profil',
  'profil-karti',
  'magaza',
  'rozetler',
  'yil',
  'ozet',
  'ayarlar',
  'hesap',
  'koleksiyon',
  'muze',
  'premium',
  'kitap',
  'nefes',
  'yolculuk',
  'analiz',
  'anilar',
  'arkadaslar',
  'klan',
  'kesfet',
  'ritual',
  'gorev',
  'saglik',
  'hikaye',
  'yollar',
  'haftalik',
  'odak',
  'kartlar',
  'kapsul',
  'bahce',
  'bingo',
  'sakin-ses',
  'fener',
]);

export function routeForUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const match = /^kutucuk:\/\/([^?#]*)/i.exec(url.trim());
  if (!match) return null;
  const segments = (match[1] ?? '')
    .split('/')
    .map((part) => part.trim())
    .filter(Boolean);
  if (!segments.length) return '/';
  const first = segments[0].toLowerCase();
  if (first === 'bugun' || first === 'bugün') return '/';

  if (first === 'u') {
    if (segments.length !== 2) return '/';
    const handle = normalizeUsername(segments[1]);
    return USERNAME_RE.test(handle) ? `/u/${handle}` : '/';
  }

  if (first === 'yol') {
    const id = segments[1]?.toLowerCase() ?? '';
    return /^[a-z0-9-]{2,40}$/.test(id) ? `/yol/${id}` : '/yollar';
  }

  return KNOWN_ROUTES.has(first) ? `/${first}` : '/';
}
