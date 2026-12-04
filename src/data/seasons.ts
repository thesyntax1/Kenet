import type { CategoryId } from '../types';
import { CATEGORIES } from './tasks';
import { inSeasonWindow } from '../lib/seasonWindow';

export type SeasonId = 'yilbasi' | 'sinav' | 'bahar' | 'bayram';

export interface SeasonWindow {
  /** 0-11 */
  startMonth: number;
  startDay: number;
  /** 0-11 */
  endMonth: number;
  endDay: number;
}

export interface SeasonDef {
  id: SeasonId;
  name: string;
  emoji: string;
  accent: string;
  soft: string;
  gradient: string;
  blurb: string;
  greeting: string;
  themeId: string;
  categories: CategoryId[];
  windows: SeasonWindow[];
}

/**
 * Sezonlar yaklaşık takvim pencereleriyle çalışır. Dini bayramlar yıla göre
 * kaydığı için pencere geniş tutulur; kopyada bunun yaklaşık olduğu yazar.
 */
export const SEASONS: SeasonDef[] = [
  {
    id: 'yilbasi',
    name: 'Yılbaşı Işıkları',
    emoji: '✨',
    accent: '#FFD98A',
    soft: 'rgba(255,217,138,.14)',
    gradient: 'linear-gradient(150deg,#FFE7B0,#D9A441 55%,#7A2E2E)',
    blurb: 'Yıl kapanırken küçük bir ışık yak. Liste değil, tek bir an yeter.',
    greeting: 'Yılın son ışıkları burada. Bu kutu bir telaş değil, küçük bir mola.',
    themeId: 'yilbasi-isiklari',
    categories: ['iliski', 'gizem', 'beden'],
    windows: [{ startMonth: 11, startDay: 1, endMonth: 0, endDay: 6 }],
  },
  {
    id: 'sinav',
    name: 'Sınav Dönemi',
    emoji: '📚',
    accent: '#A8C8F0',
    soft: 'rgba(168,200,240,.14)',
    gradient: 'linear-gradient(150deg,#CFE0FF,#6F8FC8 55%,#2E3F6B)',
    blurb: 'Çalışırken nefes almayı unutma. Bu kutu senden daha fazla çalışmanı istemiyor.',
    greeting: 'Sınav dönemi. Bugün bir sayfa da yeter, bir nefes de.',
    themeId: 'sinav-gecesi',
    categories: ['zihin', 'beden', 'gizem'],
    windows: [
      { startMonth: 0, startDay: 8, endMonth: 1, endDay: 10 },
      { startMonth: 4, startDay: 20, endMonth: 5, endDay: 20 },
    ],
  },
  {
    id: 'bayram',
    name: 'Bayram Kutusu',
    emoji: '🍬',
    accent: '#FFC09A',
    soft: 'rgba(255,192,154,.14)',
    gradient: 'linear-gradient(150deg,#FFE1C0,#E89A63 55%,#8A3D2A)',
    blurb: 'Bayramlar kalabalık olabilir. Küçük bir tatlı, kısa bir mesaj yeter.',
    greeting: 'Bayram zamanı. Bu kutu bir zorunluluk değil, küçük bir tatlı kaçamak.',
    themeId: 'bayram-sekeri',
    categories: ['iliski', 'sosyal', 'gizem'],
    windows: [
      { startMonth: 3, startDay: 18, endMonth: 4, endDay: 8 },
      { startMonth: 5, startDay: 6, endMonth: 5, endDay: 30 },
    ],
  },
  {
    id: 'bahar',
    name: 'Bahar Kutusu',
    emoji: '🌷',
    accent: '#FFC2D6',
    soft: 'rgba(255,194,214,.14)',
    gradient: 'linear-gradient(150deg,#FFD9E5,#F0A0B8 55%,#5E8A5A)',
    blurb: 'Hava açılıyor. Bir ağaç, bir çiçek, bir pencere yeter.',
    greeting: 'Bahar geldi. Bugün dışarıdaki küçük bir şeyi fark etmek yeter.',
    themeId: 'bahar-cicegi',
    categories: ['beden', 'yaraticilik', 'gizem'],
    windows: [{ startMonth: 2, startDay: 1, endMonth: 4, endDay: 15 }],
  },
];

export const SEASON_BY_ID: Record<SeasonId, SeasonDef> = Object.fromEntries(
  SEASONS.map((season) => [season.id, season]),
) as Record<SeasonId, SeasonDef>;

function inWindow(date: Date, window: SeasonWindow): boolean {
  return inSeasonWindow(date, window);
}

/** Bir tarihin verilen pencereye girip girmediği. */
export function isWindowActive(window: SeasonWindow, date: Date = new Date()): boolean {
  return inWindow(date, window);
}

/** Bir tarihin verilen sezon penceresinde olup olmadığı. */
export function isSeasonWindowActive(season: SeasonDef, date: Date = new Date()): boolean {
  return season.windows.some((window) => inWindow(date, window));
}

/** Bugün aktif olan sezon. Öncelik sırası SEASONS dizisidir. */
export function activeSeason(date: Date = new Date()): SeasonDef | null {
  return SEASONS.find((season) => season.windows.some((window) => inWindow(date, window))) ?? null;
}

export function seasonWindowFor(date: Date, season: SeasonDef): SeasonWindow | null {
  return season.windows.find((window) => inWindow(date, window)) ?? null;
}

/** Aktif pencerenin bitişine kalan gün (bugün dahil). */
export function seasonDaysLeft(date: Date = new Date()): number {
  const season = activeSeason(date);
  if (!season) return 0;
  const window = seasonWindowFor(date, season);
  if (!window) return 0;
  const endYear =
    window.endMonth < window.startMonth || (window.endMonth === window.startMonth && window.endDay < window.startDay)
      ? date.getFullYear() + 1
      : date.getFullYear();
  const end = new Date(endYear, window.endMonth, window.endDay);
  const startOfDay = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diff = Math.round((end.getTime() - startOfDay.getTime()) / 86400000) + 1;
  return Math.max(0, diff);
}

export function seasonClaimKey(season: SeasonDef, date: Date = new Date()): string {
  return `${season.id}-${date.getFullYear()}`;
}

export function seasonTaskFlag(id: SeasonId): string {
  return `sezon:${id}`;
}

export function seasonOfTaskFlags(flags: string[]): string | null {
  const flag = flags.find((item) => item.startsWith('sezon:'));
  return flag ? flag.slice('sezon:'.length) : null;
}

export function seasonCategoryLabel(id: SeasonId): string {
  const season = SEASON_BY_ID[id];
  return season ? season.categories.map((category) => CATEGORIES[category].short.toLocaleLowerCase('tr')).join(', ') : '';
}
