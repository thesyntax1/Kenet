import { afterEach, describe, expect, it } from 'vitest';
import {
  dismissUpdate,
  fetchLatestRelease,
  formatBytes,
  isNewerVersion,
  isUpdateDismissed,
  parseLatestRelease,
  versionParts,
} from './lib/releases';

const payload = {
  tag_name: 'android-v0.28.0',
  name: 'Kutucuk android-v0.28.0',
  html_url: 'https://github.com/thesyntax1/Kutucuk/releases/tag/android-v0.28.0',
  published_at: '2026-12-10T10:00:00Z',
  assets: [
    { name: 'kutucuk-0.28.0-debug.apk', browser_download_url: 'https://github.com/thesyntax1/Kutucuk/releases/download/android-v0.28.0/kutucuk-0.28.0-debug.apk', size: 9_818_185 },
    { name: 'SHA256SUMS.txt', browser_download_url: 'https://github.com/thesyntax1/Kutucuk/releases/download/android-v0.28.0/SHA256SUMS.txt', size: 101 },
  ],
};

describe('güncelleme kaynağı', () => {
  afterEach(() => localStorage.clear());

  it('sürümleri sayısal karşılaştırır', () => {
    expect(versionParts('android-v0.28.1')).toEqual([0, 28, 1]);
    expect(isNewerVersion('0.28.0', '0.27.0')).toBe(true);
    expect(isNewerVersion('0.27.10', '0.27.9')).toBe(true);
    expect(isNewerVersion('0.27.0', '0.27.0')).toBe(false);
    expect(isNewerVersion('bozuk', '0.27.0')).toBe(false);
  });

  it('GitHub yayınından APK bilgisini seçer', () => {
    const release = parseLatestRelease(payload);
    expect(release).toMatchObject({
      version: '0.28.0',
      tag: 'android-v0.28.0',
      apkName: 'kutucuk-0.28.0-debug.apk',
      apkSize: 9_818_185,
    });
    expect(release?.apkUrl).toMatch(/\.apk$/);
    expect(release?.pageUrl).toContain('/releases/tag/');
    expect(parseLatestRelease({ tag_name: 'yok' })).toBeNull();
    expect(parseLatestRelease(null)).toBeNull();
  });

  it('güvenli olmayan APK adresini yok sayar', () => {
    const release = parseLatestRelease({
      ...payload,
      assets: [{ name: 'kutucuk.apk', browser_download_url: 'javascript:alert(1)', size: 1 }],
    });
    expect(release?.apkUrl).toBeNull();
    expect(release?.pageUrl).toContain('github.com');
  });

  it('başarısız ağ isteğinde son önbelleği kullanır', async () => {
    const okFetch = (async () => ({ ok: true, json: async () => payload })) as unknown as typeof fetch;
    expect((await fetchLatestRelease({ force: true, fetcher: okFetch }))?.version).toBe('0.28.0');
    const failFetch = (async () => {
      throw new Error('çevrimdışı');
    }) as unknown as typeof fetch;
    expect((await fetchLatestRelease({ force: true, fetcher: failFetch }))?.version).toBe('0.28.0');
  });

  it('boyutu ve erteleme bilgisini saklar', () => {
    expect(formatBytes(9_818_185)).toBe('9,8 MB');
    expect(formatBytes(0)).toBe('');
    expect(isUpdateDismissed('0.28.0')).toBe(false);
    dismissUpdate('0.28.0');
    expect(isUpdateDismissed('0.28.0')).toBe(true);
    expect(isUpdateDismissed('0.29.0')).toBe(false);
  });
});
