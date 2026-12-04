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
  { id: 'gece', name: 'Gece Yarısı', desc: 'Varsayılan. Sıcak bir lamba, karanlık bir oda.', price: 0, accent: '#F5B942', paper: '#171422', boxGradient: 'linear-gradient(155deg,#F5B942,#E9824B 55%,#B34A28)', ribbon: '#7C2D12', glow: 'rgba(245,185,66,.35)', free: true },
  { id: 'seftali', name: 'Şeftali Şafağı', desc: 'Yumuşak pembe, sabahın ilk ışığı.', price: 0, accent: '#FFB08A', paper: '#241A1C', boxGradient: 'linear-gradient(155deg,#FFC9A8,#F08A6C 55%,#B4523D)', ribbon: '#7A2E22', glow: 'rgba(255,176,138,.35)', free: true },
  { id: 'orman', name: 'Orman', desc: 'Yosun, çam ve derin yeşil.', price: 0, accent: '#8FE3B0', paper: '#141F1A', boxGradient: 'linear-gradient(155deg,#B7F0C8,#4FAF7C 55%,#22664A)', ribbon: '#0E3B29', glow: 'rgba(143,227,176,.32)', free: true },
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
  { id: 'yilbasi-isiklari', name: 'Yılbaşı Işıkları', desc: 'Sıcak sarı ışıklar, kırmızı bir kurdele.', price: 0, accent: '#FFD98A', paper: '#1A1410', boxGradient: 'linear-gradient(155deg,#FFE7B0,#D9A441 55%,#7A2E2E)', ribbon: '#4A1616', glow: 'rgba(255,217,138,.42)', seasonal: 'yilbasi' },
  { id: 'sinav-gecesi', name: 'Sınav Gecesi', desc: 'Mavi bir masa lambası, açık bir defter.', price: 0, accent: '#A8C8F0', paper: '#101827', boxGradient: 'linear-gradient(155deg,#CFE0FF,#6F8FC8 55%,#2E3F6B)', ribbon: '#14213F', glow: 'rgba(168,200,240,.38)', seasonal: 'sinav' },
  { id: 'bahar-cicegi', name: 'Bahar Çiçeği', desc: 'Pembe bir çiçek, yeşil bir dal.', price: 0, accent: '#FFC2D6', paper: '#1B1F18', boxGradient: 'linear-gradient(155deg,#FFD9E5,#F0A0B8 55%,#5E8A5A)', ribbon: '#2F4A2C', glow: 'rgba(255,194,214,.36)', seasonal: 'bahar' },
  { id: 'bayram-sekeri', name: 'Bayram Şekeri', desc: 'Renkli bir tabak, tarçınlı bir koku.', price: 0, accent: '#FFC09A', paper: '#211812', boxGradient: 'linear-gradient(155deg,#FFE1C0,#E89A63 55%,#8A3D2A)', ribbon: '#4A2318', glow: 'rgba(255,192,154,.36)', seasonal: 'bayram' },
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
];

export function boxSparkReward(type: BoxType): number {
  return BOXES[type].sparks;
}
