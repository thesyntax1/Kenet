/**
 * Günlük hatırlatma metinleri saate göre yumuşar: sabah acele etmez,
 * akşam günü kapatmaya davet eder, gece ise yarını hatırlatır.
 * Bu dosya saf tutulur; bildirim köprüsü yalnızca metni kullanır.
 */
export type ReminderPhase = 'sabah' | 'gunduz' | 'aksam' | 'gece';

export const REMINDER_LINES: Record<ReminderPhase, readonly string[]> = {
  sabah: [
    'Gün daha yeni başladı. Küçük bir adım yeter.',
    'Sabahın ilk kutusu seni bekliyor.',
    'Bugüne küçük bir şeyle başlamak ister misin?',
    'Bir nefes al; sonra kutuna bak.',
  ],
  gunduz: [
    'Günün ortasındasın. Bir nefeslik kutu var.',
    'Bugünün kutusu hâlâ burada; acele yok.',
    'Küçük bir mola, günün geri kalanını yumuşatabilir.',
    'Bugün için seçilmiş küçük bir davet var.',
  ],
  aksam: [
    'Gün kapanırken küçük bir şey iyi gelir.',
    'Bugünün kutusu akşam ışığında seni bekliyor.',
    'Günü küçük bir cesaretle kapatmak ister misin?',
    'Bugün zorunlu değil; sadece bir davet.',
  ],
  gece: [
    'Gece sakin. İstersen kutu yarın da burada.',
    'Bugünü olduğu gibi bırakabilirsin. Küçük bir şey yeter.',
    'Uyumadan önce bir nefes, bir kutu.',
    'Yarın yeni bir kutu var; bugün dinlenmek de bir adım.',
  ],
};

export function reminderPhase(hour: number): ReminderPhase {
  const safe = Number.isFinite(hour) ? Math.floor(hour) : 9;
  const normalized = ((safe % 24) + 24) % 24;
  if (normalized >= 5 && normalized < 12) return 'sabah';
  if (normalized >= 12 && normalized < 18) return 'gunduz';
  if (normalized >= 18 && normalized < 23) return 'aksam';
  return 'gece';
}

/** Aynı gün içinde aynı cümle; gün değişince sıradaki cümle. */
export function dailyReminderBody(date: Date = new Date()): string {
  const phase = reminderPhase(date.getHours());
  const start = new Date(date.getFullYear(), 0, 0);
  const dayOfYear = Math.max(0, Math.floor((date.getTime() - start.getTime()) / 86400000));
  const lines = REMINDER_LINES[phase];
  return lines[dayOfYear % lines.length];
}

/** Bildirim kurulurken seçilen saate göre metin; örn. 22:00 → akşam. */
export function reminderBodyForHour(hour: number, date: Date = new Date()): string {
  const atHour = new Date(date.getFullYear(), date.getMonth(), date.getDate(), hour, 0, 0, 0);
  return dailyReminderBody(atHour);
}
