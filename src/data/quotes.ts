export interface Quote {
  text: string;
  author: string;
}

/** Kısa, nazik cümleler. Kimseyi zorlamaz; sadece yanında durur. */
export const QUOTES: Quote[] = [
  { text: 'Küçük bir şey yapmak, hiçbir şey yapmamaktan iyidir.', author: 'Kutucuk' },
  { text: 'Cesaret, korkunun yokluğu değil; korkuyla birlikte bir adım atabilmek.', author: 'Nelson Mandela' },
  { text: 'Bugün yapabildiğin kadar. Yarın yine bakarsın.', author: 'Kutucuk' },
  { text: 'Bir nefes, bir adım, bir kutu.', author: 'Kutucuk' },
  { text: 'Başlamak, bitirmenin yarısı değil; sadece başlamak.', author: 'Kutucuk' },
  { text: 'Kendine karşı nazik olmak da bir emektir.', author: 'Kutucuk' },
  { text: 'Zor günler, zayıf günler değildir.', author: 'Kutucuk' },
  { text: 'Her gün aynı olmak zorunda değil. Ritim de nefes gibidir.', author: 'Kutucuk' },
  { text: 'Küçük bir merak, büyük bir kapı aralayabilir.', author: 'Kutucuk' },
  { text: 'Yaptığın şeyi sevmiyorsan, yaptığın şeyi küçült; bırakma.', author: 'Kutucuk' },
  { text: 'Bugünün kutusu dününkinden farklı olabilir. Bu iyi bir şey.', author: 'Kutucuk' },
  { text: 'İnsan, tekrar ettiği şeylerden ibaret değildir; denediği şeylerden de oluşur.', author: 'Kutucuk' },
  { text: 'Bir şeyi bitirmek için mükemmel olması gerekmiyor.', author: 'Kutucuk' },
  { text: 'Sessizlik de bir cevaptır; kendine alan aç.', author: 'Kutucuk' },
  { text: 'Bugün birine iyi gelmek, sana da iyi gelebilir.', author: 'Kutucuk' },
  { text: 'Alışkanlık, iradeyi yormadan ilerlemenin yoludur.', author: 'Kutucuk' },
  { text: 'Kendini yeniden başlatmak için geç kalmış sayılmazsın.', author: 'Kutucuk' },
  { text: 'Bir adım attıysan, bugün boş geçmedi.', author: 'Kutucuk' },
  { text: 'Hayat, planladığın şeylerle sürprizlerin arasında bir yerde.', author: 'Kutucuk' },
  { text: 'Merak ettiğin şeyin peşinden git; küçük bir deneme yeter.', author: 'Kutucuk' },
  { text: 'Bugün sadece nefes almak da bir başarı olabilir.', author: 'Kutucuk' },
  { text: 'Kendine bir iyilik yap: yavaşla.', author: 'Kutucuk' },
  { text: 'Herkesin hızı başka. Seninki de geçerli.', author: 'Kutucuk' },
  { text: 'Bir kutuyu açmak, bilinmeyene küçük bir evet demektir.', author: 'Kutucuk' },
  { text: 'Bugün yaptığın en küçük şey, yarının temeli olabilir.', author: 'Kutucuk' },
  { text: 'Kendine güven, kanıt biriktirerek büyür.', author: 'Kutucuk' },
  { text: 'Zorlandığın yerde durmak da bir bilgeliktir.', author: 'Kutucuk' },
  { text: 'Bir şeyi ertelemek, ondan vazgeçtiğin anlamına gelmez.', author: 'Kutucuk' },
  { text: 'İyi bir gün, büyük bir gün olmak zorunda değil.', author: 'Kutucuk' },
  { text: 'Bugün kimi güldürdün? Belki de en önemli iş buydu.', author: 'Kutucuk' },
  { text: 'Denediğin her şey, senin hikâyenin bir parçası.', author: 'Kutucuk' },
  { text: 'Küçük kutular, büyük bir yıl eder.', author: 'Kutucuk' },
  { text: 'Bir mola, vazgeçmek değildir.', author: 'Kutucuk' },
  { text: 'Bugün kendine bir soru sor; cevabı yarın da arayabilirsin.', author: 'Kutucuk' },
  { text: 'Alışkanlıklar sessizdir; sonuçları yüksek sesle konuşur.', author: 'Kutucuk' },
  { text: 'Yapabileceğinin en iyisi, bugünkü en iyin; yarın değişebilir.', author: 'Kutucuk' },
  { text: 'Küçük bir nezaket, günün tamamını taşıyabilir.', author: 'Kutucuk' },
  { text: 'Kendini dinlemek için kulak değil, biraz sessizlik gerekir.', author: 'Kutucuk' },
  { text: 'Bugün bir şeyi denedin. Bu, dünkü senden farklı bir yer.', author: 'Kutucuk' },
  { text: 'Kutucuk seni yargılamaz; sadece bekler.', author: 'Kutucuk' },
];

export function quoteForDay(day: string): Quote {
  let hash = 0;
  for (let i = 0; i < day.length; i += 1) hash = (hash * 31 + day.charCodeAt(i)) % 100003;
  return QUOTES[hash % QUOTES.length];
}
