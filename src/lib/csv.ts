import type { Completion } from '../types';
import { CATEGORIES } from '../data/tasks';
import { MOOD_BY_ID } from '../data/moods';

function escapeCell(value: string | number | boolean): string {
  const text = String(value ?? '');
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** Veri taşınabilirliği: tüm kartpostalları tablo programlarına uygun CSV'ye çevirir. */
export function completionsToCsv(completions: Completion[]): string {
  const header = ['tarih', 'saat', 'gorev', 'kategori', 'duygu', 'not', 'kivilcim', 'xp', 'fotograf', 'ses', 'kismen'];
  const rows = completions
    .slice()
    .sort((a, b) => (a.at < b.at ? 1 : -1))
    .map((c) => [
      c.day,
      new Date(c.at).toISOString().slice(11, 16),
      c.text,
      CATEGORIES[c.category]?.name ?? c.category,
      c.mood ? MOOD_BY_ID[c.mood]?.label ?? c.mood : '',
      c.note ?? '',
      c.sparks,
      c.xp,
      c.hasPhoto ? 'evet' : 'hayir',
      c.hasAudio ? 'evet' : 'hayir',
      c.partial ? 'evet' : 'hayir',
    ]);
  return [header, ...rows].map((row) => row.map(escapeCell).join(',')).join('\n');
}
