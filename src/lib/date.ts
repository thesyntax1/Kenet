const TR_MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const TR_DAYS = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];

export function dayKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDay(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDays(key: string, amount: number): string {
  const d = parseDay(key);
  d.setDate(d.getDate() + amount);
  return dayKey(d);
}

export function daysBetween(from: string, to: string): number {
  const a = parseDay(from).getTime();
  const b = parseDay(to).getTime();
  return Math.round((b - a) / 86400000);
}

export function weekStartKey(key: string): string {
  const d = parseDay(key);
  const offset = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - offset);
  return dayKey(d);
}

export function formatDateTR(input: string | Date, opts: { weekday?: boolean; year?: boolean } = {}): string {
  const d = typeof input === 'string' ? (input.length === 10 ? parseDay(input) : new Date(input)) : input;
  const parts = [d.getDate(), TR_MONTHS[d.getMonth()]];
  if (opts.year) parts.push(String(d.getFullYear()));
  const base = parts.join(' ');
  return opts.weekday ? `${base}, ${TR_DAYS[d.getDay()]}` : base;
}

export function formatTime(iso: string): string {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function weekdayTR(key: string): string {
  return TR_DAYS[parseDay(key).getDay()];
}

export function monthLabel(month: number): string {
  return TR_MONTHS[month] ?? '';
}

export function relativeTimeTR(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1) return 'şimdi';
  if (min < 60) return `${min} dk önce`;
  const hours = Math.floor(min / 60);
  if (hours < 24) return `${hours} saat önce`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} gün önce`;
  return formatDateTR(iso);
}

export function greetingFor(date: Date = new Date()): string {
  const h = date.getHours();
  if (h < 6) return 'İyi geceler';
  if (h < 11) return 'Günaydın';
  if (h < 15) return 'İyi günler';
  if (h < 19) return 'İyi akşamlar';
  return 'İyi geceler';
}

export function hoursBucket(date: Date = new Date()): 'sabah' | 'gunduz' | 'aksam' | 'gece' {
  const h = date.getHours();
  if (h >= 5 && h < 11) return 'sabah';
  if (h >= 11 && h < 17) return 'gunduz';
  if (h >= 17 && h < 22) return 'aksam';
  return 'gece';
}

export function isToday(key: string | null | undefined): boolean {
  return Boolean(key) && key === dayKey();
}

export function daysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

export function isoWeekNumber(date: Date): number {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

export function msUntilNextHour(hour: number): number {
  const now = new Date();
  const next = new Date(now);
  next.setHours(hour, 0, 0, 0);
  if (next.getTime() <= now.getTime()) next.setDate(next.getDate() + 1);
  return next.getTime() - now.getTime();
}
