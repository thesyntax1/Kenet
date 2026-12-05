import { APP_VERSION } from './appInfo';
import { useGame } from '../store/useGame';
import type { AppState } from '../types';

/** Buluta giden tam durum. Günlük yazıları ve geçici UI durumu asla gitmez. */
export function cloudSnapshot(): Partial<AppState> {
  const state = useGame.getState();
  const { toast, lastResult, journal, ...rest } = state;
  void toast;
  void lastResult;
  void journal;
  // Medya dosyaları buluta gitmez; geri yüklenen kayıtlar fotoğraf/ses varmış gibi görünmesin.
  const completions = state.completions.map((completion) => ({
    ...completion,
    hasPhoto: false,
    hasAudio: false,
  }));
  return { ...rest, completions, appVersion: APP_VERSION } as Partial<AppState> & { appVersion: string };
}

/**
 * Yerelde veri varken hesapta da yedek varsa otomatik yazmayı durdurur.
 * Kullanıcı bilinçli olarak "Şimdi yedekle" veya "Buluttan yükle" seçene kadar
 * eski bulut yedeği ezilmez.
 */
const BLOCK_KEY = 'kutucuk-cloud-autosave-blocked';
let autosaveBlocked = (() => {
  try {
    return localStorage.getItem(BLOCK_KEY) === '1';
  } catch {
    return false;
  }
})();

export function blockCloudAutosave(value: boolean): void {
  autosaveBlocked = value;
  try {
    if (value) localStorage.setItem(BLOCK_KEY, '1');
    else localStorage.removeItem(BLOCK_KEY);
  } catch {
    // Depolama kapalıysa yalnızca bu oturum için geçerli olur.
  }
}

export function cloudAutosaveAllowed(): boolean {
  return !autosaveBlocked;
}
