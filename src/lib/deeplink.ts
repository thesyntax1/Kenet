/**
 * Android kısayolları ve widget gibi yerel girişlerden gelen
 * `kutucuk://...` adreslerini uygulama rotasına çevirir.
 */
const KNOWN_ROUTES = new Set([
  'meydan',
  'gunluk',
  'takvim',
  'sosyal',
  'profil',
  'magaza',
  'rozetler',
  'yil',
  'ozet',
  'ayarlar',
  'koleksiyon',
  'nefes',
  'yolculuk',
  'analiz',
  'anilar',
  'arkadaslar',
  'klan',
  'kesfet',
  'ritual',
  'gorev',
]);

export function routeForUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const match = /^kutucuk:\/\/([a-z0-9-]*)/i.exec(url.trim());
  if (!match) return null;
  const key = (match[1] ?? '').toLowerCase().replace(/\/+$/, '');
  if (!key || key === 'bugun' || key === 'bugün') return '/';
  return KNOWN_ROUTES.has(key) ? `/${key}` : '/';
}
