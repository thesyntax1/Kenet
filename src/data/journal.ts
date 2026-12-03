import type { MoodId } from '../types';

export interface JournalPrompt {
  id: string;
  text: string;
  hint: string;
  tone: 'minnet' | 'merak' | 'cesaret' | 'sakinlik' | 'mizah';
}

/**
 * Günlük yansıma soruları. Kutucuk bir günlük uygulaması değil; ama görevden
 * sonra bir cümle yazmak, küçük şeylerin gerçekten biriktiğini gösteriyor.
 * Hiçbiri zorunlu değil, hiçbiri paylaşılmıyor.
 */
export const JOURNAL_PROMPTS: JournalPrompt[] = [
  { id: 'gulumseme', text: 'Bugün beni gülümseten küçük şey neydi?', hint: 'Bir cümle yeter. Küçük olabilir.', tone: 'mizah' },
  { id: 'minnet', text: 'Bugün teşekkür etmek istediğim biri var mı?', hint: 'İsim vermek zorunda değilsin.', tone: 'minnet' },
  { id: 'cesaret', text: 'Bugün hangi küçük cesareti gösterdim?', hint: 'Yapmadıkların da sayılır; niyet de cesarettir.', tone: 'cesaret' },
  { id: 'nefes', text: 'Bugün bedenim bana ne söyledi?', hint: 'Yorgunluk, gerginlik, hafiflik…', tone: 'sakinlik' },
  { id: 'merak', text: 'Bugün yeni öğrendiğim bir şey neydi?', hint: 'Çok küçük bir bilgi bile olur.', tone: 'merak' },
  { id: 'sinir', text: 'Bugün nerede “hayır” demek istedim?', hint: 'Söyleyemediysen de yazabilirsin.', tone: 'cesaret' },
  { id: 'yer', text: 'Bugün gittiğim bir yer bende ne bıraktı?', hint: 'Bir sokak, bir oda, bir köşe…', tone: 'merak' },
  { id: 'insan', text: 'Bugün bana iyi gelen bir insan kimdi?', hint: 'Kimse yoksa kendin de olabilirsin.', tone: 'minnet' },
  { id: 'yavas', text: 'Bugün hangi anda zaman yavaşladı?', hint: 'Bir yudum, bir bakış, bir sessizlik.', tone: 'sakinlik' },
  { id: 'saçma', text: 'Bugün beni en çok ne şaşırttı?', hint: 'Absürt olanlar da kabul.', tone: 'mizah' },
  { id: 'izin', text: 'Bugün kendime ne için izin verdim?', hint: 'Dinlenmek de bir cevap.', tone: 'sakinlik' },
  { id: 'yarin', text: 'Yarın için küçük bir umudum ne?', hint: 'Plan değil, sadece bir umut.', tone: 'merak' },
  { id: 'kelime', text: 'Bugünü tek bir kelimeyle anlatsam?', hint: 'Kelimeyi yaz, istersen bir cümle ekle.', tone: 'merak' },
  { id: 'beden', text: 'Bugün bedenime iyi gelen ne oldu?', hint: 'Su, yürüyüş, uyku, bir esneme…', tone: 'sakinlik' },
  { id: 'sinir2', text: 'Bugün beni en çok ne gerdi?', hint: 'Yargılamadan yaz. Sadece fark et.', tone: 'cesaret' },
  { id: 'paylas', text: 'Bugün birine anlatmak istediğim ne oldu?', hint: 'Anlatmasan da burada kalsın.', tone: 'minnet' },
  { id: 'kucuk', text: 'Bugün yaptığım en küçük iyi şey?', hint: 'Kapıyı tutmak bile sayılır.', tone: 'minnet' },
  { id: 'ses', text: 'Bugün duyduğum en güzel ses?', hint: 'Bir şarkı, bir kahkaha, yağmur…', tone: 'sakinlik' },
  { id: 'renk', text: 'Bugünün rengi olsa hangisi olurdu?', hint: 'Nedenini de yazabilirsin.', tone: 'mizah' },
  { id: 'soru', text: 'Bugün kendime sorduğum bir soru?', hint: 'Cevabı olmasa da olur.', tone: 'merak' },
  { id: 'dur', text: 'Bugün durup fark ettiğim bir an?', hint: 'Nefes, ışık, sessizlik…', tone: 'sakinlik' },
  { id: 'guc', text: 'Bugün kendimi güçlü hissettiğim an?', hint: 'Küçük bir “hayır” da olabilir.', tone: 'cesaret' },
  { id: 'komik', text: 'Bugün neye güldüm?', hint: 'Kendine gülmek de serbest.', tone: 'mizah' },
  { id: 'bitis', text: 'Bugünü kapatmadan önce söylemek istediğim bir şey?', hint: 'Kimse okumayacak. Sadece sen.', tone: 'minnet' },
];

export function promptForDay(day: string): JournalPrompt {
  let hash = 0;
  for (let i = 0; i < day.length; i += 1) hash = (hash * 31 + day.charCodeAt(i)) % 100000;
  return JOURNAL_PROMPTS[hash % JOURNAL_PROMPTS.length];
}

export function promptById(id: string): JournalPrompt | undefined {
  return JOURNAL_PROMPTS.find((prompt) => prompt.id === id);
}

export const PROMPT_TONES: Record<JournalPrompt['tone'], { label: string; color: string }> = {
  minnet: { label: 'Minnet', color: '#7BC49A' },
  merak: { label: 'Merak', color: '#7FB3C8' },
  cesaret: { label: 'Cesaret', color: '#F5B942' },
  sakinlik: { label: 'Sakinlik', color: '#A99BE0' },
  mizah: { label: 'Mizah', color: '#E9824B' },
};

export type JournalMood = MoodId;
