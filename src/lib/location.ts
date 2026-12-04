import { Geolocation } from '@capacitor/geolocation';

/**
 * 0.16.0 · Cihazda kalan konum.
 *
 * Tek yaptığımız: "ev" noktasını bu oturum için bellekte tutmak ve o noktadan
 * uzaklaşıp uzaklaşmadığını hesaplamak. Koordinatlar hiçbir yere yazılmaz,
 * sunucuya gönderilmez; sekme kapanınca bellekten silinir.
 */
export type LocationOutcome =
  | { ok: true; outside: boolean; distance: number }
  | { ok: false; message: string };

export const HOME_RADIUS_M = 350;

let homeAnchor: { lat: number; lng: number } | null = null;

export function hasHomeAnchor(): boolean {
  return homeAnchor !== null;
}

export function clearHomeAnchor(): void {
  homeAnchor = null;
}

async function position(): Promise<{ lat: number; lng: number }> {
  try {
    const permission = await Geolocation.checkPermissions();
    if (permission.location !== 'granted') {
      const requested = await Geolocation.requestPermissions({ permissions: ['location'] });
      if (requested.location !== 'granted') {
        throw new Error('Konum izni verilmedi. Dilersen elle "evdeyim/dışarıdayım" seçebilirsin.');
      }
    }
    const result = await Geolocation.getCurrentPosition({
      enableHighAccuracy: false,
      timeout: 12000,
      maximumAge: 60000,
    });
    return { lat: result.coords.latitude, lng: result.coords.longitude };
  } catch (error) {
    const message = error instanceof Error && error.message.includes('izin')
      ? error.message
      : 'Konum alınamadı. Kapalıysa elle seçim her zaman çalışır.';
    throw new Error(message);
  }
}

/** Evdeyken çağrılır; nokta yalnızca bu oturumun belleğinde kalır. */
export async function markHomeHere(): Promise<{ ok: boolean; message: string }> {
  try {
    const point = await position();
    homeAnchor = point;
    return { ok: true, message: 'Ev noktası bu oturum için işaretlendi. Uygulamayı kapatınca silinir.' };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : 'Ev noktası işaretlenemedi.' };
  }
}

function distanceMeters(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371000;
  const toRad = (value: number) => (value * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.min(1, Math.sqrt(h))));
}

/** Ev noktası yoksa önce evdeyken işaretleme ister. */
export async function checkOutside(): Promise<LocationOutcome> {
  if (!homeAnchor) {
    return { ok: false, message: 'Önce evdeyken “Evimi işaretle”ye dokun. Konum yalnızca bu oturumda tutulur.' };
  }
  try {
    const point = await position();
    const distance = distanceMeters(homeAnchor, point);
    return { ok: true, outside: distance > HOME_RADIUS_M, distance };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : 'Konum kontrol edilemedi.' };
  }
}

export function locationPreferenceLabel(outside: boolean | null): string {
  if (outside === true) return 'dışarıda';
  if (outside === false) return 'evde';
  return 'belirsiz';
}
