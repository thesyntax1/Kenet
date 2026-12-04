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

  // 0.21.0 · İkinci dalga sorular: aynı sakin ton, farklı kapılar.
  { id: 'hava', text: 'Bugün hava bana ne hatırlattı?', hint: 'Sıcak, soğuk, rüzgâr… hepsi bir anı olabilir.', tone: 'merak' },
  { id: 'yol', text: 'Bugün yürüdüğüm yolun en güzel yeri neresiydi?', hint: 'Bir köşe, bir ağaç, bir gölge.', tone: 'merak' },
  { id: 'muzik', text: 'Bugün kafamda kalan şarkı hangisiydi?', hint: 'Neden takıldığını da düşün.', tone: 'mizah' },
  { id: 'yemek', text: 'Bugün en çok hangi tadı sevdim?', hint: 'Bir lokma da yeter.', tone: 'minnet' },
  { id: 'koku', text: 'Bugün burnuma gelen bir koku neydi?', hint: 'Ekmek, kahve, yağmur…', tone: 'sakinlik' },
  { id: 'doku', text: 'Bugün dokunduğum en güzel şey neydi?', hint: 'Bir kumaş, bir yaprak, bir el.', tone: 'sakinlik' },
  { id: 'isik', text: 'Bugün ışığın beni yakaladığı an?', hint: 'Bir pencere, bir gölge, bir parıltı.', tone: 'sakinlik' },
  { id: 'sessizlik2', text: 'Bugün en çok hangi sessizliği sevdim?', hint: 'Kalabalık içindeki sessizlik de olur.', tone: 'sakinlik' },
  { id: 'esik', text: 'Bugün bir eşikten geçtim mi?', hint: 'Küçük bir başlangıç ya da bitiş.', tone: 'cesaret' },
  { id: 'izin2', text: 'Bugün kendime söylediğim en nazik cümle?', hint: 'Söyleyemediysen şimdi yaz.', tone: 'minnet' },
  { id: 'arkadas2', text: 'Bugün kiminle konuşmak iyi geldi?', hint: 'Kısa bir mesaj bile sayılır.', tone: 'minnet' },
  { id: 'sinir3', text: 'Bugün sınırımı koruduğum bir an?', hint: 'Hayır demek de bir bakım.', tone: 'cesaret' },
  { id: 'merak2', text: 'Bugün aklımı kurcalayan bir soru?', hint: 'Cevabı aramak zorunda değilsin.', tone: 'merak' },
  { id: 'beden2', text: 'Bugün bedenimde en çok neresi rahattı?', hint: 'Bir parmağın ucundan bir nefese.', tone: 'sakinlik' },
  { id: 'uyku', text: 'Dün gece rüyamda ne vardı?', hint: 'Hatırlamıyorsan hissini yaz.', tone: 'merak' },
  { id: 'yarin2', text: 'Yarın için kendime bırakmak istediğim not?', hint: 'Bir cümle, bir kelime, bir çizgi.', tone: 'minnet' },
  { id: 'kucuk2', text: 'Bugün fark ettiğim küçük bir güzellik?', hint: 'Gözden kaçmasın diye yaz.', tone: 'minnet' },
  { id: 'zaman', text: 'Bugün zamanı en iyi nasıl kullandım?', hint: 'Bir iş, bir mola, bir bekleyiş.', tone: 'merak' },
  { id: 'kayip', text: 'Bugün neyi kaybettim, neyi buldum?', hint: 'Eşya değil; bir duygu da olabilir.', tone: 'cesaret' },
  { id: 'gokyuzu', text: 'Bugün gökyüzü nasıldı?', hint: 'Rengi, bulutu, sessizliği.', tone: 'sakinlik' },
  { id: 'kahkaha', text: 'Bugün beni güldüren bir cümle?', hint: 'Saçma olanlar en iyisi.', tone: 'mizah' },
  { id: 'sukran', text: 'Bugün minnettar olduğum bir şey?', hint: 'Çok küçük bir şey olabilir.', tone: 'minnet' },
  { id: 'niyet', text: 'Yarın tek bir niyetim ne?', hint: 'Yapılabilir ve nazik olsun.', tone: 'cesaret' },
  { id: 'kutu', text: 'Bugün hangi kutuyu açtım, içinden ne çıktı?', hint: 'Gerçek kutu olmak zorunda değil.', tone: 'mizah' },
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
