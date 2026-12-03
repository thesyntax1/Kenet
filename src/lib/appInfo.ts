/** Tek kaynak: sürüm bilgisi. `package.json` ile elle senkron tutulur. */
export const APP_VERSION = '0.9.2';
export const APP_CODENAME = 'Kutu';
export const APP_BUILD = '2026.12.3';
export const SUPPORT_EMAIL = 'merhaba@kutucuk.app';

export const isDevBuild = (): boolean => {
  try {
    return Boolean(import.meta.env.DEV);
  } catch {
    return false;
  }
};
