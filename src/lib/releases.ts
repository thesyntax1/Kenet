import { APP_VERSION } from './appInfo';

/**
 * Uygulama içi güncelleme ve web indirme kartı aynı kaynağı kullanır:
 * GitHub'daki en son yayın. Ağ yoksa son başarılı yanıt cihazda kalır.
 */
export const GITHUB_REPO = 'thesyntax1/Kutucuk';
export const RELEASES_PAGE = `https://github.com/${GITHUB_REPO}/releases/latest`;
export const LATEST_RELEASE_API = `https://api.github.com/repos/${GITHUB_REPO}/releases/latest`;
export const RELEASE_CACHE_KEY = 'kutucuk-latest-release';
export const UPDATE_DISMISS_KEY = 'kutucuk-update-dismissed';
export const RELEASE_CACHE_MS = 6 * 60 * 60 * 1000;

export interface ReleaseInfo {
  version: string;
  tag: string;
  name: string;
  publishedAt: string;
  pageUrl: string;
  apkUrl: string | null;
  apkName: string | null;
  apkSize: number;
}

interface GitHubAsset {
  name?: unknown;
  browser_download_url?: unknown;
  size?: unknown;
}

interface GitHubRelease {
  tag_name?: unknown;
  name?: unknown;
  html_url?: unknown;
  published_at?: unknown;
  assets?: unknown;
}

export function versionParts(value: string): [number, number, number] | null {
  const match = /(\d+)\.(\d+)\.(\d+)/.exec(value.trim());
  if (!match) return null;
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

/** Semver karşılaştırması; geçersiz sürümde güncelleme önermeyiz. */
export function isNewerVersion(candidate: string, current: string = APP_VERSION): boolean {
  const next = versionParts(candidate);
  const now = versionParts(current);
  if (!next || !now) return false;
  for (let index = 0; index < 3; index += 1) {
    if (next[index] !== now[index]) return next[index] > now[index];
  }
  return false;
}

function httpsUrl(value: unknown): string | null {
  if (typeof value !== 'string' || !/^https:\/\//i.test(value)) return null;
  try {
    return new URL(value).toString();
  } catch {
    return null;
  }
}

function chooseApk(assets: GitHubAsset[], version: string): { url: string; name: string; size: number } | null {
  const apks = assets
    .map((asset) => {
      const name = typeof asset.name === 'string' ? asset.name : '';
      const url = httpsUrl(asset.browser_download_url);
      if (!url || !/\.apk$/i.test(name)) return null;
      return {
        url,
        name,
        size: typeof asset.size === 'number' && Number.isFinite(asset.size) ? Math.max(0, asset.size) : 0,
      };
    })
    .filter((asset): asset is { url: string; name: string; size: number } => Boolean(asset));
  return apks.find((asset) => asset.name.includes(version)) ?? apks[0] ?? null;
}

/** GitHub yanıtını güvenli, küçük bir sürüm özetine çevirir. */
export function parseLatestRelease(input: unknown): ReleaseInfo | null {
  if (!input || typeof input !== 'object') return null;
  const raw = input as GitHubRelease;
  if (typeof raw.tag_name !== 'string') return null;
  const version = versionParts(raw.tag_name);
  if (!version) return null;
  const normalized = version.join('.');
  const assets = Array.isArray(raw.assets) ? (raw.assets as GitHubAsset[]) : [];
  const apk = chooseApk(assets, normalized);
  const page = httpsUrl(raw.html_url) ?? `https://github.com/${GITHUB_REPO}/releases/tag/${encodeURIComponent(raw.tag_name)}`;
  return {
    version: normalized,
    tag: raw.tag_name,
    name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : `Kutucuk ${normalized}`,
    publishedAt: typeof raw.published_at === 'string' ? raw.published_at : '',
    pageUrl: page,
    apkUrl: apk?.url ?? null,
    apkName: apk?.name ?? null,
    apkSize: apk?.size ?? 0,
  };
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '';
  const mb = bytes / 1_000_000;
  if (mb >= 1) return `${mb.toLocaleString('tr-TR', { maximumFractionDigits: 1 })} MB`;
  return `${Math.max(1, Math.round(bytes / 1000))} KB`;
}

interface CachedRelease {
  at: number;
  release: ReleaseInfo;
}

function readCache(): CachedRelease | null {
  try {
    const raw = localStorage.getItem(RELEASE_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedRelease;
    if (!parsed || typeof parsed.at !== 'number' || !parsed.release) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeCache(release: ReleaseInfo): void {
  try {
    localStorage.setItem(RELEASE_CACHE_KEY, JSON.stringify({ at: Date.now(), release }));
  } catch {
    /* depolama kapalıysa sessizce geç */
  }
}

/** Son sürümü getirir; hata/çevrimdışı durumda son önbelleği döndürür. */
export async function fetchLatestRelease(
  options: { force?: boolean; fetcher?: typeof fetch } = {},
): Promise<ReleaseInfo | null> {
  const cached = readCache();
  if (!options.force && cached && Date.now() - cached.at < RELEASE_CACHE_MS) return cached.release;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return cached?.release ?? null;
  const fetcher = options.fetcher ?? (typeof fetch === 'function' ? fetch : null);
  if (!fetcher) return cached?.release ?? null;
  // Birim testleri gerçek GitHub'a çıkmasın; ağ davranışı açık fetcher ile test edilir.
  if (!options.fetcher && import.meta.env.MODE === 'test') return cached?.release ?? null;

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), 8000) : null;
  try {
    const response = await fetcher(LATEST_RELEASE_API, {
      headers: { Accept: 'application/vnd.github+json' },
      signal: controller?.signal,
    });
    if (!response.ok) return cached?.release ?? null;
    const payload: unknown = await response.json();
    const release = parseLatestRelease(payload);
    if (release) writeCache(release);
    return release ?? cached?.release ?? null;
  } catch {
    return cached?.release ?? null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export function isUpdateDismissed(version: string): boolean {
  try {
    return localStorage.getItem(UPDATE_DISMISS_KEY) === version;
  } catch {
    return false;
  }
}

export function dismissUpdate(version: string): void {
  try {
    localStorage.setItem(UPDATE_DISMISS_KEY, version);
  } catch {
    /* yoksay */
  }
}
