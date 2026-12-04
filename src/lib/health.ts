import { Capacitor, registerPlugin } from '@capacitor/core';

export interface HealthReading {
  steps: number;
  sleepMinutes: number;
  syncedAt: string;
}

interface HealthPlugin {
  available(): Promise<{ available: boolean; reason?: string }>;
  connect(): Promise<{ granted: boolean }>;
  readToday(): Promise<HealthReading>;
}

const HealthNative = registerPlugin<HealthPlugin>('Health');

/** Health Connect yalnızca Android uygulamasında gerçek veri okur. */
export function healthPlatformSupported(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export async function healthAvailable(): Promise<{ available: boolean; reason?: string }> {
  if (!healthPlatformSupported()) {
    return { available: false, reason: 'Health Connect yalnızca Android uygulamasında çalışır.' };
  }
  try {
    return await HealthNative.available();
  } catch {
    return { available: false, reason: 'Health Connect bu cihazda bulunamadı.' };
  }
}

export async function connectHealth(): Promise<{ ok: boolean; message: string }> {
  if (!healthPlatformSupported()) {
    return { ok: false, message: 'Bu özellik Android uygulamasında çalışır.' };
  }
  try {
    const result = await HealthNative.connect();
    return result.granted
      ? { ok: true, message: 'Health Connect bağlandı. Adım ve uyku verisi cihazında okunur.' }
      : { ok: false, message: 'Sağlık izni verilmedi. İstediğin zaman tekrar deneyebilirsin.' };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error && error.message ? error.message : 'Health Connect bağlanamadı.',
    };
  }
}

export async function readHealthToday(): Promise<{ ok: true; reading: HealthReading } | { ok: false; message: string }> {
  if (!healthPlatformSupported()) {
    return { ok: false, message: 'Bu özellik Android uygulamasında çalışır.' };
  }
  try {
    const reading = await HealthNative.readToday();
    return { ok: true, reading };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error && error.message ? error.message : 'Sağlık verisi okunamadı.',
    };
  }
}
