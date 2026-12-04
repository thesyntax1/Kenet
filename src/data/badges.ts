import type { CategoryId } from '../types';

export interface BadgeStats {
  total: number;
  byCategory: Record<CategoryId, number>;
  socialTasks: number;
  photos: number;
  audios: number;
  night: number;
  morning: number;
  distinct: number;
  longestStreak: number;
  currentStreak: number;
  challenges: number;
  socialShared: number;
  breaths: number;
  focusMinutes: number;
  weeklyGoals: number;
  memories: number;
  friends: number;
  clan: boolean;
  clanOwner: boolean;
  kindness: number;
  mystery: number;
  freezesUsed: number;
  returnedAfterBreak: boolean;
  perfectWeeks: number;
  rituals: number;
  seasons: number;
}

export interface Badge {
  id: string;
  name: string;
  desc: string;
  icon: string;
  tier: 'bronz' | 'gümüş' | 'altın' | 'efsane';
  secret?: boolean;
  check: (s: BadgeStats) => boolean;
}

const c = (s: BadgeStats, k: CategoryId) => s.byCategory[k] ?? 0;

export const BADGES: Badge[] = [
  { id: 'ilk-adim', name: 'İlk Adım', desc: 'İlk görevini tamamla', icon: '🌱', tier: 'bronz', check: (s) => s.total >= 1 },
  { id: 'ilk-cesaret', name: 'İlk Cesaret', desc: 'İlk sosyal görevini tamamla', icon: '🦁', tier: 'bronz', check: (s) => s.socialTasks >= 1 },
  { id: 'seri-3', name: 'Üç Gün', desc: '3 gün üst üste kutu aç', icon: '🔥', tier: 'bronz', check: (s) => s.longestStreak >= 3 },
  { id: 'seri-7', name: 'Yedi Gün', desc: '7 günlük seri yap', icon: '🗓️', tier: 'gümüş', check: (s) => s.longestStreak >= 7 },
  { id: 'seri-14', name: 'İki Hafta', desc: '14 günlük seri yap', icon: '📆', tier: 'gümüş', check: (s) => s.longestStreak >= 14 },
  { id: 'seri-30', name: 'Otuz Gün', desc: '30 günlük seri yap', icon: '🏅', tier: 'altın', check: (s) => s.longestStreak >= 30 },
  { id: 'seri-100', name: 'Yüzüncü Gün', desc: '100 günlük seri yap', icon: '💯', tier: 'efsane', check: (s) => s.longestStreak >= 100 },
  { id: 'sosyal-kelebek', name: 'Sosyal Kelebek', desc: '10 sosyal görev tamamla', icon: '🦋', tier: 'gümüş', check: (s) => s.socialTasks >= 10 },
  { id: 'sosyal-yuz', name: 'Meydan Okuyan', desc: '40 sosyal görev tamamla', icon: '🎤', tier: 'altın', check: (s) => s.socialTasks >= 40 },
  { id: 'gece-kusu', name: 'Gece Kuşu', desc: '5 görevi 22:00 sonrası tamamla', icon: '🌙', tier: 'gümüş', check: (s) => s.night >= 5 },
  { id: 'erken-kus', name: 'Erken Kuş', desc: '5 görevi 08:00 öncesi tamamla', icon: '🌅', tier: 'gümüş', check: (s) => s.morning >= 5 },
  { id: 'fotografci', name: 'Fotoğrafçı', desc: 'Fotoğraflı 20 görev tamamla', icon: '📸', tier: 'gümüş', check: (s) => s.photos >= 20 },
  { id: 'ses-kayit', name: 'Sesli Günlük', desc: '5 ses kaydı ekle', icon: '🎙️', tier: 'bronz', check: (s) => s.audios >= 5 },
  { id: 'koleksiyoncu', name: 'Koleksiyoncu', desc: '50 farklı görev tamamla', icon: '🗃️', tier: 'altın', check: (s) => s.distinct >= 50 },
  { id: 'arsivci', name: 'Arşivci', desc: '150 farklı görev tamamla', icon: '🏛️', tier: 'efsane', check: (s) => s.distinct >= 150 },
  { id: 'kaos-ustasi', name: 'Kaos Ustası', desc: '10 gizemli görev tamamla', icon: '🎲', tier: 'gümüş', check: (s) => s.mystery >= 10 },
  { id: 'geri-donen', name: 'Geri Dönen', desc: '7 gün aradan sonra geri dön', icon: '🪃', tier: 'gümüş', check: (s) => s.returnedAfterBreak },
  { id: 'sezon-yolcusu', name: 'Sezon Yolcusu', desc: '2 farklı sezon kutusu al', icon: '🍂', tier: 'gümüş', check: (s) => s.seasons >= 2 },
  { id: 'comert', name: 'Cömert', desc: '5 başkasına iyilik görevi tamamla', icon: '🤲', tier: 'altın', check: (s) => s.kindness >= 5 },
  { id: 'sessiz-bilge', name: 'Sessiz Bilge', desc: '10 zihin görevi tamamla', icon: '🧘', tier: 'gümüş', check: (s) => c(s, 'zihin') >= 10 },
  { id: 'yeni-rota', name: 'Yeni Rota', desc: '10 farklı yoldan git', icon: '🧭', tier: 'altın', check: (s) => c(s, 'gizem') >= 20 },
  { id: 'bedenci', name: 'Beden Farkında', desc: '20 beden görevi tamamla', icon: '💪', tier: 'gümüş', check: (s) => c(s, 'beden') >= 20 },
  { id: 'uretici', name: 'Üretici', desc: '20 yaratıcılık görevi tamamla', icon: '🎨', tier: 'gümüş', check: (s) => c(s, 'yaraticilik') >= 20 },
  { id: 'bag-kuran', name: 'Bağ Kuran', desc: '20 ilişki görevi tamamla', icon: '🤝', tier: 'gümüş', check: (s) => c(s, 'iliski') >= 20 },
  { id: 'cesur-kalp', name: 'Cesur Kalp', desc: '50 sosyal görev tamamla', icon: '❤️‍🔥', tier: 'efsane', check: (s) => s.socialTasks >= 50 },
  { id: 'meydan-okuyan', name: 'Meydan Okuyan', desc: 'Haftalık meydan okumayı tamamla', icon: '🚩', tier: 'gümüş', check: (s) => s.challenges >= 1 },
  { id: 'meydan-usta', name: 'Meydan Ustası', desc: '4 haftalık meydan okuma tamamla', icon: '🏆', tier: 'altın', check: (s) => s.challenges >= 4 },
  { id: 'paylasan', name: 'Paylaşan', desc: 'Toplulukta 5 görev paylaş', icon: '📣', tier: 'bronz', check: (s) => s.socialShared >= 5 },
  { id: 'ses-veren', name: 'Ses Veren', desc: '2 haftalık meydan okumaya katıl', icon: '🗳️', tier: 'bronz', check: (s) => s.challenges >= 2 },
  { id: 'mukemmel-hafta', name: 'Mükemmel Hafta', desc: '7/7 tamamlanan bir hafta geçir', icon: '✨', tier: 'altın', check: (s) => s.perfectWeeks >= 1 },
  { id: 'kutu-bagimlisi', name: 'Kutu Meraklısı', desc: '25 görev tamamla', icon: '🎁', tier: 'bronz', check: (s) => s.total >= 25 },
  { id: 'yolcu', name: 'Yolcu', desc: '100 görev tamamla', icon: '🚀', tier: 'altın', check: (s) => s.total >= 100 },
  { id: 'efsane-yolcu', name: 'Kutucuk Efsanesi', desc: '365 görev tamamla', icon: '👑', tier: 'efsane', check: (s) => s.total >= 365 },
  { id: 'gizli-bahce', name: 'Gizli Bahçe', desc: 'Gizli kutu aç', icon: '🔮', tier: 'altın', secret: true, check: (s) => s.mystery >= 5 },
  { id: 'kendine-iyi', name: 'Kendine İyi', desc: '10 kez kendine şaka görevi yap', icon: '🪞', tier: 'gümüş', check: (s) => s.mystery >= 10 },
  { id: 'ilk-nefes', name: 'İlk Nefes', desc: 'İlk nefes molasını tamamla', icon: '🌬️', tier: 'bronz', check: (s) => s.breaths >= 1 },
  { id: 'nefes-ustasi', name: 'Nefes Ustası', desc: '10 nefes molası tamamla', icon: '🧘', tier: 'gümüş', check: (s) => s.breaths >= 10 },
  { id: 'odak-30', name: 'Yarım Saat', desc: 'Toplam 30 dakika odaklan', icon: '⏳', tier: 'bronz', check: (s) => s.focusMinutes >= 30 },
  { id: 'odak-120', name: 'Derin Odak', desc: 'Toplam 120 dakika odaklan', icon: '🎯', tier: 'altın', check: (s) => s.focusMinutes >= 120 },
  { id: 'ilk-rituel', name: 'İlk Ritüel', desc: 'İlk üç adımlık ritüelini tamamla', icon: '🌿', tier: 'bronz', check: (s) => s.rituals >= 1 },
  { id: 'rituel-usta', name: 'Ritüel Ustası', desc: '10 ritüel tamamla', icon: '🕯️', tier: 'altın', check: (s) => s.rituals >= 10 },
  { id: 'hedef-tutan', name: 'Hedef Tutturan', desc: 'Bir haftalık hedefi tamamla', icon: '🎯', tier: 'bronz', check: (s) => s.weeklyGoals >= 1 },
  { id: 'hedef-usta', name: 'Hedef Ustası', desc: '4 haftalık hedefi tamamla', icon: '📈', tier: 'altın', check: (s) => s.weeklyGoals >= 4 },
  { id: 'ani-biriktiren', name: 'Anı Biriktiren', desc: '10 kartpostala not veya duygu ekle', icon: '💭', tier: 'gümüş', check: (s) => s.memories >= 10 },
  { id: 'anlatan', name: 'Anlatan', desc: '30 kartpostala not veya duygu ekle', icon: '✍️', tier: 'altın', check: (s) => s.memories >= 30 },
  { id: 'ilk-arkadas', name: 'İlk Arkadaş', desc: 'İlk arkadaşını ekle', icon: '🫂', tier: 'bronz', check: (s) => s.friends >= 1 },
  { id: 'uc-arkadas', name: 'Küçük Çevre', desc: '3 arkadaş edin', icon: '👥', tier: 'gümüş', check: (s) => s.friends >= 3 },
  { id: 'klan-uyesi', name: 'Kulüpten', desc: 'Bir kulübe katıl', icon: '🏕️', tier: 'bronz', check: (s) => s.clan },
  { id: 'klan-kurucusu', name: 'Kulüp Kurucusu', desc: 'Kendi kulübünü kur', icon: '🚩', tier: 'altın', check: (s) => s.clanOwner },
];

export const BADGE_BY_ID: Record<string, Badge> = Object.fromEntries(BADGES.map((b) => [b.id, b]));

export function evaluateBadges(stats: BadgeStats, earned: Record<string, string>): string[] {
  return BADGES.filter((b) => !earned[b.id] && b.check(stats)).map((b) => b.id);
}
