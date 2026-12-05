export type ProfileBackdropId = 'safak' | 'deniz' | 'orman' | 'gece' | 'ates' | 'yagmur' | 'lavanta' | 'sade';

export interface ProfileBackdrop {
  id: ProfileBackdropId;
  name: string;
  hint: string;
  colors: [string, string, string];
}

/**
 * Profilin arkasındaki canlı fonlar. Fotoğraf yüklenmez; renkler cihazda
 * yavaşça kayar. Böylece profil hem kişisel hem de tamamen çevrimdışı kalır.
 */
export const PROFILE_BACKDROPS: ProfileBackdrop[] = [
  { id: 'safak', name: 'Şafak', hint: 'Sıcak bir sabah ışığı', colors: ['#f2c98a', '#b96e58', '#34202a'] },
  { id: 'deniz', name: 'Deniz', hint: 'Mavi bir ufuk', colors: ['#8ec9c8', '#417b8d', '#182c38'] },
  { id: 'orman', name: 'Orman', hint: 'Yaprakların arasından', colors: ['#9cc59a', '#4d7d63', '#14241d'] },
  { id: 'gece', name: 'Gece', hint: 'Derin bir mor sessizlik', colors: ['#a99be0', '#4d4386', '#120f24'] },
  { id: 'ates', name: 'Ateş', hint: 'Küçük bir ocak', colors: ['#e9a46b', '#b04a3d', '#291313'] },
  { id: 'yagmur', name: 'Yağmur', hint: 'Cama vuran gri mavi', colors: ['#a6c8d6', '#5b8494', '#17252b'] },
  { id: 'lavanta', name: 'Lavanta', hint: 'Akşamüstü bir tarla', colors: ['#cdb9e8', '#8767ac', '#241b33'] },
  { id: 'sade', name: 'Sade', hint: 'Yalnızca mürekkep ve ışık', colors: ['#3b3329', '#201b15', '#0b0906'] },
];

export const DEFAULT_BACKDROP: ProfileBackdropId = 'safak';

export function backdropById(id?: string | null): ProfileBackdrop {
  return PROFILE_BACKDROPS.find((backdrop) => backdrop.id === id) ?? PROFILE_BACKDROPS[0];
}

export function isBackdropId(value: unknown): value is ProfileBackdropId {
  return typeof value === 'string' && PROFILE_BACKDROPS.some((backdrop) => backdrop.id === value);
}
