import type { CategoryId } from '../types';

export interface DailyMissionDef {
  id: string;
  label: string;
  hint: string;
  reward: number;
  icon: string;
}

export const DAILY_MISSIONS: DailyMissionDef[] = [
  { id: 'kutunu-ac', label: 'Bugünün kutusunu aç', hint: 'Küçük bir cesaret seni bekliyor', reward: 10, icon: '🎁' },
  { id: 'bir-gorev', label: 'Bir görevi tamamla', hint: 'Yapabildiğin kadarı yeter', reward: 12, icon: '✅' },
  { id: 'iz-birak', label: 'Bir fotoğraf ya da not ekle', hint: 'Anıyı saklamanın en kolay yolu', reward: 15, icon: '📸' },
];

export const COMEBACK_DAYS = 7;

export const SOFT_FAIL_MESSAGES = [
  'Bugün olmadı. Yarın yeni bir kutu var — bu kutu sana küsmedi.',
  'Yapamadığın gün de sayılır. Yarın başka bir davet seni bekliyor.',
  'Küçük bir mola verdin, hepsi bu. Yarın kaldığın yerden devam.',
  'Bu görev bugün sana uymadı. Sorun görevde, sende değil.',
  'Bugün kutuyu açman bile bir şeydi. Yarın yenisini açarız.',
];

export const PARTIAL_MESSAGES = [
  'Yarım da bir başlangıç. Bunu not aldım.',
  'Bir kısmını yaptın; bu, hiç yapmamaktan iyi.',
  'Yarısı bile cesaret ister. Yarın devamı gelir.',
];

export const CELEBRATIONS = [
  'İşte bu! Küçük bir şey, gerçek bir şey.',
  'Tamamdır. Bugün kendine bir şey ekledin.',
  'Bu, sandığından daha büyük bir adım.',
  'Kutu boş değildi, sen doldurdun.',
  'Harika. Bunu koleksiyonuna ekledim.',
  'Bir görev daha değil; bir an daha.',
];

export const REACTIONS = [
  { id: 'alkis', emoji: '👏', label: 'Alkış' },
  { id: 'kalp', emoji: '❤️', label: 'Kalp' },
  { id: 'gulme', emoji: '😂', label: 'Gülme' },
] as const;
export type ReactionId = (typeof REACTIONS)[number]['id'];

export interface WeeklyChallengeDef {
  title: string;
  description: string;
  category: CategoryId;
  taskId: string;
  reward: number;
  participants: number;
  target: number;
}

const CHALLENGES: WeeklyChallengeDef[] = [
  { title: 'Bir yabancıya merhaba', description: 'Bu hafta tek bir yabancıya içten bir merhaba de. Küçük ama gerçek.', category: 'sosyal', taskId: 'sosyal-42', reward: 40, participants: 12480, target: 15000 },
  { title: 'On dakika, telefonsuz', description: 'Bu hafta on dakikanı telefonuna bakmadan geçir. Sadece sen ve etraf.', category: 'zihin', taskId: 'zihin-06', reward: 35, participants: 9820, target: 12000 },
  { title: 'Birine gerçek bir soru', description: 'Birine cevabını gerçekten dinleyeceğin bir soru sor.', category: 'sosyal', taskId: 'sosyal-03', reward: 35, participants: 7340, target: 10000 },
  { title: 'Üç şey için teşekkür', description: 'Bugün minnettar olduğun üç şeyi yaz. Küçük şeyler de olur.', category: 'zihin', taskId: 'zihin-08', reward: 30, participants: 15210, target: 20000 },
  { title: 'Eski bir dosta ses', description: 'Aklına gelen eski bir arkadaşına kısa bir mesaj at.', category: 'iliski', taskId: 'iliski-02', reward: 40, participants: 11260, target: 15000 },
  { title: 'Kendi rengini bul', description: 'Bu hafta içini açan bir rengi bul ve onu fotoğrafla.', category: 'yaraticilik', taskId: 'yaraticilik-32', reward: 30, participants: 6410, target: 9000 },
  { title: 'Farklı bir yol', description: 'Her zamanki rotandan farklı bir yoldan git. Küçük bir keşif yeter.', category: 'gizem', taskId: 'gizem-01', reward: 35, participants: 8740, target: 11000 },
  { title: 'Bir dakikalık sessizlik', description: 'Günde bir dakika, hiçbir şey yapmadan. Bu hafta bunu dene.', category: 'zihin', taskId: 'zihin-03', reward: 30, participants: 13400, target: 18000 },
];

export function weeklyChallengeFor(date: Date): WeeklyChallengeDef & { key: string } {
  const monday = new Date(date);
  const day = (monday.getDay() + 6) % 7;
  monday.setDate(monday.getDate() - day);
  monday.setHours(0, 0, 0, 0);
  const yearStart = new Date(monday.getFullYear(), 0, 1);
  const week = Math.floor((monday.getTime() - yearStart.getTime()) / 86400000 / 7) + 1;
  const pick = CHALLENGES[(week + monday.getFullYear()) % CHALLENGES.length];
  const key = `${monday.getFullYear()}-${String(monday.getMonth() + 1).padStart(2, '0')}-${String(monday.getDate()).padStart(2, '0')}`;
  return { ...pick, key };
}

export const TEAM_GOALS = [
  'Bu hafta birlikte 50 görev',
  'Bu hafta birlikte 100 kıvılcım',
  'Bu hafta herkes en az 3 görev',
];

export const PRONOUN_COPY = {
  sen: {
    greeting: 'Merhaba',
    boxReady: 'Kutun hazır',
    openCta: 'Kutuyu aç',
    you: 'sen',
    yours: 'senin',
  },
  siz: {
    greeting: 'Merhaba',
    boxReady: 'Kutunuz hazır',
    openCta: 'Kutuyu aç',
    you: 'siz',
    yours: 'sizin',
  },
};
