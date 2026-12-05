/** Tek kaynak: sürüm bilgisi. `package.json` ile elle senkron tutulur. */
export const APP_VERSION = '0.29.0';
export const APP_CODENAME = 'Kutu';
export const APP_BUILD = '2026.12.03';
export const SITE_HOST = 'kutucuk.app';
export const PUBLIC_SITE_URL = (import.meta.env.VITE_PUBLIC_SITE_URL as string | undefined) ?? 'https://kutucuk-eight.vercel.app';
export const SITE_ORIGIN = `https://${SITE_HOST}`;
export const SUPPORT_EMAIL = `merhaba@${SITE_HOST}`;

export const isDevBuild = (): boolean => {
  try {
    return Boolean(import.meta.env.DEV);
  } catch {
    return false;
  }
};
