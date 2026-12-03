import { CLOUD_ENABLED } from './supabase';
import { APP_BUILD, APP_VERSION } from './appInfo';
import { isNative, platformName } from './native';

const ERROR_KEY = 'kutucuk-errors-v1';
const MAX_ERRORS = 25;

export interface ErrorRecord {
  at: string;
  scope: string;
  message: string;
  stack?: string;
}

export interface DiagnosticsReport {
  version: string;
  build: string;
  platform: string;
  native: boolean;
  language: string;
  screen: string;
  online: boolean;
  cloud: boolean;
  storageKB: number;
  counts: { completions: number; days: number; badges: number; favorites: number };
  streak: number;
  errors: ErrorRecord[];
  generatedAt: string;
}

function readRaw(): ErrorRecord[] {
  try {
    const raw = localStorage.getItem(ERROR_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ErrorRecord[]) : [];
  } catch {
    return [];
  }
}

export function logError(scope: string, error: unknown): void {
  const record: ErrorRecord = {
    at: new Date().toISOString(),
    scope,
    message: error instanceof Error ? error.message : String(error).slice(0, 300),
    stack: error instanceof Error ? error.stack?.slice(0, 1200) : undefined,
  };
  try {
    const next = [record, ...readRaw()].slice(0, MAX_ERRORS);
    localStorage.setItem(ERROR_KEY, JSON.stringify(next));
  } catch {
    /* depolama dolu olabilir; telemetri asla uygulamayı durdurmaz */
  }
}

export function readErrors(): ErrorRecord[] {
  return readRaw();
}

export function clearErrors(): void {
  try {
    localStorage.removeItem(ERROR_KEY);
  } catch {
    /* yoksay */
  }
}

function storageKB(): number {
  try {
    let bytes = 0;
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (!key) continue;
      bytes += key.length + (localStorage.getItem(key)?.length ?? 0);
    }
    return Math.round((bytes / 1024) * 10) / 10;
  } catch {
    return 0;
  }
}

/**
 * Cihazda kalan, paylaşılabilir tanılama raporu. Hiçbir kişisel içerik
 * (görev metni, not, fotoğraf) içermez; yalnızca sayaçlar ve sürüm bilgisi.
 */
export function collectDiagnostics(state: {
  completions: unknown[];
  days: Record<string, unknown>;
  badges: Record<string, string>;
  favorites: string[];
  streak: { current: number };
}): DiagnosticsReport {
  return {
    version: APP_VERSION,
    build: APP_BUILD,
    platform: platformName(),
    native: isNative(),
    language: typeof navigator !== 'undefined' ? navigator.language : 'tr',
    screen: typeof window !== 'undefined' ? window.location.pathname : '/',
    online: typeof navigator !== 'undefined' ? navigator.onLine : true,
    cloud: CLOUD_ENABLED,
    storageKB: storageKB(),
    counts: {
      completions: state.completions.length,
      days: Object.keys(state.days).length,
      badges: Object.keys(state.badges).length,
      favorites: state.favorites.length,
    },
    streak: state.streak.current,
    errors: readErrors().slice(0, 5),
    generatedAt: new Date().toISOString(),
  };
}

export function diagnosticsText(report: DiagnosticsReport): string {
  const lines = [
    'Kutucuk tanılama raporu',
    `sürüm: ${report.version} (${report.build})`,
    `platform: ${report.platform}${report.native ? ' · yerel' : ' · web'}`,
    `ekran: ${report.screen}`,
    `dil: ${report.language} · çevrimiçi: ${report.online ? 'evet' : 'hayır'} · bulut: ${report.cloud ? 'açık' : 'kapalı'}`,
    `depolama: ${report.storageKB} KB`,
    `kayıtlar: ${report.counts.completions} tamamlama · ${report.counts.days} gün · ${report.counts.badges} rozet · ${report.counts.favorites} favori`,
    `seri: ${report.streak} gün`,
    `oluşturma: ${report.generatedAt}`,
  ];
  if (report.errors.length) {
    lines.push('', 'son hatalar:');
    for (const error of report.errors) {
      lines.push(`- [${error.at}] ${error.scope}: ${error.message}`);
    }
  }
  return lines.join('\n');
}

export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* pano izni yok */
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}
