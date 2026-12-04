import type { CategoryId, Difficulty, DurationBucket, Hours, Place, SocialLevel, Task } from '../types';
import type { SeasonId } from './seasons';
import { STORY_TASKS } from './story';
import { WAVE_SEEDS } from './taskWave';

export interface CategoryMeta {
  id: CategoryId;
  name: string;
  short: string;
  icon: 'users' | 'activity' | 'brain' | 'palette' | 'heart' | 'sparkles';
  color: string;
  soft: string;
  blurb: string;
  subs: Record<string, string>;
}

export const CATEGORIES: Record<CategoryId, CategoryMeta> = {
  sosyal: {
    id: 'sosyal',
    name: 'Sosyal Cesaret',
    short: 'Sosyal',
    icon: 'users',
    color: '#6EA8FE',
    soft: 'rgba(110,168,254,.14)',
    blurb: 'Küçük temaslar, büyük cesaretler. Kimseye borçlu hissetmeden.',
    subs: {
      yabanci: 'Yabancıyla temas',
      arkadas: 'Arkadaşa ulaş',
      grup: 'Grup içinde görün',
      sinir: 'Sınır koy',
      iletisim: 'Sohbet başlat',
    },
  },
  beden: {
    id: 'beden',
    name: 'Beden',
    short: 'Beden',
    icon: 'activity',
    color: '#6EE7B7',
    soft: 'rgba(110,231,183,.13)',
    blurb: 'Bedenini duy, birkaç dakika hareket et, nefes al.',
    subs: {
      hareket: 'Hareket',
      dinlenme: 'Dinlenme',
      su: 'Su & beslenme',
      durus: 'Duruş & nefes',
    },
  },
  zihin: {
    id: 'zihin',
    name: 'Zihin',
    short: 'Zihin',
    icon: 'brain',
    color: '#C4B5FD',
    soft: 'rgba(196,181,253,.14)',
    blurb: 'Dikkatini geri al. Bir sayfa, bir cümle, bir dakika sessizlik.',
    subs: {
      okuma: 'Okuma',
      yazma: 'Yazma',
      sessizlik: 'Sessizlik',
      ogrenme: 'Öğrenme',
    },
  },
  yaraticilik: {
    id: 'yaraticilik',
    name: 'Yaratıcılık',
    short: 'Yaratıcı',
    icon: 'palette',
    color: '#FCA5A5',
    soft: 'rgba(252,165,165,.13)',
    blurb: 'Mükemmel olmayan bir şey üret. Üretmek iyi gelir.',
    subs: {
      foto: 'Fotoğraf',
      cizim: 'Çizim & yazı',
      ses: 'Ses',
      muzik: 'Müzik',
      duzen: 'Düzen',
    },
  },
  iliski: {
    id: 'iliski',
    name: 'İlişki',
    short: 'İlişki',
    icon: 'heart',
    color: '#FDA4AF',
    soft: 'rgba(253,164,175,.14)',
    blurb: 'Biri aklına geldiyse, bu bir işaret. Küçük bir temas yeter.',
    subs: {
      aile: 'Aile',
      dost: 'Eski dost',
      romantik: 'Yakınlık',
      nezaket: 'Nezaket',
    },
  },
  gizem: {
    id: 'gizem',
    name: 'Gizemli & Komik',
    short: 'Gizemli',
    icon: 'sparkles',
    color: '#FCD34D',
    soft: 'rgba(252,211,77,.13)',
    blurb: 'Ciddiyeti bir kenara bırak. Bugün biraz saçmalamak serbest.',
    subs: {
      kacis: 'Küçük kaçış',
      absurt: 'Absürt görev',
      surpriz: 'Sürpriz',
      kendine: 'Kendine şaka',
    },
  },
};

export const CATEGORY_ORDER: CategoryId[] = ['sosyal', 'beden', 'zihin', 'yaraticilik', 'iliski', 'gizem'];

/** Kart ve şeritlerde kullanılan kısa kategori simgeleri. */
export const CATEGORY_EMOJI: Record<CategoryId, string> = {
  sosyal: '🤝',
  beden: '🌱',
  zihin: '🧠',
  yaraticilik: '🎨',
  iliski: '💛',
  gizem: '🔮',
};

type Extra = {
  money?: true;
  place?: Place;
  photo?: true;
  hours?: Hours;
  cooldown?: number;
  minAge?: number;
  flags?: string;
};

type Seed = [text: string, sub: string, dur: 0 | 1 | 2, diff: Difficulty, social: SocialLevel, extra?: Extra];

const DURATIONS: DurationBucket[] = ['kisa', 'orta', 'uzun'];

/**
 * Görev havuzu. Her satır: [metin, alt kategori, süre (0=2dk, 1=10dk, 2=30dk+),
 * zorluk 1-5, sosyallik 0-3, ek alanlar].
 * Editör kuralları: tek cümle, davet kipi, ölçülebilir, korkutma yok.
 */
const SEEDS: Record<CategoryId, Seed[]> = {
  sosyal: [
    ['Bir yabancıya içten bir iltifat et', 'yabanci', 1, 3, 3, { place: 'disari' }],
    ['Kasiyere iyi günler de ve göz teması kur', 'yabanci', 1, 2, 3, { place: 'disari' }],
    ['Birine gerçek bir soru sor ve cevabını dinle', 'iletisim', 1, 2, 2],
    ['Bir tanıdığına teşekkür mesajı at', 'arkadas', 0, 1, 1],
    ['Bir sohbeti ilk sen başlat', 'iletisim', 1, 3, 2],
    ['Birine yol sor, biliyor olsan bile', 'yabanci', 0, 2, 3, { place: 'disari' }],
    ['Bir arkadaşını çay içmeye davet et', 'arkadas', 1, 2, 1, { money: true, place: 'disari' }],
    ['Birine nasılsın diye sor ve gerçekten dinle', 'iletisim', 1, 2, 2],
    ['Bugün birine küçük bir not bırak', 'arkadas', 0, 2, 1],
    ['Market çalışanına kolay gelsin de', 'yabanci', 0, 1, 2, { place: 'disari' }],
    ['Bir komşuna selam ver', 'yabanci', 0, 1, 2, { place: 'disari' }],
    ['Asansörde biriyle göz teması kur ve gülümse', 'yabanci', 0, 2, 3],
    ['Birine fotoğrafta iyi çıktığını söyle', 'arkadas', 0, 1, 1],
    ['Bir toplantıda ya da derste bir soru sor', 'grup', 1, 4, 2],
    ['Bir arkadaşına sesli mesaj at', 'arkadas', 0, 1, 1],
    ['Birine bir şey öğret', 'grup', 1, 2, 2],
    ['Bir arkadaşının iyi bir özelliğini yüzüne söyle', 'arkadas', 0, 2, 1],
    ['Birinden bir kitap ya da dizi önerisi iste', 'iletisim', 0, 2, 1],
    ['Bir tanıdığına doğum gününü hatırlatan bir mesaj at', 'arkadas', 0, 2, 1],
    ['Girerken arkandan gelen birine kapıyı tut', 'yabanci', 0, 1, 2, { place: 'disari' }],
    ['Bir dükkânda çalışana bir ürün hakkında fikir sor', 'yabanci', 1, 3, 3, { place: 'disari' }],
    ['İki arkadaşını birbiriyle tanıştır', 'grup', 0, 3, 1],
    ['Bir grup sohbetine bir soru bırak', 'grup', 0, 2, 1],
    ['Konuşurken 10 saniye göz temasını koru', 'iletisim', 0, 3, 2],
    ['Bir hizmet çalışanına ismiyle teşekkür et', 'yabanci', 0, 2, 3, { place: 'disari' }],
    ['Bir arkadaşına görünüşü dışında bir iltifat et', 'arkadas', 0, 2, 1],
    ['Kuyrukta arkandakiyle kısa bir sohbet başlat', 'yabanci', 1, 4, 3, { place: 'disari' }],
    ['Birine yardım edebilir miyim diye sor', 'yabanci', 0, 2, 2],
    ['Sosyal medyada bir yoruma nazik bir cevap yaz', 'iletisim', 0, 2, 0],
    ['Bir arkadaşını arayıp sadece hal hatır sor', 'arkadas', 1, 2, 1],
    ['Birine bir şarkı öner ve nedenini söyle', 'arkadas', 0, 1, 1],
    ['Grupta bir cümle de sen söyle', 'grup', 0, 3, 2],
    ['Sipariş verirken göz teması kur ve net konuş', 'yabanci', 0, 2, 3, { place: 'disari' }],
    ['Nazikçe hayır de: istemediğin bir şeyi reddet', 'sinir', 1, 4, 2],
    ['Bir isteği ertelemeden cevapla', 'sinir', 0, 2, 1],
    ['Nazikçe farklı düşündüğünü söyle', 'sinir', 1, 4, 2],
    ['Birine kibar bir geri bildirim ver', 'iletisim', 1, 4, 2],
    ['Birinin adını sor ve hatırlamaya çalış', 'yabanci', 0, 2, 3],
    ['Bir yabancıya saati sor', 'yabanci', 0, 1, 3, { place: 'disari' }],
    ['Kafede çalışana menüde bir şey öner', 'yabanci', 0, 3, 3, { place: 'disari', money: true }],
    ['Bir arkadaşını grup sohbetine davet et', 'grup', 0, 1, 0],
    ['Tanımadığın birine merhaba de', 'yabanci', 0, 2, 3, { place: 'disari' }],
    ['Birinin hikâyesini bölmeden dinle', 'iletisim', 1, 2, 2],
    ['Birine teşekkür et ve nedenini de söyle', 'arkadas', 0, 2, 1],
    ['Bugün birine cesaret ver', 'arkadas', 0, 2, 1],
    ['Birinin emeğine iltifat et', 'arkadas', 0, 2, 1],
    ['Bir yabancıya gülümse ve güzel bir gün dile', 'yabanci', 0, 2, 3, { place: 'disari' }],
    ['Telefonda bir tanıdığınla 2 dakika konuş', 'arkadas', 0, 2, 1],
    ['Katıldığın bir topluluğa yorum yaz', 'grup', 0, 2, 0],
    ['Bir arkadaşına bir konuda yardım iste', 'iletisim', 0, 3, 1],
    ['Bir tanıdığına bugünü nasıl geçti diye sor', 'iletisim', 0, 1, 1],
    ['Birine bir tavsiye ver', 'arkadas', 0, 2, 1],
    ['Birinin sözünü tamamla ve onayla', 'iletisim', 0, 1, 2],
    ['Hava hakkında kısa bir sohbet başlat', 'yabanci', 0, 2, 3],
    ['Bir arkadaşına aklıma geldin yaz', 'arkadas', 0, 1, 1],
    ['Birine bir kahve ısmarla', 'iletisim', 1, 3, 2, { money: true, place: 'disari' }],
    ['Birinin gözlerine bakarak teşekkür et', 'iletisim', 0, 2, 2],
  ],
  beden: [
    ['10 dakika yürü', 'hareket', 1, 1, 0],
    ['20 squat yap', 'hareket', 0, 2, 0],
    ['Bugün asansör yerine merdiven kullan', 'hareket', 0, 2, 0],
    ['5 dakika esne', 'hareket', 0, 1, 0],
    ['2 bardak su iç ve bunu fark et', 'su', 0, 1, 0],
    ['10 dakika güneşe çık', 'dinlenme', 1, 1, 0, { place: 'disari', hours: 'gunduz' }],
    ['Telefonunu 1 saat ters çevir', 'dinlenme', 2, 3, 0],
    ['Bugün 15 dakika erken yat', 'dinlenme', 1, 2, 0, { hours: 'aksam' }],
    ['10 derin nefes al, sayarak', 'durus', 0, 1, 0],
    ['1 dakika durup duruşunu düzelt', 'durus', 0, 1, 0],
    ['20 jumping jack yap', 'hareket', 0, 2, 0],
    ['1 dakika plank yap', 'hareket', 0, 3, 0],
    ['30 saniye tek ayak üstünde dur', 'hareket', 0, 2, 0],
    ['5 dakika dans et', 'hareket', 0, 2, 0],
    ['10 dakika sessiz yürüyüş yap', 'dinlenme', 1, 1, 0],
    ['Omuzlarına 2 dakika masaj yap', 'dinlenme', 0, 1, 0],
    ['10 duvar şınavı yap', 'hareket', 0, 2, 0],
    ['1 dakika boyunca gerin', 'hareket', 0, 1, 0],
    ['Gözlerini 30 saniye kapat ve dinlendir', 'dinlenme', 0, 1, 0],
    ['Bir bardak suyu yavaşça iç', 'su', 0, 1, 0],
    ['5 dakika tempolu yürü', 'hareket', 1, 2, 0],
    ['10 dakika ayakta dur, oturma', 'hareket', 1, 2, 0],
    ['2 dakika yerinde say', 'hareket', 0, 1, 0],
    ['Bir durak önce in ve kalan yolu yürü', 'hareket', 1, 3, 0, { place: 'disari' }],
    ['15 dakika telefonuna bakmadan yürü', 'dinlenme', 2, 3, 0, { place: 'disari' }],
    ['10 squat yap, 10 saniye dinlen, bir tur daha', 'hareket', 1, 3, 0],
    ['5 dakika temel yoga duruşları dene', 'hareket', 1, 2, 0],
    ['Otururken sırtını dik tut ve fark et', 'durus', 0, 1, 0],
    ['Bugün 20 kez derin nefes al', 'durus', 0, 1, 0],
    ['Yürürken 100 adım say', 'hareket', 0, 1, 0],
    ['2 dakika esneme molası ver', 'hareket', 0, 1, 0],
    ['4 saniye al, 4 saniye tut, 4 saniye ver', 'durus', 0, 2, 0],
    ['10 dakika müzikle hareket et', 'hareket', 1, 2, 0],
    ['Bir arkadaşınla yürüyüş planla', 'hareket', 0, 2, 1],
    ['Uyku saatini 30 dakika öne al', 'dinlenme', 0, 3, 0, { hours: 'aksam' }],
    ['Yatmadan önce telefonunu uzağa koy', 'dinlenme', 0, 2, 0, { hours: 'aksam' }],
    ['Bugün 7 saat uyumayı hedefle', 'dinlenme', 2, 3, 0, { hours: 'aksam' }],
    ['Sabah 5 dakika gün ışığı al', 'dinlenme', 0, 1, 0, { place: 'disari', hours: 'sabah' }],
    ['Bugün 8 bardak su iç', 'su', 2, 2, 0],
    ['Bir meyve ye ve tadını fark et', 'su', 0, 1, 0],
    ['Yemek yerken telefonu bırak', 'su', 0, 2, 0],
    ['1 dakika göz egzersizi yap', 'dinlenme', 0, 1, 0],
    ['10 dakika hafif tempoda koş', 'hareket', 1, 4, 0],
    ['30 saniye zıpla ve gül', 'hareket', 0, 2, 0],
    ['Bugün bir yere yürüyerek git', 'hareket', 2, 2, 0, { place: 'disari' }],
    ['Sırtını duvara yasla, 1 dakika dur', 'durus', 0, 2, 0],
    ['5 dakika sessizce dışarıda yürü', 'dinlenme', 0, 1, 0, { place: 'disari' }],
    ['Bugün bir kez yüz kaslarını gevşet', 'durus', 0, 1, 0],
    ['1 dakika boyunca nefesini dinle', 'durus', 0, 1, 0],
    ['Bugün 15 dakika öğle uykusu dene', 'dinlenme', 1, 2, 0],
    ['2 dakika boyun ve omuz esnet', 'hareket', 0, 1, 0],
    ['Bugün 3 öğünde de sebze ekle', 'su', 2, 3, 0],
    ['Adımlarını 2.000 artır', 'hareket', 2, 2, 0],
    ['1 dakika duvar kenarında otur ve nefes al', 'durus', 0, 1, 0],
    ['Gün içinde 3 kez 1 dakikalık mola ver', 'dinlenme', 2, 2, 0],
  ],
  zihin: [
    ['3 sayfa kitap oku', 'okuma', 1, 1, 0],
    ['Bugün tek bir cümle yaz', 'yazma', 0, 1, 0],
    ['5 dakika hiçbir şey yapmadan otur', 'sessizlik', 0, 2, 0],
    ['Yeni bir kelime öğren ve cümlede kullan', 'ogrenme', 1, 2, 0],
    ['Bugün bir şeyi merak et ve araştır', 'ogrenme', 1, 1, 0],
    ['Telefonu 10 dakika başka odada bırak', 'sessizlik', 1, 3, 0],
    ['Bugün bir kararını neden aldığını yaz', 'yazma', 1, 3, 0],
    ['3 şey için minnettarlığını yaz', 'yazma', 0, 1, 0],
    ['Bir haberi iki farklı kaynaktan oku', 'ogrenme', 1, 2, 0],
    ['Bugün bir şeyi yapmamayı seç', 'sessizlik', 0, 2, 0],
    ['5 dakika gözlerini kapat ve dinle', 'sessizlik', 0, 1, 0],
    ['Bulunduğun odada 5 yeni detay bul', 'ogrenme', 0, 1, 0],
    ['İki satırlık bir şey ezberle', 'ogrenme', 1, 2, 0],
    ['10 dakika tek bir konuya odaklan', 'okuma', 1, 3, 0],
    ['İyi bildiğin bir konuyu birine anlat', 'ogrenme', 1, 2, 1],
    ['Bugün öğrendiğin bir şeyi not al', 'yazma', 0, 1, 0],
    ['İngilizce yeni bir kelime öğren', 'ogrenme', 0, 2, 0],
    ['3 dakika nefesini say', 'sessizlik', 0, 2, 0],
    ['5 dakika dik otur ve düşün', 'sessizlik', 0, 2, 0],
    ['Bugün bir düşünce günlüğü başlat', 'yazma', 1, 2, 0],
    ['Bir sorunu tersinden düşün', 'ogrenme', 1, 3, 0],
    ['25 dakika molasız tek iş yap', 'okuma', 2, 3, 0],
    ['3 dakika tek renk nesneleri fark et', 'sessizlik', 0, 1, 0],
    ['Bir kitabın kapağına bakıp içeriğini tahmin et', 'okuma', 0, 1, 0],
    ['Bir şarkının sözlerini dikkatle dinle', 'sessizlik', 0, 1, 0],
    ['Bir bilmece çöz', 'ogrenme', 0, 1, 0],
    ['10 dakika bildirimlerini kapat', 'sessizlik', 1, 2, 0],
    ['Bir cümleyi üç farklı şekilde söyle', 'yazma', 0, 2, 0],
    ['Bugün bir işi küçük parçalara böl', 'ogrenme', 0, 2, 0],
    ['Bir haritada yeni bir yer bul', 'ogrenme', 0, 1, 0],
    ['5 dakika sadece sesleri dinle', 'sessizlik', 0, 2, 0],
    ['Bir konuda 2 dakika kendi kendine konuş', 'sessizlik', 0, 3, 0],
    ['Bugün bir hatayı fark et ve not al', 'yazma', 0, 2, 0],
    ['Üç soru yaz: neden, nasıl, ne olurdu', 'yazma', 0, 2, 0],
    ['Bir kelimeyi 5 cümlede kullan', 'ogrenme', 1, 2, 0],
    ['Bugün yemeğini yavaş ye', 'sessizlik', 0, 1, 0],
    ['Bir kitaptan bir cümle seç ve ezberle', 'okuma', 1, 2, 0],
    ['Yeni bir konuda üç madde yaz', 'yazma', 1, 2, 0],
    ['Bir kavramı çizerek anlat', 'yazma', 1, 2, 0],
    ['Bugün bir soruyu 24 saat ertele', 'sessizlik', 0, 2, 0],
    ['Telefonsuz 15 dakika bekle', 'sessizlik', 1, 3, 0],
    ['Bir hikâyeyi beş cümlede özetle', 'yazma', 1, 2, 0],
    ['5 dakika hafıza oyunu oyna', 'ogrenme', 0, 1, 0],
    ['Bir kelime oyunu oyna', 'ogrenme', 0, 1, 0],
    ['Bugün tek bir işi tamamla', 'ogrenme', 1, 2, 0],
    ['10 dakika az ışıkta dinlen', 'sessizlik', 1, 1, 0],
    ['Bir bulmacanın kenarlarını tamamla', 'ogrenme', 1, 1, 0],
    ['Bugün bir şeyin nasıl çalıştığını öğren', 'ogrenme', 1, 2, 0],
    ['50den geriye doğru say', 'sessizlik', 0, 1, 0],
    ['Bugün bir şeyi not defterine çiz', 'yazma', 0, 1, 0],
    ['Bir dakika boyunca tek bir noktaya bak', 'sessizlik', 0, 2, 0],
  ],
  yaraticilik: [
    ['Seni gülümseten bir detayın fotoğrafını çek', 'foto', 0, 1, 0, { photo: true }],
    ['Bir şeyin kötü resmini çiz', 'cizim', 1, 2, 0],
    ['1 dakikalık ses kaydı: bugün nasıldı?', 'ses', 0, 1, 0],
    ['Bugün bir kelime uydur ve kullan', 'cizim', 0, 2, 1],
    ['Bir arkadaşına el yazısı not yaz', 'cizim', 1, 1, 1],
    ['En sevdiğin şarkıyı başkasına öner', 'muzik', 0, 1, 1],
    ['Bugün bir şeyi yeniden düzenle', 'duzen', 1, 1, 0],
    ['Bir fotoğrafı siyah-beyaz çek', 'foto', 0, 2, 0, { photo: true }],
    ['Bugün bir cümleyi İngilizce yaz', 'cizim', 0, 2, 0],
    ['Bir objeyi farklı bir amaçla kullan', 'duzen', 1, 3, 0],
    ['Kendi logonu çiz', 'cizim', 1, 2, 0],
    ['Bir kâğıda 10 çizgi çiz ve anlam ver', 'cizim', 1, 1, 0],
    ['Bir çoraptan kukla yap', 'duzen', 1, 2, 0],
    ['Bir kapak fotoğrafı tasarla', 'foto', 1, 2, 0, { photo: true }],
    ['Üç nesneyle bir hikâye yaz', 'cizim', 1, 2, 0],
    ['En sevdiğin sesi 10 saniye taklit et', 'ses', 0, 2, 0],
    ['Bir kelimeyi mırıldanarak söyle', 'muzik', 0, 1, 0],
    ['Kendi emojini çiz', 'cizim', 0, 1, 0],
    ['Bir bulut fotoğrafı çek ve isim ver', 'foto', 0, 1, 0, { photo: true }],
    ['Eski bir fotoğrafı yeniden canlandır', 'foto', 1, 2, 0],
    ['1 dakikalık bir şarkı mırıldan', 'muzik', 0, 1, 0],
    ['Bir kutu tasarla', 'cizim', 1, 1, 0],
    ['Bir cümleni en güzel yazınla yaz', 'cizim', 0, 1, 0],
    ['Bir arkadaşına fotoğraf gönder', 'foto', 0, 1, 1, { photo: true }],
    ['Aynı objenin üç farklı fotoğrafını çek', 'foto', 1, 2, 0, { photo: true }],
    ['Bugün bir kart hazırla', 'cizim', 1, 1, 1],
    ['Bir kelime bulmacası yaz', 'cizim', 1, 2, 0],
    ['En sevdiğin yeri çiz', 'cizim', 1, 1, 0],
    ['Masaya vurarak bir ritim yarat', 'muzik', 0, 1, 0],
    ['Sadece üç renk kullanarak bir şey çiz', 'cizim', 1, 2, 0],
    ['Bir manzarayı kelimelerle tarif et', 'cizim', 0, 1, 0],
    ['Günün rengini seç ve onu fotoğrafla', 'foto', 0, 1, 0, { photo: true }],
    ['Bir hayali mekân tasarla', 'cizim', 1, 2, 0],
    ['Bir şarkı listesi oluştur', 'muzik', 1, 1, 0],
    ['Eski bir fotoğrafı düzenle', 'foto', 1, 2, 0],
    ['Bir kelimeyi süsleyerek yaz', 'cizim', 0, 1, 0],
    ['30 saniye heykel gibi dur ve fotoğraf çek', 'foto', 0, 2, 1],
    ['Bir nesneye hikâye anlat', 'cizim', 1, 2, 0],
    ['5 dakika serbest yazı yaz', 'cizim', 0, 1, 0],
    ['Bir logoyu yeniden tasarla', 'cizim', 1, 3, 0],
    ['Kâğıttan uçak yap ve uçur', 'duzen', 0, 1, 0],
    ['Bir renk paleti seç', 'duzen', 0, 1, 0],
    ['Bir dize şiir yaz', 'cizim', 1, 2, 0],
    ['Kendi sesini kaydet ve dinle', 'ses', 0, 2, 0],
    ['Bir fotoğrafta beş daire bul', 'foto', 0, 1, 0],
    ['Bir gölge fotoğrafı çek', 'foto', 0, 2, 0, { photo: true }],
    ['Bir masalı yeniden sonlandır', 'cizim', 1, 2, 0],
    ['Bugün bir fikri çiz', 'cizim', 1, 2, 0],
    ['Bir çıkartma tasarla', 'cizim', 1, 2, 0],
    ['Bir fotoğrafını yeniden çerçevele', 'foto', 0, 1, 0, { photo: true }],
    ['Bir dize şarkı sözü yaz', 'muzik', 1, 2, 0],
  ],
  iliski: [
    ['Bir aile üyesini ara', 'aile', 1, 2, 1],
    ['Eski bir arkadaşa aklıma geldin yaz', 'dost', 0, 2, 1],
    ['Birine görünüşü dışında bir iltifat et', 'nezaket', 0, 2, 1],
    ['Birinin işini kolaylaştır', 'nezaket', 1, 2, 1],
    ['Birine bir şey öğret', 'aile', 1, 2, 1],
    ['Bir arkadaşına onu önemsediğini söyle', 'dost', 0, 2, 1],
    ['Birine borcunu nazikçe hatırlat', 'dost', 1, 3, 1],
    ['Bir aile fotoğrafına bak ve birini ara', 'aile', 1, 2, 1],
    ['Birine bir kitap ya da şarkı öner', 'dost', 0, 1, 1],
    ['Bugün birine yer ver', 'nezaket', 0, 2, 2, { place: 'disari' }],
    ['Bir aile üyesine fotoğraf gönder', 'aile', 0, 1, 1],
    ['Bir arkadaşın annesine selam söyle', 'aile', 0, 2, 1],
    ['Birine somut bir nedenle teşekkür et', 'nezaket', 0, 2, 1],
    ['Birine küçük bir not bırak', 'nezaket', 0, 1, 1],
    ['Bir arkadaşınla ortak bir plan yap', 'dost', 1, 2, 1],
    ['El yapımı küçük bir hediye hazırla', 'nezaket', 2, 2, 1],
    ['Bir büyüğüne bir soru sor', 'aile', 0, 2, 1],
    ['Bir kardeşine ya da kuzenine mesaj at', 'aile', 0, 1, 1],
    ['Birine yardım teklif et', 'nezaket', 0, 2, 1],
    ['Bir arkadaşını dinle, tavsiye verme', 'dost', 1, 2, 1],
    ['Birinin başarısını kutla', 'nezaket', 0, 1, 1],
    ['Aile yemeğine telefon götürme', 'aile', 1, 2, 1],
    ['Birine bir fotoğraf çek ve gönder', 'dost', 0, 1, 1],
    ['Birine onu düşündüğünü söyle', 'dost', 0, 2, 1],
    ['Bir arkadaşının hatırını sor', 'dost', 0, 1, 1],
    ['Birine bir tarif sor', 'aile', 0, 1, 1],
    ['Birine bir hikâye anlat', 'dost', 1, 2, 1],
    ['Bir aile üyesine teşekkür et', 'aile', 0, 1, 1],
    ['Birine bir söz ver ve tut', 'nezaket', 1, 3, 1],
    ['Bir arkadaşına küçük bir sürpriz yap', 'dost', 1, 2, 1],
    ['Bir komşuna yardım et', 'nezaket', 1, 2, 2],
    ['Birine bir şey paylaş', 'nezaket', 0, 1, 1],
    ['Birini bir konuda cesaretlendir', 'dost', 0, 2, 1],
    ['Bir arkadaşını evine davet et', 'dost', 2, 3, 1, { money: true }],
    ['Birine bir fotoğraf albümü göster', 'aile', 1, 1, 1],
    ['Bir aile büyüğüne nasıl olduğunu sor', 'aile', 0, 1, 1],
    ['Birine emeği hakkında iltifat et', 'nezaket', 0, 2, 1],
    ['Bir arkadaşınla eski bir anıyı konuş', 'dost', 1, 2, 1],
    ['Birine güvendiğini söyle', 'dost', 0, 2, 1],
    ['Bir tanıdığına yol göster', 'nezaket', 0, 2, 2],
    ['Birine iyi bir dilek gönder', 'nezaket', 0, 1, 1],
    ['İzin isteyip birine sarıl', 'dost', 0, 3, 1],
    ['Birine onun için burada olduğunu söyle', 'dost', 0, 2, 1],
    ['Birine bir oyun öğret', 'aile', 1, 2, 1],
    ['Birine çocukluk anısını sor', 'aile', 1, 2, 1],
    ['Bir aile üyesine sesli mesaj at', 'aile', 0, 1, 1],
    ['Birinin gününü güzelleştir', 'nezaket', 1, 2, 1],
    ['Birine kahve ısmarla', 'nezaket', 1, 2, 2, { money: true, place: 'disari' }],
    ['Bir arkadaşına bir kitap hediye et', 'dost', 1, 2, 1, { money: true }],
    ['Birine bir konuda teşekkür mektubu yaz', 'aile', 1, 2, 1],
  ],
  gizem: [
    ['Bugün farklı bir yoldan eve dön', 'kacis', 1, 2, 0, { place: 'disari' }],
    ['En sevmediğin şarkıyı sonuna kadar dinle', 'kendine', 1, 2, 0],
    ['Aynada kendine 10 saniye gülümse', 'kendine', 0, 1, 0],
    ['Bugün birine neden diye sor', 'absurt', 0, 2, 2],
    ['En sevdiğin yemeği başkasına ısmarla', 'surpriz', 1, 2, 1, { money: true, place: 'disari' }],
    ['Bugün bir şeyi yanlış yap ve gül', 'kendine', 0, 2, 0],
    ['Bir çocuk gibi 1 dakika zıpla', 'absurt', 0, 2, 0],
    ['Bugün bir kelimeyi sadece fısıldayarak söyle', 'absurt', 0, 1, 0],
    ['Telefonunda en eski fotoğrafı bul', 'kendine', 1, 1, 0],
    ['Bugün bir şeye neden olmasın de ve yap', 'absurt', 1, 2, 0],
    ['Bugün ters elinle bir cümle yaz', 'absurt', 0, 2, 0],
    ['Bugün yemeğini farklı sırayla ye', 'absurt', 0, 1, 0],
    ['Bugün bir eşyayı yerinden değiştir', 'surpriz', 0, 1, 0],
    ['Kendine bir takma ad tak', 'kendine', 0, 1, 0],
    ['Bugün bir sesi 10 saniye taklit et', 'absurt', 0, 1, 0],
    ['Gözlerin kapalı 1 dakika bir şey yap', 'absurt', 0, 2, 0],
    ['Bugün bir cümleyi şarkı gibi söyle', 'absurt', 0, 2, 0],
    ['Bugün bir arkadaşına bilmece sor', 'surpriz', 0, 2, 1],
    ['Bugün odanda beş yuvarlak şey bul', 'kendine', 0, 1, 0],
    ['Bugün burcunu oku ve gül', 'kendine', 0, 1, 0],
    ['Bugün 1 dakika bir hayvan gibi yürü', 'absurt', 0, 2, 0],
    ['Bugün bir yapboz parçası bul', 'kacis', 0, 1, 0],
    ['Bugün bir kelimeyi tersten söyle', 'absurt', 0, 1, 0],
    ['Bugün bir gölgeye isim ver', 'kendine', 0, 1, 0],
    ['Bugün bir şarkının ritmini masaya vur', 'absurt', 0, 1, 0],
    ['Bugün bir fotoğrafı baş aşağı çevir', 'absurt', 0, 1, 0],
    ['Bugün bir renk seç ve onu ara', 'kacis', 1, 1, 0],
    ['Bugün yeni bir kafe ya da dükkân keşfet', 'kacis', 2, 3, 0, { place: 'disari' }],
    ['Bugün bir sokak hayvanına selam ver', 'surpriz', 0, 1, 0, { place: 'disari' }],
    ['Bugün bir buluta isim ver', 'kendine', 0, 1, 0],
    ['Bugün ayı ya da bir yıldızı fotoğrafla', 'kacis', 1, 2, 0, { photo: true, place: 'disari', hours: 'gece' }],
    ['Bir kitabı rastgele aç ve bir cümle oku', 'kacis', 0, 1, 0],
    ['Bugün üç kelimeyi birleştir', 'absurt', 0, 2, 0],
    ['Bugün bir arkadaşına saçma bir soru sor', 'surpriz', 0, 1, 1],
    ['Bugün bir nesneye göz kırp', 'absurt', 0, 1, 0],
    ['Bugün bir cümleyi opera gibi söyle', 'absurt', 0, 2, 0],
    ['Bugün bir hikâyeyi tersten anlat', 'absurt', 1, 2, 1],
    ['Bugün 10 saniye hareketsiz kal', 'kendine', 0, 1, 0],
    ['Bugün bir şeyi kokusundan tanı', 'kendine', 0, 1, 0],
    ['Bugün bir çocuk oyunu oyna', 'kacis', 1, 2, 0],
    ['Bugün bir espri uydur', 'surpriz', 0, 2, 1],
    ['Bugün bir arkadaşına sürpriz mesaj at', 'surpriz', 0, 2, 1],
    ['Bugün bir kelimeyi sadece mimikle anlat', 'absurt', 0, 2, 1],
    ['Bugün bir şeyi üç kelimeyle anlat', 'absurt', 0, 1, 0],
    ['Bugün hayalindeki yeri çiz', 'kendine', 1, 1, 0],
    ['Bugün kendine bir ödül ver', 'surpriz', 1, 2, 0],
    ['Bugün bir şeyi ters yönden yap', 'absurt', 1, 2, 0],
  ],
};

/**
 * 2. dalga içerik: çekirdek havuza eklenen 48 görev.
 * Ayrı tutulur ki çekirdek liste okunabilir kalsın ve id'ler kaymasın.
 */
const EXTRA_SEEDS: Record<CategoryId, Seed[]> = {
  sosyal: [
    ['Bir arkadaşına bugün onu özlediğini söyle', 'arkadas', 0, 2, 1],
    ['Bir mağaza çalışanına ürün hakkında fikir danış', 'yabanci', 1, 3, 3, { place: 'disari' }],
    ['Bir arkadaşının iyi bir özelliğini ona söyle', 'arkadas', 0, 2, 1],
    ['Bir toplantıda ya da derste bir soru sor', 'grup', 1, 4, 3],
    ['Birine “buna vaktim yok” de', 'sinir', 0, 4, 2],
    ['Bir komşuya merhaba de', 'yabanci', 0, 1, 2, { place: 'disari' }],
    ['Bir arkadaşına sesli mesaj gönder', 'iletisim', 0, 2, 1],
    ['Birinin fikrini sor ve cevabını bölmeden dinle', 'iletisim', 0, 2, 2],
  ],
  beden: [
    ['3 dakika boyunca yavaşça yürü', 'hareket', 0, 1, 0],
    ['Güneş gören bir yerde 5 dakika dur', 'dinlenme', 1, 2, 0, { place: 'disari', hours: 'gunduz' }],
    ['Bir bardak su içmeden önce derin bir nefes al', 'su', 0, 1, 0],
    ['30 saniye boyunca omuzlarını gevşet', 'durus', 0, 1, 0],
    ['Bugün merdivenleri acele etmeden çık', 'hareket', 0, 2, 0],
    ['10 dakika boyunca oturmadan dur', 'hareket', 1, 2, 0],
    ['Uyumadan önce 5 dakika gerin', 'dinlenme', 0, 2, 0, { hours: 'aksam' }],
    ['Bir öğünü telefonsuz ye', 'dinlenme', 1, 3, 0],
  ],
  zihin: [
    ['Bir sayfayı sesli oku', 'okuma', 0, 2, 0],
    ['Bugünü üç cümleyle yaz', 'yazma', 0, 2, 0],
    ['Bir dakika boyunca sadece nefesini say', 'sessizlik', 0, 1, 0],
    ['Bilmediğin bir kelimenin anlamını öğren', 'ogrenme', 0, 2, 0],
    ['Aynı haberi iki farklı kaynaktan oku', 'ogrenme', 1, 3, 0],
    ['Telefonunu 20 dakika uzağına koy', 'sessizlik', 1, 3, 0],
    ['Bir kitaptan hoşuna giden bir cümleyi not al', 'okuma', 0, 2, 0],
    ['Merak ettiğin bir konuda 5 dakika araştır', 'ogrenme', 1, 3, 0],
  ],
  yaraticilik: [
    ['Gökyüzünün fotoğrafını çek', 'foto', 0, 1, 0, { photo: true }],
    ['Bir kâğıda aklına gelen ilk şeyi çiz', 'cizim', 0, 2, 0],
    ['Bir dakika boyunca bir sesi kaydet', 'ses', 0, 2, 0],
    ['Bir şarkıyı mırıldan', 'muzik', 0, 1, 0],
    ['Masanı ya da odanı 5 dakika düzenle', 'duzen', 1, 2, 0],
    ['Bir kelime uydur ve anlamını yaz', 'cizim', 0, 2, 0],
    ['Bugünün rengini seç ve onu fotoğrafla', 'foto', 0, 2, 0, { photo: true }],
    ['Bir cümleyi üç farklı şekilde yaz', 'cizim', 0, 2, 0],
  ],
  iliski: [
    ['Annene ya da babana bir fotoğraf gönder', 'aile', 0, 1, 1],
    ['Eski bir arkadaşına “nerelerdesin” yaz', 'dost', 0, 2, 1],
    ['Yakınına küçük bir çiçek al', 'romantik', 1, 3, 1, { money: true, place: 'disari' }],
    ['Bir aile büyüğünü ara', 'aile', 1, 3, 1],
    ['Bir arkadaşına teşekkür mesajı at', 'nezaket', 0, 1, 1],
    ['Yakınına bugün onun için ne yapabileceğini sor', 'romantik', 0, 2, 1],
    ['Bir dostuna eski bir anıyı hatırlat', 'dost', 0, 2, 1],
    ['Birine onu dinlediğini hissettir', 'nezaket', 0, 2, 1],
  ],
  gizem: [
    ['Bugün farklı bir yoldan eve dön', 'kacis', 1, 2, 0, { place: 'disari' }],
    ['Bir cümleyi opera gibi söyle', 'absurt', 0, 1, 0],
    ['Bir arkadaşına küçük bir sürpriz yap', 'surpriz', 0, 2, 1],
    ['Kendine saçma bir lakap tak', 'kendine', 0, 1, 0],
    ['Bugün bir işi tersinden yap', 'absurt', 0, 2, 0],
    ['Bir buluta isim ver', 'kacis', 0, 1, 0, { place: 'disari' }],
    ['Aynaya bakıp kendine komik bir şey söyle', 'kendine', 0, 1, 0],
    ['Bir arkadaşına bilmece sor', 'surpriz', 0, 2, 1],
  ],
};

/** 0.15.0 · Mikro mod: gerçekten bir dakikada bitebilecek, nazik adımlar. */
const MICRO_SEEDS: Record<CategoryId, Seed[]> = {
  sosyal: [
    ['Bir arkadaşına tek satırlık bir Teşekkürler yaz', 'arkadas', 0, 1, 1],
    ['Birine gülümse ve iyi günler de', 'yabanci', 0, 1, 2, { place: 'disari' }],
  ],
  beden: [
    ['Bir dakika boyunca omuzlarını gevşet', 'durus', 0, 1, 0],
    ['On derin nefes al, saymayı bırak', 'dinlenme', 0, 1, 0],
  ],
  zihin: [
    ['Bir dakika boyunca sadece nefesini dinle', 'sessizlik', 0, 1, 0],
    ['Telefonunu bir dakika ters çevir ve beklet', 'sessizlik', 0, 1, 0],
  ],
  yaraticilik: [
    ['Bir dakikada üç kelime yaz, cümle kurma', 'yazma', 0, 1, 0],
    ['Bir dakikalık komik bir ses kaydı al', 'ses', 0, 1, 0],
  ],
  iliski: [
    ['Bir yakınına tek cümlelik bir sevgi notu at', 'aile', 0, 1, 1],
    ['Eski bir arkadaşına tek kelimeyle seslen', 'dost', 0, 1, 1],
  ],
  gizem: [
    ['Bir dakika hiçbir şey yapmadan camdan bak', 'kacis', 0, 1, 0],
    ['Kendine bir dakikalık saçma bir lakap tak', 'kendine', 0, 1, 0],
  ],
};

/** Gizli kutuya özel sürpriz görevler: normal havuzda asla görünmez. */
const SECRET_SEEDS: { category: CategoryId; seed: Seed }[] = [
  { category: 'gizem', seed: ['Bir kâğıda rastgele üç kelime yaz ve tek cümle kur', 'absurt', 0, 1, 0] },
  { category: 'beden', seed: ['On saniye boyunca tek ayak üstünde dur', 'hareket', 0, 1, 0] },
  { category: 'zihin', seed: ['En sevdiğin sesi hatırla ve bir cümleyle tarif et', 'sessizlik', 0, 2, 0] },
  { category: 'iliski', seed: ['Birine onu neden sevdiğini tek cümleyle söyle', 'dost', 0, 2, 1] },
  { category: 'sosyal', seed: ['Bir dükkânda çalışana bugünün en iyi şeyini sor', 'yabanci', 1, 3, 3, { place: 'disari' }] },
  { category: 'yaraticilik', seed: ['Kendi adını bir şarkı gibi söyle', 'muzik', 0, 1, 0] },
  { category: 'gizem', seed: ['Bugün farklı bir bardaktan su iç', 'kacis', 0, 1, 0] },
  { category: 'zihin', seed: ['Bir dakika boyunca bir tek şeyi izle', 'sessizlik', 0, 1, 0] },
];

/** Sezonluk kutu görevleri: yalnızca aktif sezon kutusunda çıkar. */
const SEASON_SEEDS: { season: SeasonId; category: CategoryId; seed: Seed }[] = [
  { season: 'yilbasi', category: 'iliski', seed: ['Bir yakınına yeni yıl için tek cümlelik bir dilek yaz', 'aile', 0, 1, 1] },
  { season: 'yilbasi', category: 'gizem', seed: ['Evde tek bir köşeye küçük bir ışık yak ve ona bak', 'kacis', 0, 1, 0] },
  { season: 'sinav', category: 'zihin', seed: ['Çalışırken bir dakika sadece nefesine odaklan', 'durus', 0, 1, 0] },
  { season: 'sinav', category: 'beden', seed: ['Masadan kalk, otuz saniye gerin', 'hareket', 0, 1, 0] },
  { season: 'bahar', category: 'beden', seed: ['Dışarı çık, bir ağaca dokun ve bir nefes al', 'dinlenme', 0, 1, 0, { place: 'disari' }] },
  { season: 'bahar', category: 'yaraticilik', seed: ['Yolda gördüğün bir çiçeğin fotoğrafını çek', 'foto', 0, 1, 0, { place: 'disari', photo: true }] },
  { season: 'bayram', category: 'iliski', seed: ['Bir yakınına bayram mesajı yaz', 'aile', 0, 1, 1] },
  { season: 'bayram', category: 'sosyal', seed: ['Birine küçük bir tatlı ikram et', 'nezaket', 0, 2, 1, { money: true }] },
];

function pushSeeds(target: Task[], seeds: Seed[], idPrefix: string, category: CategoryId, cooldown: number, extraFlags: string[] = []) {
  seeds.forEach((seed, index) => {
    const [text, sub, dur, diff, social, extra = {}] = seed;
    target.push({
      id: `${idPrefix}-${String(index + 1).padStart(2, '0')}`,
      text,
      category,
      sub,
      duration: DURATIONS[dur],
      difficulty: diff,
      social,
      money: Boolean(extra.money),
      place: extra.place ?? 'her',
      photo: Boolean(extra.photo),
      hours: extra.hours ?? 'her',
      cooldown: extra.cooldown ?? cooldown,
      flags: [...extraFlags, ...(extra.flags ? extra.flags.split(',') : [])],
      minAge: extra.minAge ?? 13,
    });
  });
}

function buildTasks(): Task[] {
  const tasks: Task[] = [];
  for (const category of CATEGORY_ORDER) {
    [...SEEDS[category], ...EXTRA_SEEDS[category], ...WAVE_SEEDS[category]].forEach((seed, index) => {
      const [text, sub, dur, diff, social, extra = {}] = seed;
      tasks.push({
        id: `${category}-${String(index + 1).padStart(2, '0')}`,
        text,
        category,
        sub,
        duration: DURATIONS[dur],
        difficulty: diff,
        social,
        money: Boolean(extra.money),
        place: extra.place ?? 'her',
        photo: Boolean(extra.photo),
        hours: extra.hours ?? 'her',
        cooldown: extra.cooldown ?? 21,
        flags: extra.flags ? extra.flags.split(',') : [],
        minAge: extra.minAge ?? 13,
      });
    });
  }
  // Yarım kalan görevler: aynı görev farklı bağlamlarda tekrar sıkıcı olmasın diye
  // havuza birkaç "varyant" ekliyoruz (300+ hedefi ve çeşitlilik için).
  const variants: Seed[] = [
    ['Bir arkadaşına bugün onu düşündüğünü söyle', 'dost', 0, 2, 1],
    ['Birine bir konuda yardım teklif et', 'nezaket', 0, 2, 1],
    ['Beş dakika boyunca sadece nefesini dinle', 'durus', 0, 1, 0],
    ['Bugün bir caddede hiç girmediğin bir sokağa sap', 'kacis', 1, 2, 0, { place: 'disari' }],
    ['Bir yabancıya İyi günler dilerken gülümse', 'yabanci', 0, 2, 3, { place: 'disari' }],
    ['Bir arkadaşına sevdiği bir şeyi hatırlat', 'dost', 0, 1, 1],
    ['Bugün 20 saniye boyunca gerin', 'hareket', 0, 1, 0],
    ['Bir kâğıda bugünün üç rengini yaz', 'cizim', 0, 1, 0],
    ['Bugün birine yol tarif et', 'nezaket', 0, 2, 2],
    ['Kendi çizdiğin bir şeyi birine göster', 'cizim', 0, 3, 1],
    ['Bugün bir şeyi iki dakika boyunca izle', 'sessizlik', 0, 1, 0],
    ['Birine bir çay demle ya da ikram et', 'nezaket', 1, 2, 1],
    ['Bugün bir kelimeyi şarkı söyler gibi söyle', 'absurt', 0, 1, 0],
    ['Bir arkadaşına bir fotoğrafını göster', 'dost', 0, 1, 1],
    ['Bugün bir şeyi kokla ve tarif et', 'kendine', 0, 1, 0],
  ];
  variants.forEach((seed, index) => {
    const [text, sub, dur, diff, social, extra = {}] = seed;
    const category = categoryOfSeed(index);
    tasks.push({
      id: `varyant-${String(index + 1).padStart(2, '0')}`,
      text,
      category,
      sub,
      duration: DURATIONS[dur],
      difficulty: diff,
      social,
      money: Boolean(extra.money),
      place: extra.place ?? 'her',
      photo: Boolean(extra.photo),
      hours: extra.hours ?? 'her',
      cooldown: extra.cooldown ?? 26,
      flags: [],
      minAge: 13,
    });
  });
  // 0.15.0 · Mikro mod havuzu
  for (const category of CATEGORY_ORDER) {
    pushSeeds(tasks, MICRO_SEEDS[category], `mikro-${category}`, category, 8, ['mikro']);
  }
  // Gizli kutu sürprizleri
  const secretTasks: Task[] = [];
  SECRET_SEEDS.forEach(({ category, seed }, index) => {
    pushSeeds(secretTasks, [seed], `gizli-${String(index + 1).padStart(2, '0')}`, category, 30, ['gizli']);
  });
  tasks.push(...secretTasks);
  // Sezonluk görevler
  const seasonTasks: Task[] = [];
  SEASON_SEEDS.forEach(({ season, category, seed }, index) => {
    pushSeeds(seasonTasks, [seed], `sezon-${String(index + 1).padStart(2, '0')}`, category, 5, [`sezon:${season}`]);
  });
  tasks.push(...seasonTasks);
  return tasks;
}

function categoryOfSeed(index: number): CategoryId {
  const map: CategoryId[] = ['iliski', 'iliski', 'beden', 'gizem', 'sosyal', 'iliski', 'beden', 'yaraticilik', 'iliski', 'yaraticilik', 'zihin', 'iliski', 'gizem', 'iliski', 'gizem'];
  return map[index] ?? 'gizem';
}

export const TASKS: Task[] = buildTasks();
export const TASK_BY_ID: Record<string, Task> = Object.fromEntries([...TASKS, ...STORY_TASKS].map((t) => [t.id, t]));

export const TASK_STATS = {
  total: TASKS.length,
  byCategory: CATEGORY_ORDER.reduce<Record<string, number>>((acc, c) => {
    acc[c] = TASKS.filter((t) => t.category === c).length;
    return acc;
  }, {}),
};

export function isMicroTask(task: Task): boolean {
  return task.flags.includes('mikro');
}

export function isSecretTask(task: Task): boolean {
  return task.flags.includes('gizli');
}

/** Görev süresi etiketi: mikro görevler gerçekten ~1 dakika. */
export function taskTimeLabel(task: Task): string {
  return isMicroTask(task) ? '~1 dk' : durationLabel(task.duration);
}

export function getTask(id: string | null | undefined): Task | undefined {
  return id ? TASK_BY_ID[id] : undefined;
}

export function durationLabel(d: DurationBucket): string {
  return d === 'kisa' ? '~2 dk' : d === 'orta' ? '~10 dk' : '~30 dk';
}

export function difficultyLabel(d: number): string {
  return ['', 'Çok kolay', 'Kolay', 'Dengeli', 'Cesur', 'Çok cesur'][d] ?? 'Dengeli';
}

export const SUBCATEGORY_LABELS: Record<string, string> = Object.values(CATEGORIES).reduce(
  (acc, c) => ({ ...acc, ...c.subs }),
  {} as Record<string, string>,
);
