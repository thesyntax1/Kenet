import type { BoxType, Rarity } from '../types';

export interface BoxDef {
  type: BoxType;
  name: string;
  rarity: Rarity;
  sparks: number;
  blurb: string;
  condition: string;
  gradient: string;
  ribbon: string;
  glow: string;
  emoji: string;
  durationBias: 'kisa' | 'orta' | 'uzun' | 'karisik';
}

export const BOXES: Record<BoxType, BoxDef> = {
  gunluk: {
    type: 'gunluk',
    name: 'Günlük Kutu',
    rarity: 'yaygin',
    sparks: 10,
    blurb: 'Her gün senin için hazırlanan küçük bir davet.',
    condition: 'Her gün 1 ücretsiz',
    gradient: 'linear-gradient(155deg,#F5B942 0%,#E9824B 55%,#C4552F 100%)',
    ribbon: '#7C2D12',
    glow: 'rgba(245,185,66,.45)',
    emoji: '🎁',
    durationBias: 'kisa',
  },
  nadir: {
    type: 'nadir',
    name: 'Nadir Kutu',
    rarity: 'nadir',
    sparks: 25,
    blurb: 'Biraz daha derin bir görev, biraz daha fazla kıvılcım.',
    condition: '3 günlük seri',
    gradient: 'linear-gradient(155deg,#C9B8E8 0%,#8E79B8 52%,#463A63 100%)',
    ribbon: '#241E36',
    glow: 'rgba(180,160,220,.34)',
    emoji: '💜',
    durationBias: 'orta',
  },
  efsane: {
    type: 'efsane',
    name: 'Efsane Kutu',
    rarity: 'efsane',
    sparks: 60,
    blurb: 'Yarım gününü değiştirebilecek bir görev. Hazırsan.',
    condition: '7 günlük seri',
    gradient: 'linear-gradient(155deg,#FFD9A0 0%,#D9A441 45%,#8A5A17 100%)',
    ribbon: '#4A2E08',
    glow: 'rgba(255,217,160,.55)',
    emoji: '👑',
    durationBias: 'uzun',
  },
  gizli: {
    type: 'gizli',
    name: 'Gizli Kutu',
    rarity: 'gizli',
    sparks: 40,
    blurb: 'Nereden çıktığı belli değil. Açmadan bilemezsin.',
    condition: 'Her gün %5 · seri şartı yok',
    gradient: 'linear-gradient(155deg,#B6D2AE 0%,#6E9B7C 52%,#31543F 100%)',
    ribbon: '#182B20',
    glow: 'rgba(140,184,155,.34)',
    emoji: '🔮',
    durationBias: 'karisik',
  },
  arkadas: {
    type: 'arkadas',
    name: 'Arkadaş Kutusu',
    rarity: 'gizli',
    sparks: 30,
    blurb: 'Bir arkadaşın senin için seçti. İkinize de kıvılcım.',
    condition: 'Haftada 1',
    gradient: 'linear-gradient(155deg,#F2C0AE 0%,#CC8377 52%,#7C4039 100%)',
    ribbon: '#3D1B18',
    glow: 'rgba(228,160,145,.36)',
    emoji: '💌',
    durationBias: 'karisik',
  },
  hediye: {
    type: 'hediye',
    name: 'Hediye Kutusu',
    rarity: 'efsane',
    sparks: 50,
    blurb: 'Beklemediğin anda gelen küçük bir hediye.',
    condition: 'Etkinlik / ödül',
    gradient: 'linear-gradient(155deg,#F6D9A6 0%,#E5A66F 52%,#A6603F 100%)',
    ribbon: '#4A2416',
    glow: 'rgba(238,186,128,.4)',
    emoji: '🎊',
    durationBias: 'kisa',
  },
  donus: {
    type: 'donus',
    name: 'Geri Dönüş Kutusu',
    rarity: 'nadir',
    sparks: 15,
    blurb: 'Aradan zaman geçti. Bu kutu seni suçlamıyor.',
    condition: '7+ gün giriş yoksa',
    gradient: 'linear-gradient(155deg,#D8C9B6 0%,#A08D77 52%,#54483C 100%)',
    ribbon: '#2B241D',
    glow: 'rgba(205,186,163,.3)',
    emoji: '🕊️',
    durationBias: 'kisa',
  },
};

export const RARITY_META: Record<Rarity, { name: string; color: string; soft: string; label: string }> = {
  yaygin: { name: 'Yaygın', color: '#F5B942', soft: 'rgba(245,185,66,.14)', label: 'Günlük' },
  nadir: { name: 'Nadir', color: '#A78BFA', soft: 'rgba(167,139,250,.16)', label: 'Nadir' },
  efsane: { name: 'Efsane', color: '#FFD9A0', soft: 'rgba(255,217,160,.16)', label: 'Efsane' },
  gizli: { name: 'Gizli', color: '#3DDC97', soft: 'rgba(61,220,151,.15)', label: 'Gizli' },
};

export interface ThemeDef {
  id: string;
  name: string;
  desc: string;
  price: number;
  accent: string;
  paper: string;
  boxGradient: string;
  ribbon: string;
  glow: string;
  free?: boolean;
  premium?: boolean;
  unlockLevel?: number;
  /** Sezon kutusundan kazanılır; mağazada satılmaz. */
  seasonal?: 'yilbasi' | 'sinav' | 'bahar' | 'bayram';
}

export const THEMES: ThemeDef[] = [
  { id: 'gece', name: 'Gece Yarısı', desc: 'Varsayılan. Sıcak bir lamba, karanlık bir oda.', price: 0, accent: '#E9B76B', paper: '#17130E', boxGradient: 'linear-gradient(155deg,#E9B76B,#D98D57 55%,#A34A2C)', ribbon: '#6E2A14', glow: 'rgba(233,183,107,.35)', free: true },
  { id: 'seftali', name: 'Şeftali Şafağı', desc: 'Yumuşak pembe, sabahın ilk ışığı.', price: 0, accent: '#EDB49C', paper: '#211815', boxGradient: 'linear-gradient(155deg,#F2C9AE,#DC9277 55%,#A45A45)', ribbon: '#6A2E24', glow: 'rgba(237,180,156,.32)', free: true },
  { id: 'orman', name: 'Orman', desc: 'Yosun, çam ve derin yeşil.', price: 0, accent: '#A9C6A8', paper: '#151F19', boxGradient: 'linear-gradient(155deg,#C6D8BB,#729675 55%,#3A5844)', ribbon: '#1C3326', glow: 'rgba(169,198,168,.3)', free: true },
  { id: 'okyanus', name: 'Okyanus', desc: 'Serin bir mavi, uzun bir nefes.', price: 180, accent: '#7FD4F0', paper: '#101C26', boxGradient: 'linear-gradient(155deg,#A8E6F7,#3E9CC4 55%,#185571)', ribbon: '#083243', glow: 'rgba(127,212,240,.32)' },
  { id: 'altin', name: 'Altın Toz', desc: 'Küçük bir kutlama gibi parlayan kutu.', price: 240, accent: '#FFD98A', paper: '#211C12', boxGradient: 'linear-gradient(155deg,#FFE7B0,#D9A441 55%,#8A5A17)', ribbon: '#4A2E08', glow: 'rgba(255,217,138,.4)' },
  { id: 'polaroid', name: 'Polaroid', desc: 'Krem kâğıt, nostaljik bir kutu.', price: 200, accent: '#EADFC8', paper: '#1E1B18', boxGradient: 'linear-gradient(155deg,#F7EEDC,#D9C7A3 55%,#8F7B57)', ribbon: '#4A3E28', glow: 'rgba(234,223,200,.3)' },
  { id: 'neon', name: 'Neon Kutu', desc: 'Geceye bir çizgi çek.', price: 280, accent: '#7CFFCB', paper: '#101A1C', boxGradient: 'linear-gradient(155deg,#8AFFF0,#2AD4B4 50%,#0B6F6A)', ribbon: '#043B39', glow: 'rgba(124,255,203,.4)' },
  { id: 'sakura', name: 'Sakura', desc: 'Narin, pembe ve biraz rüzgârlı.', price: 260, accent: '#FFC2D6', paper: '#241A20', boxGradient: 'linear-gradient(155deg,#FFD9E5,#F09BB7 55%,#AC5578)', ribbon: '#5A2137', glow: 'rgba(255,194,214,.35)' },
  { id: 'kozmos', name: 'Kozmos', desc: 'Yıldız tozu ve mor bir gökyüzü.', price: 320, accent: '#C4B5FD', paper: '#151326', boxGradient: 'linear-gradient(155deg,#D8CCFF,#7C6BE0 55%,#3B2E8A)', ribbon: '#20174F', glow: 'rgba(196,181,253,.38)' },
  { id: 'kadife', name: 'Kadife', desc: 'Derin bordo, yumuşak bir doku.', price: 300, accent: '#E8A0B4', paper: '#211419', boxGradient: 'linear-gradient(155deg,#F2B8C6,#B14A6A 55%,#5D1B32)', ribbon: '#320B18', glow: 'rgba(232,160,180,.32)' },
  { id: 'kar', name: 'Kar', desc: 'Sessiz, beyaz, dingin.', price: 220, accent: '#E6F0FF', paper: '#161B23', boxGradient: 'linear-gradient(155deg,#FFFFFF,#C9D8EA 55%,#8798B0)', ribbon: '#4A5768', glow: 'rgba(230,240,255,.3)' },
  { id: 'bakir', name: 'Bakır', desc: 'Sıcak metal, eski bir kutu.', price: 240, accent: '#F0B27A', paper: '#211812', boxGradient: 'linear-gradient(155deg,#FFCFA0,#B96F3C 55%,#6A3717)', ribbon: '#3A1B09', glow: 'rgba(240,178,122,.32)' },
  { id: 'lavanta', name: 'Lavanta', desc: 'Sakin bir mor, açık bir pencere.', price: 260, accent: '#C9B6F5', paper: '#181524', boxGradient: 'linear-gradient(155deg,#E4D8FF,#9B84E0 55%,#5A4596)', ribbon: '#2C2352', glow: 'rgba(201,182,245,.36)' },
  { id: 'gunbatimi', name: 'Gün Batımı', desc: 'Ufukta eriyen turuncu bir çizgi.', price: 280, accent: '#FFB27A', paper: '#221710', boxGradient: 'linear-gradient(155deg,#FFD2A8,#F08A5C 55%,#9C3D24)', ribbon: '#5A1D0F', glow: 'rgba(255,178,122,.36)' },
  { id: 'deniz', name: 'Derin Deniz', desc: 'Yeşil-mavi, serin ve sessiz.', price: 300, accent: '#8FE3D0', paper: '#101F1E', boxGradient: 'linear-gradient(155deg,#B8F5E6,#3FB8A0 55%,#166B60)', ribbon: '#063B34', glow: 'rgba(143,227,208,.34)' },
  { id: 'gul', name: 'Gül Bahçesi', desc: 'Toz pembe, yumuşak bir akşam.', price: 320, accent: '#FFB8C8', paper: '#231419', boxGradient: 'linear-gradient(155deg,#FFD6DF,#E9809C 55%,#8F3350)', ribbon: '#4A1527', glow: 'rgba(255,184,200,.34)' },
  { id: 'kutup', name: 'Kutup', desc: 'Buz mavisi, keskin ve sakin bir hava.', price: 300, accent: '#A8D8F0', paper: '#101A22', boxGradient: 'linear-gradient(155deg,#D6F0FF,#7FB8D8 55%,#3A6C8C)', ribbon: '#173247', glow: 'rgba(168,216,240,.34)' },
  { id: 'col', name: 'Çöl', desc: 'Kum, bal ve uzun bir ufuk.', price: 280, accent: '#E8C48A', paper: '#221B12', boxGradient: 'linear-gradient(155deg,#F5DDB0,#C79A5E 55%,#7A5326)', ribbon: '#3D2810', glow: 'rgba(232,196,138,.32)' },
  { id: 'limon', name: 'Limon Bahçesi', desc: 'Taze, yeşil ve bir tutam sarı.', price: 260, accent: '#D8E87A', paper: '#1A2012', boxGradient: 'linear-gradient(155deg,#EFF5B8,#B4C95E 55%,#6C7F2E)', ribbon: '#35400F', glow: 'rgba(216,232,122,.32)' },
  { id: 'murekkep', name: 'Mürekkep', desc: 'Koyu lacivert, ince bir çizgi.', price: 340, accent: '#9FB8E8', paper: '#101426', boxGradient: 'linear-gradient(155deg,#C8D8FF,#5E7BC4 55%,#2A3C7A)', ribbon: '#111C40', glow: 'rgba(159,184,232,.34)' },
  { id: 'gokyuzu', name: 'Gökyüzü', desc: 'Açık mavi, uzun bir öğleden sonra.', price: 300, accent: '#9CC8FF', paper: '#111A26', boxGradient: 'linear-gradient(155deg,#CFE6FF,#6FA8E0 55%,#2F5A8C)', ribbon: '#14324F', glow: 'rgba(156,200,255,.34)' },
  { id: 'zumrut', name: 'Zümrüt', desc: 'Derin yeşil, parlak bir taş gibi.', price: 320, accent: '#7BE0B0', paper: '#0F1F1B', boxGradient: 'linear-gradient(155deg,#C2F5DA,#3FAF84 55%,#14614A)', ribbon: '#073328', glow: 'rgba(123,224,176,.36)' },
  { id: 'visne', name: 'Vişne', desc: 'Koyu kırmızı, tatlı bir serinlik.', price: 300, accent: '#F08AA8', paper: '#221319', boxGradient: 'linear-gradient(155deg,#FFC0D2,#C84A70 55%,#6E1C36)', ribbon: '#3B0C1B', glow: 'rgba(240,138,168,.34)' },
  // 0.15.0 · Sezonluk temalar: yalnızca sezon kutusundan kazanılır, satın alınamaz.
  { id: 'yilbasi-isiklari', name: 'Yılbaşı Işıkları', desc: 'Sıcak sarı ışıklar, kırmızı bir kurdele.', price: 0, accent: '#E8C894', paper: '#1A1410', boxGradient: 'linear-gradient(155deg,#F0D6A6,#C99A58 55%,#7C4238)', ribbon: '#45201A', glow: 'rgba(232,200,148,.36)', seasonal: 'yilbasi' },
  { id: 'sinav-gecesi', name: 'Sınav Gecesi', desc: 'Mavi bir masa lambası, açık bir defter.', price: 0, accent: '#AFC3D8', paper: '#121821', boxGradient: 'linear-gradient(155deg,#D3DFEC,#8298B4 55%,#485A70)', ribbon: '#202C3A', glow: 'rgba(175,195,216,.32)', seasonal: 'sinav' },
  { id: 'bahar-cicegi', name: 'Bahar Çiçeği', desc: 'Pembe bir çiçek, yeşil bir dal.', price: 0, accent: '#E4B6BA', paper: '#1B1B18', boxGradient: 'linear-gradient(155deg,#F0D2D2,#D39A9E 55%,#6E7F63)', ribbon: '#3A2C2C', glow: 'rgba(228,182,186,.3)', seasonal: 'bahar' },
  { id: 'bayram-sekeri', name: 'Bayram Şekeri', desc: 'Renkli bir tabak, tarçınlı bir koku.', price: 0, accent: '#E4B694', paper: '#211812', boxGradient: 'linear-gradient(155deg,#F0D6B8,#D2A077 55%,#8A5A42)', ribbon: '#40281B', glow: 'rgba(228,182,148,.3)', seasonal: 'bayram' },

  // 0.21.0 · Üçüncü dalga temalar: daha geniş bir palet, aynı sıcak ton.
  { id: 'fildisi', name: 'Fildişi', desc: 'Krem, sıcak ve zamansız.', price: 280, accent: '#EFE2C8', paper: '#201C15', boxGradient: 'linear-gradient(155deg,#FFF6E4,#DCC9A6 55%,#8E7A58)', ribbon: '#433522', glow: 'rgba(239,226,200,.3)' },
  { id: 'yesil-cay', name: 'Yeşil Çay', desc: 'Açık yeşil, sakin bir öğle.', price: 260, accent: '#BCD9A8', paper: '#171F16', boxGradient: 'linear-gradient(155deg,#DDEBC8,#8FAF76 55%,#4A6338)', ribbon: '#25331B', glow: 'rgba(188,217,168,.3)' },
  { id: 'turk-kahvesi', name: 'Türk Kahvesi', desc: 'Koyu kahve, bakır bir cezve.', price: 300, accent: '#D8A878', paper: '#1D1510', boxGradient: 'linear-gradient(155deg,#EBC9A4,#A96B3E 55%,#5C3318)', ribbon: '#301708', glow: 'rgba(216,168,120,.32)' },
  { id: 'nane', name: 'Nane', desc: 'Serin, ferah, açık bir nefes.', price: 240, accent: '#A8E0C8', paper: '#111E1B', boxGradient: 'linear-gradient(155deg,#D2F5E6,#6FBFA4 55%,#2E6B5A)', ribbon: '#0F362C', glow: 'rgba(168,224,200,.32)' },
  { id: 'safran', name: 'Safran', desc: 'Sıcak sarı, baharatlı bir iz.', price: 320, accent: '#F0C878', paper: '#211B10', boxGradient: 'linear-gradient(155deg,#FFE2A8,#D6A24E 55%,#8A5D1E)', ribbon: '#422B0C', glow: 'rgba(240,200,120,.36)' },
  { id: 'leylak', name: 'Leylak', desc: 'Açık mor, baharın ilk haberi.', price: 280, accent: '#D8C0F0', paper: '#1B1724', boxGradient: 'linear-gradient(155deg,#F0E2FF,#B79AD8 55%,#6E528E)', ribbon: '#332447', glow: 'rgba(216,192,240,.34)' },
  { id: 'kum', name: 'Kum', desc: 'Sıcak bej, kıyıda bir akşam.', price: 260, accent: '#E0C8A0', paper: '#201B14', boxGradient: 'linear-gradient(155deg,#F2E0C2,#C8A87A 55%,#7A5E3C)', ribbon: '#3B2C1A', glow: 'rgba(224,200,160,.3)' },
  { id: 'buz', name: 'Buz', desc: 'Soğuk mavi, berrak bir sabah.', price: 300, accent: '#B8E0F5', paper: '#101922', boxGradient: 'linear-gradient(155deg,#E2F5FF,#8FC8E0 55%,#4A7A99)', ribbon: '#1B3A4D', glow: 'rgba(184,224,245,.32)' },
  { id: 'kavak', name: 'Kavak', desc: 'Açık ahşap, uzun bir gölge.', price: 240, accent: '#D8C8A8', paper: '#1D1A14', boxGradient: 'linear-gradient(155deg,#EFE2C8,#BFA77E 55%,#75603E)', ribbon: '#382C1A', glow: 'rgba(216,200,168,.3)' },
  { id: 'kiremit', name: 'Kiremit', desc: 'Eski bir çatı, sıcak bir kırmızı.', price: 300, accent: '#E0A080', paper: '#211512', boxGradient: 'linear-gradient(155deg,#F2C2A8,#C06A48 55%,#6E301C)', ribbon: '#39160B', glow: 'rgba(224,160,128,.32)' },
  { id: 'ada', name: 'Ada', desc: 'Deniz yeşili, uzak bir kıyı.', price: 320, accent: '#9CE0C8', paper: '#101D1C', boxGradient: 'linear-gradient(155deg,#D2F5E8,#5FBFA8 55%,#1E6B60)', ribbon: '#0A332E', glow: 'rgba(156,224,200,.34)' },
  { id: 'kagit-gece', name: 'Kâğıt Gece', desc: 'Koyu gri, ince bir mürekkep.', price: 260, accent: '#C8C2B8', paper: '#181714', boxGradient: 'linear-gradient(155deg,#E0DCD2,#9A948A 55%,#4E4A42)', ribbon: '#26231E', glow: 'rgba(200,194,184,.24)' },
  { id: 'mercan', name: 'Mercan', desc: 'Canlı bir turuncu, küçük bir kutlama.', price: 340, accent: '#FFB08A', paper: '#231612', boxGradient: 'linear-gradient(155deg,#FFD2B8,#F0805A 55%,#9C3A24)', ribbon: '#4D170B', glow: 'rgba(255,176,138,.36)' },
];

export const THEME_BY_ID: Record<string, ThemeDef> = Object.fromEntries(THEMES.map((t) => [t.id, t]));

export interface FrameDef {
  id: string;
  name: string;
  desc: string;
  price: number;
  style: string;
}

export const FRAMES: FrameDef[] = [
  { id: 'sade', name: 'Sade', desc: 'Kartpostalın kendi hali', price: 0, style: '1px solid rgba(255,255,255,.12)' },
  { id: 'altin-cerceve', name: 'Altın Çerçeve', desc: 'Işıltılı ince bir kenar', price: 120, style: '1px solid rgba(245,185,66,.5)' },
  { id: 'kagit', name: 'Kâğıt', desc: 'Eskitilmiş bir kenar', price: 90, style: '1px dashed rgba(234,223,200,.4)' },
  { id: 'isik', name: 'Işık Halkası', desc: 'İçten dışa parlayan yumuşak halka', price: 200, style: '1px solid rgba(124,255,203,.45)' },
  { id: 'efsane', name: 'Efsane', desc: 'Efsane kutusu açanlara', price: 0, style: '1px solid rgba(255,217,160,.6)' },
  { id: 'cift-cizgi', name: 'Çift Çizgi', desc: 'İnce iki halka, sakin bir kenar', price: 160, style: '1px solid rgba(201,182,245,.45), inset 0 0 0 4px rgba(201,182,245,.08)' },
  { id: 'yildiz-tozu', name: 'Yıldız Tozu', desc: 'Köşelerde küçük parıltılar', price: 220, style: '1px solid rgba(255,217,138,.5), 0 0 18px rgba(255,217,138,.12)' },
  { id: 'zumrut-cerceve', name: 'Zümrüt Kenar', desc: 'Sakin, yeşil bir çerçeve', price: 180, style: '1px solid rgba(123,224,176,.48), inset 0 0 0 3px rgba(123,224,176,.06)' },
  { id: 'cicek', name: 'Çiçek', desc: 'Kesikli, pembe bir kenar', price: 140, style: '1px dashed rgba(255,194,214,.5)' },
  { id: 'cift-altin', name: 'Çift Altın', desc: 'İki ince altın halka', price: 260, style: '1px solid rgba(255,217,138,.55), inset 0 0 0 4px rgba(255,217,138,.08)' },
  { id: 'gece-cerceve', name: 'Gece Mavisi', desc: 'Koyu mavi, yumuşak bir ışıltı', price: 240, style: '1px solid rgba(159,184,232,.5), 0 0 20px rgba(94,123,196,.14)' },

  // 0.21.0 · Yeni çerçeveler: aynı sakin dil, farklı kenarlar.
  { id: 'bakir-ince', name: 'İnce Bakır', desc: 'Sıcak metal, tek bir çizgi', price: 180, style: '1px solid rgba(216,168,120,.55), inset 0 0 0 2px rgba(216,168,120,.06)' },
  { id: 'yaprak', name: 'Yaprak', desc: 'Yeşil, kesikli bir kenar', price: 160, style: '1px dashed rgba(188,217,168,.55)' },
  { id: 'noktali', name: 'Noktalı', desc: 'Küçük noktalar, hafif bir ritim', price: 140, style: '1px dotted rgba(239,226,200,.5)' },
  { id: 'kagit-cift', name: 'Kâğıt Çift', desc: 'İki kat eskitilmiş kenar', price: 200, style: '1px dashed rgba(220,201,166,.45), inset 0 0 0 3px rgba(220,201,166,.05)' },
  { id: 'mercan-cerceve', name: 'Mercan Kenar', desc: 'Sıcak bir turuncu çizgi', price: 230, style: '1px solid rgba(255,176,138,.55), 0 0 16px rgba(255,176,138,.1)' },
  { id: 'buz-cerceve', name: 'Buz Kenarı', desc: 'Soğuk mavi, ince bir parıltı', price: 220, style: '1px solid rgba(184,224,245,.55), 0 0 18px rgba(143,200,224,.1)' },
  { id: 'leylak-cerceve', name: 'Leylak Halka', desc: 'Yumuşak mor, içten bir halka', price: 210, style: '1px solid rgba(216,192,240,.5), inset 0 0 0 3px rgba(216,192,240,.07)' },
  { id: 'safran-cerceve', name: 'Safran Altın', desc: 'Ballı bir sarı, çift çizgi', price: 280, style: '1px solid rgba(240,200,120,.6), inset 0 0 0 4px rgba(240,200,120,.07)' },
  { id: 'gece-cift', name: 'Gece Çift', desc: 'Koyu mavi, iki ince halka', price: 250, style: '1px solid rgba(159,184,232,.55), inset 0 0 0 3px rgba(159,184,232,.07)' },
];

export interface AvatarDef {
  id: string;
  emoji: string;
  name: string;
  price: number;
}

export const AVATARS: AvatarDef[] = [
  { id: 'kutu', emoji: '🎁', name: 'Kutu', price: 0 },
  { id: 'kedi', emoji: '🐈', name: 'Kedi', price: 0 },
  { id: 'tilki', emoji: '🦊', name: 'Tilki', price: 60 },
  { id: 'balik', emoji: '🐠', name: 'Balık', price: 60 },
  { id: 'kurbaga', emoji: '🐸', name: 'Kurbağa', price: 60 },
  { id: 'baykus', emoji: '🦉', name: 'Baykuş', price: 80 },
  { id: 'yildiz', emoji: '🌟', name: 'Yıldız', price: 100 },
  { id: 'ay', emoji: '🌙', name: 'Ay', price: 100 },
  { id: 'kaktus', emoji: '🌵', name: 'Kaktüs', price: 80 },
  { id: 'mantar', emoji: '🍄', name: 'Mantar', price: 80 },
  { id: 'uzay', emoji: '🚀', name: 'Roket', price: 140 },
  { id: 'kalp', emoji: '💫', name: 'Işık', price: 140 },
  { id: 'panda', emoji: '🐼', name: 'Panda', price: 120 },
  { id: 'kaplumbaga', emoji: '🐢', name: 'Kaplumbağa', price: 100 },
  { id: 'civciv', emoji: '🐥', name: 'Civciv', price: 80 },
  { id: 'kirpi', emoji: '🦔', name: 'Kirpi', price: 120 },
  { id: 'balina', emoji: '🐳', name: 'Balina', price: 160 },
  { id: 'kelebek', emoji: '🦋', name: 'Kelebek', price: 140 },
  { id: 'kartal', emoji: '🦅', name: 'Kartal', price: 160 },
  { id: 'yunus', emoji: '🐬', name: 'Yunus', price: 140 },
  { id: 'agac', emoji: '🌳', name: 'Ağaç', price: 100 },
  { id: 'kartanesi', emoji: '❄️', name: 'Kar Tanesi', price: 120 },
  { id: 'sincap', emoji: '🐿️', name: 'Sincap', price: 100 },
  { id: 'karaca', emoji: '🦌', name: 'Karaca', price: 140 },
  { id: 'ejder', emoji: '🐲', name: 'Ejder', price: 180 },

  // 0.21.0 · Yeni avatarlar.
  { id: 'penguen', emoji: '🐧', name: 'Penguen', price: 120 },
  { id: 'flamingo', emoji: '🦩', name: 'Flamingo', price: 160 },
  { id: 'su-samuru', emoji: '🦫', name: 'Su Samuru', price: 140 },
  { id: 'kutup-ayisi', emoji: '🐻‍❄️', name: 'Kutup Ayısı', price: 180 },
  { id: 'salyangoz', emoji: '🐌', name: 'Salyangoz', price: 80 },
  { id: 'ari', emoji: '🐝', name: 'Arı', price: 100 },
  { id: 'deniz-ati', emoji: '🐴', name: 'Deniz Atı', price: 140 },
  { id: 'kanguru', emoji: '🦘', name: 'Kanguru', price: 160 },
  { id: 'orangutan', emoji: '🦧', name: 'Orangutan', price: 180 },
  { id: 'yaprak', emoji: '🍃', name: 'Yaprak', price: 80 },
  { id: 'bulut', emoji: '☁️', name: 'Bulut', price: 100 },
  { id: 'fener', emoji: '🏮', name: 'Fener', price: 120 },
  { id: 'pusula', emoji: '🧭', name: 'Pusula', price: 200 },
  { id: 'anahtar', emoji: '🗝️', name: 'Anahtar', price: 180 },
  { id: 'defter', emoji: '📓', name: 'Defter', price: 120 },
];

export function boxSparkReward(type: BoxType): number {
  return BOXES[type].sparks;
}
