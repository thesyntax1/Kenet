import { CATEGORIES, CATEGORY_ORDER } from '../data/tasks';
import { addDays, dayKey, weekStartKey } from '../lib/date';
import type { AppState, CategoryId, Completion } from '../types';

export interface RadarPoint {
  id: CategoryId;
  name: string;
  count: number;
  share: number;
}

function cutoffKey(days: number, reference: Date): string {
  const d = new Date(reference);
  d.setDate(d.getDate() - days + 1);
  return dayKey(d);
}

export function categoryRadar(completions: Completion[], days = 90, reference: Date = new Date()): RadarPoint[] {
  const from = cutoffKey(days, reference);
  const items = completions.filter((c) => c.day >= from);
  const counts = CATEGORY_ORDER.reduce((acc, id) => ({ ...acc, [id]: 0 }), {} as Record<CategoryId, number>);
  for (const c of items) counts[c.category] = (counts[c.category] ?? 0) + 1;
  const max = Math.max(1, ...Object.values(counts));
  return CATEGORY_ORDER.map((id) => ({
    id,
    name: CATEGORIES[id].name,
    count: counts[id],
    share: counts[id] / max,
  }));
}

export interface WeekPoint {
  week: string;
  label: string;
  count: number;
  activeDays: number;
}

export function weeklySeries(completions: Completion[], weeks = 8, reference: Date = new Date()): WeekPoint[] {
  const current = weekStartKey(dayKey(reference));
  const out: WeekPoint[] = [];
  for (let i = weeks - 1; i >= 0; i -= 1) {
    const start = addDays(current, -7 * i);
    const days = Array.from({ length: 7 }, (_, d) => addDays(start, d));
    const items = completions.filter((c) => days.includes(c.day));
    out.push({
      week: start,
      label: `${start.slice(8, 10)}.${start.slice(5, 7)}`,
      count: items.length,
      activeDays: new Set(items.map((c) => c.day)).size,
    });
  }
  return out;
}

export interface WeekdayPoint {
  day: number;
  label: string;
  count: number;
}

const WEEKDAYS = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];

/** Pazartesi=0 olacak şekilde gün dağılımı. */
export function weekdayProfile(completions: Completion[]): WeekdayPoint[] {
  const counts = [0, 0, 0, 0, 0, 0, 0];
  for (const c of completions) {
    const date = new Date(`${c.day}T12:00:00`);
    if (Number.isNaN(date.getTime())) continue;
    const idx = (date.getDay() + 6) % 7;
    counts[idx] += 1;
  }
  return WEEKDAYS.map((label, day) => ({ day, label, count: counts[day] }));
}

export type DayPart = 'sabah' | 'gunduz' | 'aksam' | 'gece';

export function bestDayPart(completions: Completion[]): { part: DayPart; count: number } | null {
  const counts: Record<DayPart, number> = { sabah: 0, gunduz: 0, aksam: 0, gece: 0 };
  for (const c of completions) {
    const hour = new Date(c.at).getHours();
    const part: DayPart = hour < 6 ? 'gece' : hour < 12 ? 'sabah' : hour < 18 ? 'gunduz' : hour < 22 ? 'aksam' : 'gece';
    counts[part] += 1;
  }
  const best = (Object.entries(counts) as [DayPart, number][]).sort((a, b) => b[1] - a[1])[0];
  return best && best[1] > 0 ? { part: best[0], count: best[1] } : null;
}

export function momentum(completions: Completion[], reference: Date = new Date()): { last7: number; prev7: number; delta: number } {
  const today = dayKey(reference);
  const last7 = completions.filter((c) => c.day >= addDays(today, -6) && c.day <= today).length;
  const prev7 = completions.filter((c) => c.day >= addDays(today, -13) && c.day < addDays(today, -6)).length;
  return { last7, prev7, delta: last7 - prev7 };
}

export function insightLines(state: AppState): string[] {
  const completions = state.completions;
  if (!completions.length) return ['Henüz veri yok. İlk kutunu açtığında burada desenler görünmeye başlayacak.'];
  const radar = categoryRadar(completions, 3650);
  const top = radar.slice().sort((a, b) => b.count - a.count)[0];
  const weekdays = weekdayProfile(completions);
  const bestDay = weekdays.slice().sort((a, b) => b.count - a.count)[0];
  const part = bestDayPart(completions);
  const moodKnown = completions.filter((c) => c.mood).length;
  const lines: string[] = [];
  if (top && top.count > 0) lines.push(`En çok “${top.name.toLowerCase()}” tarafında birikiyorsun: ${top.count} kartpostal.`);
  if (bestDay && bestDay.count > 0) lines.push(`En sık ${bestDay.label} günleri kutunu açıyorsun.`);
  if (part) {
    const label = part.part === 'sabah' ? 'sabahları' : part.part === 'gunduz' ? 'gündüzleri' : part.part === 'aksam' ? 'akşamları' : 'geceleri';
    lines.push(`En verimli olduğun zaman ${label} (${part.count} görev).`);
  }
  lines.push(
    moodKnown >= 3
      ? `${moodKnown} kartpostala duygu ekledin; bu, önerileri sana göre inceltiyor.`
      : 'Görev sonrası duygu seçmek, önerilerin sana daha iyi uymasını sağlar.',
  );
  return lines;
}
