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
  pathSteps: number;
  pathsFinished: number;
  reviews: number;
  focusSessions: number;
  longestFocus: number;
  journalEntries: number;
  subs: number;
  weekend: number;
  cardsDrawn: number;
  cardsSaved: number;
  capsules: number;
  capsulesOpened: number;
  gardenBlooms: number;
  bingoLines: number;
  bingoFull: boolean;
  lanternNights: number;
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

  // 0.21.0 · Yollar: sıra, sabır ve bitirme.
  { id: 'yol-ilk', name: 'Yola Çıkan', desc: 'İlk yol adımını tamamla', icon: '◇', tier: 'bronz', check: (s) => s.pathSteps >= 1 },
  { id: 'yol-3', name: 'Üç Adım', desc: 'Bir yolda 3 adım tamamla', icon: '◈', tier: 'bronz', check: (s) => s.pathSteps >= 3 },
  { id: 'yol-7', name: 'Yedi Adım', desc: 'Yol adımlarında 7 gün biriktir', icon: '✦', tier: 'gümüş', check: (s) => s.pathSteps >= 7 },
  { id: 'yol-21', name: 'Yirmi Bir', desc: 'Yol adımlarında 21 gün biriktir', icon: '❖', tier: 'altın', check: (s) => s.pathSteps >= 21 },
  { id: 'yol-bitis', name: 'Yol Bitti', desc: 'İlk yolunu tamamla', icon: '◆', tier: 'altın', check: (s) => s.pathsFinished >= 1 },
  { id: 'yol-iki', name: 'İkinci Yol', desc: 'İki yolu tamamla', icon: '❈', tier: 'altın', check: (s) => s.pathsFinished >= 2 },
  { id: 'yol-usta', name: 'Yol Ustası', desc: 'Üç yolu tamamla', icon: '✧', tier: 'efsane', check: (s) => s.pathsFinished >= 3 },

  // 0.21.0 · Hafta kapanışı: bakmak da bir emektir.
  { id: 'hafta-ilk', name: 'Haftayı Kapatan', desc: 'İlk hafta değerlendirmeni yaz', icon: '▤', tier: 'bronz', check: (s) => s.reviews >= 1 },
  { id: 'hafta-4', name: 'Dört Kapanış', desc: 'Dört hafta değerlendir', icon: '▥', tier: 'gümüş', check: (s) => s.reviews >= 4 },
  { id: 'hafta-12', name: 'Bir Mevsim', desc: 'On iki hafta değerlendir', icon: '▦', tier: 'altın', check: (s) => s.reviews >= 12 },
  { id: 'hafta-52', name: 'Bir Yıl', desc: 'Elli iki hafta değerlendir', icon: '▩', tier: 'efsane', check: (s) => s.reviews >= 52 },

  // 0.21.0 · Odak: sayaç bittiğinde kalan iz.
  { id: 'odak-ilk', name: 'İlk Odak', desc: 'İlk odak oturumunu bitir', icon: '◷', tier: 'bronz', check: (s) => s.focusSessions >= 1 },
  { id: 'odak-on', name: 'On Oturum', desc: '10 odak oturumu tamamla', icon: '◶', tier: 'gümüş', check: (s) => s.focusSessions >= 10 },
  { id: 'odak-elli', name: 'Elli Oturum', desc: '50 odak oturumu tamamla', icon: '◵', tier: 'altın', check: (s) => s.focusSessions >= 50 },
  { id: 'odak-derin', name: 'Derin Dalış', desc: 'Tek oturumda 45 dakika odaklan', icon: '◉', tier: 'gümüş', check: (s) => s.longestFocus >= 45 },
  { id: 'odak-saat', name: 'On Saat', desc: 'Toplam 600 dakika odaklan', icon: '◎', tier: 'efsane', check: (s) => s.focusMinutes >= 600 },

  // 0.21.0 · Keşif ve çeşitlilik.
  { id: 'kesif-on', name: 'Kâşif', desc: '10 farklı görev tamamla', icon: '⌖', tier: 'bronz', check: (s) => s.distinct >= 10 },
  { id: 'kesif-80', name: 'Geniş Koleksiyon', desc: '80 farklı görev tamamla', icon: '⌗', tier: 'altın', check: (s) => s.distinct >= 80 },
  { id: 'alti-yon', name: 'Altı Yön', desc: 'Her kategoride en az 5 görev tamamla', icon: '✳', tier: 'gümüş', check: (s) => ['zihin', 'beden', 'sosyal', 'iliski', 'yaraticilik', 'gizem'].every((key) => (s.byCategory as Record<string, number>)[key] >= 5) },
  { id: 'yirmi-iki', name: 'Yirmi İki', desc: 'Yirmi iki alt kategorinin hepsine dokun', icon: '✺', tier: 'efsane', check: (s) => s.subs >= 22 },
  { id: 'gece-yarisi', name: 'Gece Yarısı', desc: '25 görevi 22:00 sonrası tamamla', icon: '☾', tier: 'altın', check: (s) => s.night >= 25 },
  { id: 'safak', name: 'Şafak', desc: '25 görevi 08:00 öncesi tamamla', icon: '☀', tier: 'altın', check: (s) => s.morning >= 25 },
  { id: 'hafta-sonu', name: 'Hafta Sonu', desc: '20 görevi cumartesi veya pazar tamamla', icon: '⌁', tier: 'gümüş', check: (s) => s.weekend >= 20 },

  // 0.21.0 · Süreklilik ve bağ.
  { id: 'seri-60', name: 'Altmış Gün', desc: '60 günlük seri yap', icon: '⌇', tier: 'altın', check: (s) => s.longestStreak >= 60 },
  { id: 'seri-365', name: 'Bir Yıl Serisi', desc: '365 günlük seri yap', icon: '⌘', tier: 'efsane', check: (s) => s.longestStreak >= 365 },
  { id: 'simdi-7', name: 'Şimdi Yedi', desc: 'Şu an 7 günlük seridesin', icon: '⌅', tier: 'bronz', check: (s) => s.currentStreak >= 7 },
  { id: 'mukemmel-4', name: 'Dört Mükemmel Hafta', desc: 'Dört kez 7/7 hafta geçir', icon: '✵', tier: 'efsane', check: (s) => s.perfectWeeks >= 4 },
  { id: 'bes-arkadas', name: 'Beş Arkadaş', desc: 'Beş arkadaş edin', icon: '⌂', tier: 'altın', check: (s) => s.friends >= 5 },
  { id: 'iyilik-15', name: 'İyilik Ağı', desc: '15 iyilik veya aile görevi tamamla', icon: '♡', tier: 'altın', check: (s) => s.kindness >= 15 },
  { id: 'meydan-8', name: 'Sekiz Meydan', desc: 'Sekiz haftalık meydan okuma tamamla', icon: '⚑', tier: 'altın', check: (s) => s.challenges >= 8 },
  { id: 'paylas-15', name: 'Ses Getiren', desc: 'Toplulukta 15 görev paylaş', icon: '⌁', tier: 'gümüş', check: (s) => s.socialShared >= 15 },
  { id: 'rituel-25', name: 'Yirmi Beş Ritüel', desc: '25 ritüel tamamla', icon: '⌯', tier: 'efsane', check: (s) => s.rituals >= 25 },

  { id: 'gunluk-ilk', name: 'Bir Cümle', desc: 'Günlüğe ilk notunu yaz', icon: '⌑', tier: 'bronz', check: (s) => s.journalEntries >= 1 },
  { id: 'gunluk-30', name: 'Otuz Cümle', desc: 'Günlüğe 30 not bırak', icon: '⌐', tier: 'altın', check: (s) => s.journalEntries >= 30 },
  { id: 'foto-50', name: 'Ellinci Kare', desc: '50 fotoğraflı görev tamamla', icon: '▣', tier: 'altın', check: (s) => s.photos >= 50 },
  { id: 'ses-25', name: 'Ses Arşivi', desc: '25 ses kaydı ekle', icon: '◫', tier: 'altın', check: (s) => s.audios >= 25 },
  { id: 'nefes-50', name: 'Elli Nefes', desc: '50 nefes molası tamamla', icon: '≈', tier: 'altın', check: (s) => s.breaths >= 50 },
  { id: 'ani-50', name: 'Elli Anı', desc: '50 kartpostala not veya duygu ekle', icon: '❏', tier: 'efsane', check: (s) => s.memories >= 50 },
  { id: 'yol-14', name: 'On Dört Adım', desc: 'Yol adımlarında 14 gün biriktir', icon: '⬦', tier: 'altın', check: (s) => s.pathSteps >= 14 },
  { id: 'hafta-26', name: 'Yarım Yıl', desc: 'Yirmi altı hafta değerlendir', icon: '▧', tier: 'efsane', check: (s) => s.reviews >= 26 },
  { id: 'odak-100', name: 'Yüz Oturum', desc: '100 odak oturumu tamamla', icon: '◌', tier: 'efsane', check: (s) => s.focusSessions >= 100 },

  { id: 'kart-ilk', name: 'İlk Kart', desc: 'Günün kartını çek', icon: '▭', tier: 'bronz', check: (s) => s.cardsDrawn >= 1 },
  { id: 'kart-7', name: 'Yedi Yüz', desc: 'Yedi farklı kart gör', icon: '▬', tier: 'gümüş', check: (s) => s.cardsDrawn >= 7 },
  { id: 'kart-52', name: 'Deste Tamam', desc: 'Elli iki kartın hepsini gör', icon: '▮', tier: 'efsane', check: (s) => s.cardsDrawn >= 52 },
  { id: 'kapsul-ilk', name: 'Mühürlü Mektup', desc: 'İlk zaman kapsülünü kapat', icon: '✉', tier: 'bronz', check: (s) => s.capsules >= 1 },
  { id: 'kapsul-3', name: 'Üç Mektup', desc: 'Üç zaman kapsülü bırak', icon: '✉', tier: 'gümüş', check: (s) => s.capsules >= 3 },
  { id: 'kapsul-ac', name: 'Zaman Yolcusu', desc: 'Bir zaman kapsülünü aç', icon: '⌛', tier: 'altın', check: (s) => s.capsulesOpened >= 1 },
  { id: 'bahce-cicek', name: 'İlk Çiçek', desc: 'Bahçende bir çiçek açtır', icon: '❀', tier: 'gümüş', check: (s) => s.gardenBlooms >= 1 },

  { id: 'bingo-ilk', name: 'İlk Çizgi', desc: 'Haftalık bingoda bir çizgi tamamla', icon: '▦', tier: 'bronz', check: (s) => s.bingoLines >= 1 },
  { id: 'bingo-tam', name: 'Dokuz Kutu', desc: 'Haftalık bingoyu tamamla', icon: '▩', tier: 'efsane', check: (s) => s.bingoFull },

  { id: 'fener-ilk', name: 'İlk Işık', desc: 'Anı fenerini bir gece yak', icon: '✧', tier: 'bronz', check: (s) => s.lanternNights >= 1 },
  { id: 'fener-30', name: 'Otuz Gece', desc: 'Anı fenerini otuz gece yak', icon: '✺', tier: 'altın', check: (s) => s.lanternNights >= 30 },
];

export const BADGE_BY_ID: Record<string, Badge> = Object.fromEntries(BADGES.map((b) => [b.id, b]));

export function evaluateBadges(stats: BadgeStats, earned: Record<string, string>): string[] {
  return BADGES.filter((b) => !earned[b.id] && b.check(stats)).map((b) => b.id);
}
