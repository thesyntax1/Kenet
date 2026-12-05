/** Tek kaynak: sürüm bilgisi. `package.json` ile elle senkron tutulur. */
export const APP_VERSION = '0.23.0';
export const APP_CODENAME = 'Kutu';
export const APP_BUILD = '2026.12.03';
export const SUPPORT_EMAIL = 'merhaba@kutucuk.app';

export const isDevBuild = (): boolean => {
  try {
    return Boolean(import.meta.env.DEV);
  } catch {
    return false;
  }
};
