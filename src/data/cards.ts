/**
 * 0.22.0 · Küçük Kartlar.
 * Kehanet değil; gün içinde bir kez dönüp bakılacak kısa bir hatırlatıcı.
 * Her gün deterministik olarak bir kart seçilir; aynı gün aynı kart gelir.
 */
export type CardFamily = 'cesaret' | 'sakinlik' | 'bag' | 'merak';

export interface CardFamilyMeta {
  name: string;
  color: string;
  soft: string;
  mark: string;
}

export const CARD_FAMILIES: Record<CardFamily, CardFamilyMeta> = {
  cesaret: { name: 'Cesaret', color: '#E9B76B', soft: 'rgba(233,183,107,0.12)', mark: '▲' },
  sakinlik: { name: 'Sakinlik', color: '#9CC8B8', soft: 'rgba(156,200,184,0.12)', mark: '◯' },
  bag: { name: 'Bağ', color: '#E8A0B4', soft: 'rgba(232,160,180,0.12)', mark: '❖' },
  merak: { name: 'Merak', color: '#A99BE0', soft: 'rgba(169,155,224,0.12)', mark: '✦' },
};

export interface OracleCard {
  id: string;
  family: CardFamily;
  title: string;
  line: string;
  action: string;
}

export const CARD_DECK: OracleCard[] = [
  { id: 'cesaret-01', family: 'cesaret', title: 'İlk Adım', line: 'Küçük bir adım da yön değiştirir.', action: 'Bugün bir şeyi iki dakika erken başlat.' },
  { id: 'cesaret-02', family: 'cesaret', title: 'Ses', line: 'Söylemediğin cümle içinde büyür.', action: 'Bugün bir cümleyi yüksek sesle söyle.' },
  { id: 'cesaret-03', family: 'cesaret', title: 'Hayır', line: 'Hayır, bazen en nazik cümledir.', action: 'Bir isteğe nazikçe hayır de.' },
  { id: 'cesaret-04', family: 'cesaret', title: 'Deneme', line: 'İlk deneme bitmiş sayılmaz.', action: 'Bir şeyi ilk kez dene ve sonucu not et.' },
  { id: 'cesaret-05', family: 'cesaret', title: 'Soru', line: 'Sormak, bilmediğini kabul etmektir.', action: 'Merak ettiğin bir soruyu sor.' },
  { id: 'cesaret-06', family: 'cesaret', title: 'Karar', line: 'Kararsızlık da bir karardır.', action: 'Bir seçeneği bugün seç ve arkasında dur.' },
  { id: 'cesaret-07', family: 'cesaret', title: 'Sınır', line: 'Sınır, ilişkiyi bitirmez; korur.', action: 'Bir sınırını sakin bir dille söyle.' },
  { id: 'cesaret-08', family: 'cesaret', title: 'Düşme', line: 'Düşmek, yönünü görmenin bir yolu.', action: 'Bugün bir hatanı yargılamadan yaz.' },
  { id: 'cesaret-09', family: 'cesaret', title: 'Yavaş', line: 'Acele etmeyen cesaret de cesarettir.', action: 'Bir işi bugün normalden yavaş yap.' },
  { id: 'cesaret-10', family: 'cesaret', title: 'Teklif', line: 'İstemek, zayıflık değil.', action: 'Birinden bir konuda yardım iste.' },
  { id: 'cesaret-11', family: 'cesaret', title: 'Değişim', line: 'Değişim, eskiyi suçlamadan başlar.', action: 'Bugün küçük bir alışkanlığını değiştir.' },
  { id: 'cesaret-12', family: 'cesaret', title: 'Görünmek', line: 'Görünmek, mükemmel olmak değildir.', action: 'Bir grupta bir fikrini söyle.' },
  { id: 'cesaret-13', family: 'cesaret', title: 'Son', line: 'Bitirmek de bir başlangıçtır.', action: 'Yarım kalan bir işi bugün kapat.' },

  { id: 'sakinlik-01', family: 'sakinlik', title: 'Nefes', line: 'Bir nefes, her şeyi durdurmaya yeter.', action: 'Dört saniye al, altı saniye ver.' },
  { id: 'sakinlik-02', family: 'sakinlik', title: 'Sessizlik', line: 'Sessizlik boş değil; doluyor.', action: 'Bir dakika hiçbir şey yapmadan otur.' },
  { id: 'sakinlik-03', family: 'sakinlik', title: 'Yavaşlık', line: 'Yavaşlamak, geride kalmak değil.', action: 'Bir bardak çayı acele etmeden iç.' },
  { id: 'sakinlik-04', family: 'sakinlik', title: 'Toprak', line: 'Kökler görünmez ama taşır.', action: 'Ayaklarını yere bas ve üç nefes al.' },
  { id: 'sakinlik-05', family: 'sakinlik', title: 'Gece', line: 'Gecenin de kendi işi var.', action: 'Yatmadan önce ekranı bir kenara bırak.' },
  { id: 'sakinlik-06', family: 'sakinlik', title: 'Su', line: 'Su, yolunu zorlamadan bulur.', action: 'Bir bardak suyu yudum yudum iç.' },
  { id: 'sakinlik-07', family: 'sakinlik', title: 'Boşluk', line: 'Her boşluğa bir şey koymak zorunda değilsin.', action: 'Beş dakika plan yapmadan otur.' },
  { id: 'sakinlik-08', family: 'sakinlik', title: 'Doku', line: 'Bedenin bugün sana ne söylüyor?', action: 'Bir dakika omuzlarını gevşet.' },
  { id: 'sakinlik-09', family: 'sakinlik', title: 'Gökyüzü', line: 'Bulutlar geçer; gökyüzü kalır.', action: 'Bir dakika gökyüzüne bak.' },
  { id: 'sakinlik-10', family: 'sakinlik', title: 'Nefes ritmi', line: 'Nefes, kontrol etmeden de düzgün.', action: 'Nefesini saymadan üç tur al.' },
  { id: 'sakinlik-11', family: 'sakinlik', title: 'Sıcaklık', line: 'Küçük bir sıcaklık, günü taşır.', action: 'Ellerini bir bardağın etrafına sar.' },
  { id: 'sakinlik-12', family: 'sakinlik', title: 'Dinlenme', line: 'Dinlenmek, hak etmekle ilgili değil.', action: 'On dakika hiçbir iş yapma.' },
  { id: 'sakinlik-13', family: 'sakinlik', title: 'Kapanış', line: 'Günü kapatmak da bir pratik.', action: 'Bugünü tek bir cümleyle kapat.' },

  { id: 'bag-01', family: 'bag', title: 'Hatırlama', line: 'Aklına gelen biri, bir davettir.', action: 'Aklına gelen birine kısa bir mesaj at.' },
  { id: 'bag-02', family: 'bag', title: 'Teşekkür', line: 'Teşekkür, somut olduğunda yerleşir.', action: 'Birine neden teşekkür ettiğini söyle.' },
  { id: 'bag-03', family: 'bag', title: 'Dinleme', line: 'Dinlemek, cevap hazırlamamaktır.', action: 'Birini bölmeden dinle.' },
  { id: 'bag-04', family: 'bag', title: 'Yakınlık', line: 'Yakınlık, küçük dozlarda büyür.', action: 'Yakınına bir not bırak.' },
  { id: 'bag-05', family: 'bag', title: 'Eski dost', line: 'Eski bir bağ, bir cümleyle tazelenir.', action: 'Eski bir arkadaşına yaz.' },
  { id: 'bag-06', family: 'bag', title: 'Aile', line: 'Aile, seçmediğin bir başlangıç.', action: 'Bir aile üyesini ara.' },
  { id: 'bag-07', family: 'bag', title: 'İzin', line: 'İzin istemek, saygının sesi.', action: 'Birine sarılmadan önce izin iste.' },
  { id: 'bag-08', family: 'bag', title: 'Sınır', line: 'Yakın olmak, sınırsız olmak değil.', action: 'Bir yakınına bir sınırını söyle.' },
  { id: 'bag-09', family: 'bag', title: 'Paylaş', line: 'Paylaşılan sevinç çoğalır.', action: 'Bugünün iyi haberini birine anlat.' },
  { id: 'bag-10', family: 'bag', title: 'Merak', line: 'Birini tanımak, ona soru sormaktır.', action: 'Birine çocukken neyi sevdiğini sor.' },
  { id: 'bag-11', family: 'bag', title: 'Varlık', line: 'Bazen çözüm değil, varlık yeter.', action: 'Birine sadece yanında olduğunu söyle.' },
  { id: 'bag-12', family: 'bag', title: 'Küçük iyilik', line: 'İyilik, büyük olmak zorunda değil.', action: 'Birine küçük bir iyilik yap.' },
  { id: 'bag-13', family: 'bag', title: 'Veda', line: 'Veda da bir bağ kurma biçimi.', action: 'Birine onun için değerli olduğunu söyle.' },

  { id: 'merak-01', family: 'merak', title: 'Soru', line: 'İyi soru, cevaptan uzun yaşar.', action: 'Bugün bir soruya cevap ara.' },
  { id: 'merak-02', family: 'merak', title: 'Yol', line: 'Aynı yol, farklı bir gözle yeni.', action: 'Farklı bir yoldan eve dön.' },
  { id: 'merak-03', family: 'merak', title: 'Kelime', line: 'Bir kelime, yeni bir kapı.', action: 'Bilmediğin bir kelimeyi öğren.' },
  { id: 'merak-04', family: 'merak', title: 'Ses', line: 'Dinlemek, duymaktan fazlası.', action: 'Bir dakika sadece sesleri dinle.' },
  { id: 'merak-05', family: 'merak', title: 'Renk', line: 'Renk, ruh halinin sessiz dili.', action: 'Bugünün rengini seç ve not et.' },
  { id: 'merak-06', family: 'merak', title: 'Doku', line: 'Dokunmak, dünyayı tanımanın eski yolu.', action: 'Bir yaprağa dokun ve tarif et.' },
  { id: 'merak-07', family: 'merak', title: 'Koku', line: 'Koku, en eski hatıra.', action: 'Bugün bir kokuyu fark et.' },
  { id: 'merak-08', family: 'merak', title: 'Tat', line: 'Yavaş yemek, tadı geri verir.', action: 'Bir lokmayı yavaşça ye.' },
  { id: 'merak-09', family: 'merak', title: 'Harita', line: 'Bilmediğin bir yer, yeni bir ben.', action: 'Haritada hiç gitmediğin bir yeri işaretle.' },
  { id: 'merak-10', family: 'merak', title: 'Kitap', line: 'Rastgele bir sayfa, planlanmamış bir ders.', action: 'Bir kitabı rastgele aç ve bir sayfa oku.' },
  { id: 'merak-11', family: 'merak', title: 'Gözlem', line: 'Bakmak ile görmek arasında bir seçim var.', action: 'Bir dakika bir şeyi dikkatle izle.' },
  { id: 'merak-12', family: 'merak', title: 'Deney', line: 'Küçük deney, büyük cesaret.', action: 'Bugün bir şeyi farklı bir yolla yap.' },
  { id: 'merak-13', family: 'merak', title: 'Şaşkınlık', line: 'Şaşırmak, hâlâ canlı olduğunun işareti.', action: 'Bugün seni şaşırtan bir şeyi yaz.' },
];

export const CARD_BY_ID: Record<string, OracleCard> = Object.fromEntries(CARD_DECK.map((card) => [card.id, card]));

export function cardForDay(day: string): OracleCard {
  let hash = 0;
  for (let i = 0; i < day.length; i += 1) hash = (hash * 31 + day.charCodeAt(i)) % 100000;
  return CARD_DECK[hash % CARD_DECK.length];
}
