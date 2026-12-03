import type { AppState, Completion } from '../types';

export interface Milestone {
  id: string;
  title: string;
  desc: string;
  icon: string;
  earned: boolean;
  at: string | null;
  current: number;
  target: number;
}

function firstAt(items: { at: string }[], target: number): string | null {
  if (!items.length) return null;
  const sorted = items.slice().sort((a, b) => (a.at < b.at ? -1 : 1));
  return target <= sorted.length ? sorted[Math.min(target, sorted.length) - 1].at : null;
}

function completionMilestone(
  id: string,
  title: string,
  desc: string,
  icon: string,
  items: Completion[],
  target: number,
): Milestone {
  const current = items.length;
  return { id, title, desc, icon, earned: current >= target, at: firstAt(items, target), current, target };
}

/** "Yolculuk" ekranı: ilk günden bugüne açılan eşikler. */
export function journeyMilestones(state: AppState): Milestone[] {
  const completions = state.completions.slice().sort((a, b) => (a.at < b.at ? -1 : 1));
  const distinct = new Set(completions.map((c) => c.taskId)).size;
  const badgeDates = Object.values(state.badges).sort();
  const journal = state.journal.slice().sort((a, b) => (a.at < b.at ? -1 : 1));
  const breaths = (state.breaths ?? []).slice().sort((a, b) => (a.at < b.at ? -1 : 1));
  const goals = state.weeklyGoalClaims?.length ?? 0;
  const longest = Math.max(state.streak.longest, state.streak.current);

  const simplest = (id: string, title: string, desc: string, icon: string, current: number, target: number, at: string | null): Milestone => ({
    id,
    title,
    desc,
    icon,
    earned: current >= target,
    at: current >= target ? at : null,
    current,
    target,
  });

  return [
    completionMilestone('ilk-kutu', 'İlk kutu', 'İlk görevini tamamladın', '🎁', completions, 1),
    completionMilestone('on-gorev', 'On adım', '10 görev tamamla', '🌱', completions, 10),
    completionMilestone('otuz-gorev', 'Otuz adım', '30 görev tamamla', '🌿', completions, 30),
    completionMilestone('yuz-gorev', 'Yüz adım', '100 görev tamamla', '🌳', completions, 100),
    simplest('seri-3', 'Üç gün üst üste', '3 günlük seri yap', '🔥', longest, 3, null),
    simplest('seri-7', 'Bir hafta', '7 günlük seri yap', '🗓️', longest, 7, null),
    simplest('seri-30', 'Bir ay', '30 günlük seri yap', '🏅', longest, 30, null),
    simplest('ilk-rozet', 'İlk rozet', 'Bir rozet kazan', '🏵️', badgeDates.length, 1, badgeDates[0] ?? null),
    simplest('on-rozet', 'Rozet koleksiyoncusu', '10 rozet kazan', '🎖️', badgeDates.length, 10, badgeDates[9] ?? null),
    simplest('ilk-gunluk', 'İlk günlük', 'Günlüğe bir yazı bırak', '🪶', journal.length, 1, journal[0]?.at ?? null),
    simplest('on-gunluk', 'On yazı', '10 günlük yazısı yaz', '📖', journal.length, 10, journal[9]?.at ?? null),
    simplest('ilk-nefes', 'İlk nefes molası', 'Bir nefes molası tamamla', '🌬️', breaths.length, 1, breaths[0]?.at ?? null),
    simplest('odak-saati', 'Bir saat odak', 'Toplam 60 dakika odaklan', '⏳', state.focus?.minutes ?? 0, 60, null),
    simplest('ilk-hedef', 'İlk haftalık hedef', 'Bir haftalık hedefi tamamla', '🎯', goals, 1, null),
    simplest('dort-hedef', 'Dört hafta', '4 haftalık hedefi tamamla', '📈', goals, 4, null),
    simplest('yirmi-bes-farkli', 'Çeşitlilik', '25 farklı görev dene', '🧭', distinct, 25, null),
  ];
}

export function journeyProgress(state: AppState): { earned: number; total: number; next: Milestone | null } {
  const milestones = journeyMilestones(state);
  const earned = milestones.filter((m) => m.earned).length;
  const next = milestones.find((m) => !m.earned) ?? null;
  return { earned, total: milestones.length, next };
}
