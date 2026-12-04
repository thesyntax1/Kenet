import type {
  CategoryId,
  Difficulty,
  DurationBucket,
  Hours,
  Place,
  SocialLevel,
  StoryRun,
  StoryState,
  Task,
} from '../types';
import type { SeasonWindow } from './seasons';
import { inSeasonWindow } from '../lib/seasonWindow';

export type StoryArcId = 'cesaret' | 'sinav' | 'bayram' | 'kis';

export interface StoryTaskSeed {
  text: string;
  category: CategoryId;
  sub: string;
  duration: DurationBucket;
  difficulty: Difficulty;
  social: SocialLevel;
  money?: boolean;
  place?: Place;
  photo?: boolean;
  hours?: Hours;
}

export interface StoryChapter {
  id: string;
  arcId: StoryArcId;
  number: number;
  title: string;
  kicker: string;
  /** Kilitliyken gösterilen tek cümlelik merak cümlesi. */
  teaser: string;
  story: string;
  prompt: string;
  tasks: Task[];
}

export interface StoryArc {
  id: StoryArcId;
  title: string;
  subtitle: string;
  emoji: string;
  accent: string;
  soft: string;
  /** Editor notu: pencerenin yaklaşık olduğu arayüzde de yazar. */
  windowLabel: string;
  windows: SeasonWindow[];
  intro: string;
  closing: string;
  chapters: StoryChapter[];
}

interface ChapterSeed extends Omit<StoryChapter, 'id' | 'arcId' | 'number' | 'tasks'> {
  tasks: StoryTaskSeed[];
}

interface ArcSeed extends Omit<StoryArc, 'chapters'> {
  chapters: ChapterSeed[];
}

const WINTER: SeasonWindow[] = [{ startMonth: 11, startDay: 1, endMonth: 0, endDay: 15 }];
const EXAM: SeasonWindow[] = [
  { startMonth: 0, startDay: 16, endMonth: 1, endDay: 28 },
  { startMonth: 4, startDay: 15, endMonth: 5, endDay: 15 },
];
const COURAGE: SeasonWindow[] = [{ startMonth: 2, startDay: 1, endMonth: 3, endDay: 15 }];
const FEAST: SeasonWindow[] = [
  { startMonth: 3, startDay: 16, endMonth: 4, endDay: 14 },
  { startMonth: 5, startDay: 16, endMonth: 6, endDay: 10 },
];

const ARCS: ArcSeed[] = [
  {
    id: 'cesaret',
    title: 'Cesaret Haftaları',
    subtitle: 'Dört hafta, dört küçük eşik',
    emoji: '🌱',
    accent: '#F5B942',
    soft: 'rgba(245,185,66,.13)',
    windowLabel: '1 Mart – 15 Nisan',
    windows: COURAGE,
    intro:
      'Cesaret, sesin hiç titremeden çıkması değil. Bazen bir merhaba, bazen tek cümlelik bir hayır. Bu dört hafta, kendini zorlamadan bir adım daha ileri gitmek için.',
    closing:
      'Eşikler geçildikçe küçülür. Bugün attığın adım, yarın başka bir kapıyı aralayabilir; acele etmeden.',
    chapters: [
      {
        title: 'Eşik',
        kicker: '1. hafta · küçük merhaba',
        teaser: 'Bir merhaba, yeni bir kapı aralayabilir.',
        story:
          'Bugün büyük bir sahne yok. Sadece tanıdık bir yüzle göz teması, bir teşekkür ya da kısa bir mesaj. Cesaret çoğu zaman sesli değil; küçük bir temasla başlar.',
        prompt: 'Bugün hangi küçük eşik seni bekliyor?',
        tasks: [
          { text: 'Bir tanıdığına sebepsiz bir merhaba yaz', category: 'sosyal', sub: 'iletisim', duration: 'kisa', difficulty: 2, social: 1 },
          { text: 'Bir mağazada çalışana içten bir teşekkür et', category: 'sosyal', sub: 'yabanci', duration: 'kisa', difficulty: 2, social: 2, place: 'disari' },
        ],
      },
      {
        title: 'Ses',
        kicker: '2. hafta · duyulmak',
        teaser: 'Fikrin doğru olmak zorunda değil; sadece senin.',
        story:
          'Bir grupta konuşmak, herkesi memnun etmek zorunda değil. Tek bir cümle, “ben buradayım” demenin yeterli bir yolu olabilir. Bugün fikrini yumuşak ama net bir sesle bırak.',
        prompt: 'Söylemekten çekindiğin o tek cümle ne?',
        tasks: [
          { text: 'Bir grupta fikrini tek cümleyle söyle', category: 'sosyal', sub: 'grup', duration: 'orta', difficulty: 3, social: 2 },
          { text: 'Sevdiğin bir şeyi birine öner', category: 'sosyal', sub: 'iletisim', duration: 'kisa', difficulty: 2, social: 1 },
        ],
      },
      {
        title: 'Hayır',
        kicker: '3. hafta · sınır',
        teaser: 'Hayır demek, ilişkiyi bitirmek değil.',
        story:
          'Her evet, bir yerden zaman ve enerji alır. Kendi sınırını söylemek, karşındakini silmek değil; ilişkiye gerçek bir mesafe bırakmak. Bugün küçük bir hayır, yarın daha dürüst bir evet olabilir.',
        prompt: 'Hangi “evet” aslında içinden “hayır” diyor?',
        tasks: [
          { text: 'İstemediğin bir şeye nazikçe hayır de', category: 'sosyal', sub: 'sinir', duration: 'orta', difficulty: 4, social: 1 },
          { text: 'Bir konuda kendi sınırını tek cümleyle söyle', category: 'sosyal', sub: 'sinir', duration: 'orta', difficulty: 3, social: 1 },
        ],
      },
      {
        title: 'İz',
        kicker: '4. hafta · geriye kalan',
        teaser: 'Cesaret, anlatıldıkça çoğalır.',
        story:
          'Cesaretin izi çoğu zaman büyük bir alkış değil; içinde kalan küçük bir açıklık. Bugün o anı birine anlat ya da kendine not bırak. Hatırlamak, tekrar cesaret etmenin sessiz başlangıcı.',
        prompt: 'Bu ay hangi küçük cesaretin seni şaşırttı?',
        tasks: [
          { text: 'Cesaret ettiğin bir anı birine anlat', category: 'sosyal', sub: 'iletisim', duration: 'orta', difficulty: 3, social: 1 },
          { text: 'Kendine küçük bir cesaret notu yaz', category: 'zihin', sub: 'yazma', duration: 'kisa', difficulty: 1, social: 0 },
        ],
      },
    ],
  },
  {
    id: 'sinav',
    title: 'Sınav Dönemi Sakinliği',
    subtitle: 'Dört hafta, dört nefes',
    emoji: '📚',
    accent: '#A8C8F0',
    soft: 'rgba(168,200,240,.14)',
    windowLabel: '16 Ocak – 28 Şubat · 15 Mayıs – 15 Haziran',
    windows: EXAM,
    intro:
      'Sınav takvimi yaklaşırken her şey daha yüksek sesli olabilir. Bu hikâye senden daha fazla çalışmanı istemiyor; çalışırken kendine de yer açmanı istiyor. Dört hafta boyunca küçük molalar, nefesler ve dürüst cümleler var.',
    closing:
      'Sınav bir gün, senin ritmin daha uzun. Bugün kendine gösterdiğin özen, sonuçtan bağımsız olarak seninle kalacak.',
    chapters: [
      {
        title: 'Masa',
        kicker: '1. hafta · başlamadan',
        teaser: 'Bazen başlamak için önce durmak gerekir.',
        story:
          'Masanın üstü dağınık olabilir, zihnin de. Bugün dersin ilk sayfasından önce bir dakika dur. Nefesini saymadan, sadece duy. Küçük bir düzen, içeriye biraz yer açar.',
        prompt: 'Başlamadan önce neye ihtiyacın var?',
        tasks: [
          { text: 'Çalışmaya başlamadan önce 60 saniye nefes al', category: 'beden', sub: 'durus', duration: 'kisa', difficulty: 1, social: 0 },
          { text: 'Masanı 2 dakikada topla, tek bir şeyi kaldır', category: 'yaraticilik', sub: 'duzen', duration: 'kisa', difficulty: 1, social: 0 },
        ],
      },
      {
        title: 'Mola',
        kicker: '2. hafta · durmak',
        teaser: 'Mola, kaybedilen zaman değil.',
        story:
          'Beyin, aralıksız çalıştığında daha iyi çalışmıyor. On dakikalık ekransız bir mola, bir bardak su, gevşeyen omuzlar… Bunlar “kaçış” değil; devam edebilmek için küçük bakım.',
        prompt: 'Kısa bir mola sana neyi geri veriyor?',
        tasks: [
          { text: 'On dakika ekransız mola ver', category: 'beden', sub: 'dinlenme', duration: 'orta', difficulty: 1, social: 0 },
          { text: 'Bir bardak su iç ve omuzlarını gevşet', category: 'beden', sub: 'su', duration: 'kisa', difficulty: 1, social: 0 },
        ],
      },
      {
        title: 'Kendi hızın',
        kicker: '3. hafta · karşılaştırmadan',
        teaser: 'Herkesin takvimi aynı değil.',
        story:
          'Birinin bitirdiği sayfa, senin eksikliğin değil. Bugün başkalarının notlarını konuşmadan bir arkadaşına nasıl olduğunu sor. Kendi hızını görmek için küçük bir alan aç.',
        prompt: 'Kendi hızınla ilgili hangi cümleye ihtiyacın var?',
        tasks: [
          { text: 'Sınavı konuşmadan bir arkadaşına nasıl olduğunu sor', category: 'iliski', sub: 'dost', duration: 'kisa', difficulty: 2, social: 1 },
          { text: 'Bugün yaptığın üç küçük şeyi yaz', category: 'zihin', sub: 'yazma', duration: 'kisa', difficulty: 1, social: 0 },
        ],
      },
      {
        title: 'Sonra',
        kicker: '4. hafta · sınavdan sonra',
        teaser: 'Sonuçtan önce de bir hayat var.',
        story:
          'Sınav bittiğinde ilk gelen şey rahatlama değil, boşluk olabilir. Bugün kendine küçük bir ödül ver; bir yakınına teşekkür et. Sonuç ne olursa olsun, bu haftaların içinden geçen sen bir şey öğrendin.',
        prompt: 'Sınavdan sonra kendine ne söylemek istersin?',
        tasks: [
          { text: 'Sınavdan sonra kendine küçük bir ödül ver', category: 'gizem', sub: 'kendine', duration: 'kisa', difficulty: 1, social: 0 },
          { text: 'Bir yakınına teşekkür et', category: 'iliski', sub: 'aile', duration: 'kisa', difficulty: 1, social: 1 },
        ],
      },
    ],
  },
  {
    id: 'bayram',
    title: 'Bayram Nazikliği',
    subtitle: 'Dört hafta, dört sofralık naziklik',
    emoji: '🍬',
    accent: '#FFC09A',
    soft: 'rgba(255,192,154,.14)',
    windowLabel: '16 Nisan – 14 Mayıs · 16 Haziran – 10 Temmuz (yaklaşık)',
    windows: FEAST,
    intro:
      'Bayram herkes için aynı geçmez. Kimi için kalabalık, kimi için sessizlik; kimi için özlem, kimi için bir arada olma. Bu hikâye tek bir doğru bayram tarifi vermiyor. Sadece kendine de yer bırakan küçük bir naziklik alanı açıyor.',
    closing:
      'Naziklik, bayramın bittiği yerde de kalabilir. Bir mesaj, bir tabak, beş dakikalık sessizlik… Hangisi bugün sana iyi geldiyse, o yeter.',
    chapters: [
      {
        title: 'Hazırlık',
        kicker: '1. hafta · telaştan önce',
        teaser: 'Hazırlık, sadece sofraya değil; kendine de yer açmak.',
        story:
          'Bayram öncesi liste uzayabilir. Bugün o listeden birini seç: bir yakına kısa bir mesaj ya da hazırlıkta küçük bir yardım. Kimse tek başına yetişmek zorunda değil; yardım istemek de bir tür naziklik.',
        prompt: 'Hazırlığın içinde kendine ne kadar yer var?',
        tasks: [
          { text: 'Bayram öncesi bir yakınına kısa bir mesaj at', category: 'iliski', sub: 'aile', duration: 'kisa', difficulty: 1, social: 1 },
          { text: 'Bir yakınına hazırlık için yardım teklif et', category: 'iliski', sub: 'nezaket', duration: 'orta', difficulty: 2, social: 1 },
        ],
      },
      {
        title: 'Sofra',
        kicker: '2. hafta · paylaşmak',
        teaser: 'Bir tabak fazlası, bir kapı aralayabilir.',
        story:
          'Sofra, yemekten fazlası. Birine içten bir cümle söylemek ya da komşuya küçük bir ikram götürmek, kelimesiz bir “seni görüyorum” olabilir. Bugün paylaşacak bir şey seç; büyük olmak zorunda değil.',
        prompt: 'Paylaştığında sana ne dönüyor?',
        tasks: [
          { text: 'Sofrada birine içten bir şey söyle', category: 'iliski', sub: 'aile', duration: 'kisa', difficulty: 2, social: 1 },
          { text: 'Bir komşuya küçük bir ikram götür', category: 'sosyal', sub: 'nezaket', duration: 'orta', difficulty: 2, social: 1 },
        ],
      },
      {
        title: 'Ziyaret',
        kicker: '3. hafta · kalabalıkta',
        teaser: 'Ziyaret ederken kendini de yanında götür.',
        story:
          'Kalabalık bazen besleyici, bazen yorucu. Bir büyüğüne gerçek bir soru sorup cevabını dinlemek, bağ kurmanın sakin bir yolu. Ama beş dakika sessizlik de bu haftanın parçası; geri çekilmek kabalık değil.',
        prompt: 'Kalabalıkta kendine nasıl yer açıyorsun?',
        tasks: [
          { text: 'Ziyaret ettiğin bir büyüğüne bir soru sor ve dinle', category: 'iliski', sub: 'aile', duration: 'orta', difficulty: 2, social: 1 },
          { text: 'Kalabalıkta kendine beş dakika sessizlik ayır', category: 'beden', sub: 'dinlenme', duration: 'kisa', difficulty: 1, social: 0 },
        ],
      },
      {
        title: 'Kalan',
        kicker: '4. hafta · bayramdan sonra',
        teaser: 'Bayram bittiğinde de birinin kapısı çalınabilir.',
        story:
          'Bayramın en sessiz kısmı bazen ertesi gündür. Bugün yalnız kalmış olabilecek birine mesaj at; kalan bir tatlıyı paylaş. Bayram bir tarih değil, birinin hatırlandığını hissettiği an.',
        prompt: 'Bayramdan sonra kimin sesini duymak isterdin?',
        tasks: [
          { text: 'Bayramda yalnız olabilecek birine mesaj at', category: 'iliski', sub: 'dost', duration: 'kisa', difficulty: 2, social: 1 },
          { text: 'Bayramdan kalan bir tatlıyı biriyle paylaş', category: 'sosyal', sub: 'nezaket', duration: 'kisa', difficulty: 1, social: 1 },
        ],
      },
    ],
  },
  {
    id: 'kis',
    title: 'Kış İçe Dönüş',
    subtitle: 'Altı hafta, altı küçük ışık',
    emoji: '❄️',
    accent: '#A9C7E8',
    soft: 'rgba(169,199,232,.15)',
    windowLabel: '1 Aralık – 15 Ocak',
    windows: WINTER,
    intro:
      'Kış, dışarıda azalan ışığın yerine içeride bir yer açma mevsimi. Bu altı hafta, kendini dışarıya kanıtlamadan biraz içeri dönmek için. Her bölümde tek bir küçük ışık var; hepsini aynı anda yakmak zorunda değilsin.',
    closing:
      'İçe dönmek, kaybolmak değil; kendi sesini daha net duymak. Kışın taşıdığı sessizlik, yeni bir şeyin başlamasına yer açabilir.',
    chapters: [
      {
        title: 'İlk kar',
        kicker: '1. hafta · fark etmek',
        teaser: 'Dışarıda küçük bir şey değişti.',
        story:
          'Kışın ilk işareti bazen bir koku, bazen camda bir buğu. Bugün büyük bir plan yapmadan sadece bak. Pencereden gördüğün tek bir şeyi fark et; içini ısıtan bir şeyi de not et.',
        prompt: 'Kış sana ilk neyi fark ettirdi?',
        tasks: [
          { text: 'Pencereden dışarı bak ve tek bir şeyi fark et', category: 'gizem', sub: 'kacis', duration: 'kisa', difficulty: 1, social: 0 },
          { text: 'Kışın seni ısıtan bir şeyi yaz', category: 'zihin', sub: 'yazma', duration: 'kisa', difficulty: 1, social: 0 },
        ],
      },
      {
        title: 'Kısa gün',
        kicker: '2. hafta · yavaşlamak',
        teaser: 'Gün kısaldığında her şeyi yetiştirmek zorunda değilsin.',
        story:
          'Kış günleri daha kısa, enerji bazen daha az. Bugün bir işi yarına bırakmak, tembellik değil; kapasiteni duymak. On dakika gün ışığı almak da küçük bir eşik. İkisinden birini seç.',
        prompt: 'Bugün neyi yarına bırakabilirsin?',
        tasks: [
          { text: 'Bugün bir işi yarına bırak', category: 'beden', sub: 'dinlenme', duration: 'kisa', difficulty: 1, social: 0 },
          { text: 'On dakika gün ışığı al', category: 'beden', sub: 'hareket', duration: 'orta', difficulty: 2, social: 0, place: 'disari' },
        ],
      },
      {
        title: 'İçeri',
        kicker: '3. hafta · yer açmak',
        teaser: 'İçeride seni bekleyen küçük bir köşe var.',
        story:
          'Evde bir köşeyi yumuşatmak, bir battaniyeyi yerleştirmek, sıcak bir içeceği telefonsuz içmek… Bunlar süs değil; “burada biraz dinlenebilirim” demenin yolu. Bugün içerideki alanı biraz daha senin yap.',
        prompt: 'İçeride hangi köşe seni bekliyor?',
        tasks: [
          { text: 'Evde bir köşeyi yumuşat', category: 'yaraticilik', sub: 'duzen', duration: 'orta', difficulty: 1, social: 0 },
          { text: 'Sıcak bir içecek hazırla ve telefonsuz iç', category: 'beden', sub: 'dinlenme', duration: 'kisa', difficulty: 1, social: 0 },
        ],
      },
      {
        title: 'Sıcaklık',
        kicker: '4. hafta · bağ',
        teaser: 'Sıcaklık bazen bir mesajdan gelir.',
        story:
          'Kışın en güçlü ısıtıcısı bazen bir insandır. Uzun zamandır konuşmadığın birine kısa bir mesaj at ya da birine küçük bir iyilik yap. Büyük bir jest değil; karşındakinin görüldüğünü bilmesi yeter.',
        prompt: 'Kimin sesini duymak sana iyi gelirdi?',
        tasks: [
          { text: 'Uzun zamandır konuşmadığın birine kısa bir mesaj at', category: 'iliski', sub: 'dost', duration: 'kisa', difficulty: 2, social: 1 },
          { text: 'Birine kış için küçük bir iyilik yap', category: 'iliski', sub: 'nezaket', duration: 'orta', difficulty: 2, social: 1 },
        ],
      },
      {
        title: 'Karanlık',
        kicker: '5. hafta · duymak',
        teaser: 'Karanlık, üzerine konuşulmayı hak eder.',
        story:
          'Her gün ışık olmak zorunda değil. Bugünkü duygunu tek cümleyle yazmak, ona yer açmak olabilir. Bir dakika sessizce oturup nefesini dinlemek de. Zor bir gün, kötü bir hayat değil.',
        prompt: 'Bugün içinde hangi hava var?',
        tasks: [
          { text: 'Bugünkü duygunu tek cümleyle yaz', category: 'zihin', sub: 'yazma', duration: 'kisa', difficulty: 1, social: 0 },
          { text: 'Bir dakika sessizce otur ve nefesini dinle', category: 'beden', sub: 'durus', duration: 'kisa', difficulty: 1, social: 0 },
        ],
      },
      {
        title: 'Işık',
        kicker: '6. hafta · kapanış',
        teaser: 'Yıl kapanırken içinde kalan ışığı gör.',
        story:
          'Yılın sonuna gelirken büyük bir bilanço çıkarmak zorunda değilsin. Seni güçlendiren üç küçük anı hatırla; yeni yıl için tek bir nazik niyet bırak. Işık, bazen bir cümle kadar küçük.',
        prompt: 'Bu yılın hangi üç anı seni ayakta tuttu?',
        tasks: [
          { text: 'Yılın seni güçlendiren üç anını yaz', category: 'zihin', sub: 'yazma', duration: 'orta', difficulty: 2, social: 0 },
          { text: 'Yeni yıl için tek bir nazik niyet belirle', category: 'zihin', sub: 'yazma', duration: 'kisa', difficulty: 1, social: 0 },
        ],
      },
    ],
  },
];

function taskFlags(arcId: StoryArcId, chapterNumber: number): string[] {
  return ['hikaye', `hikaye:${arcId}:${chapterNumber}`];
}

function buildArc(seed: ArcSeed): StoryArc {
  return {
    ...seed,
    chapters: seed.chapters.map((chapter, index) => {
      const number = index + 1;
      const id = `${seed.id}-${number}`;
      return {
        ...chapter,
        id,
        arcId: seed.id,
        number,
        tasks: chapter.tasks.map((task, taskIndex) => ({
          id: `hikaye-${seed.id}-${number}-${taskIndex + 1}`,
          text: task.text,
          category: task.category,
          sub: task.sub,
          duration: task.duration,
          difficulty: task.difficulty,
          social: task.social,
          money: Boolean(task.money),
          place: task.place ?? 'her',
          photo: Boolean(task.photo),
          hours: task.hours ?? 'her',
          cooldown: 0,
          flags: taskFlags(seed.id, number),
          minAge: 13,
        })),
      };
    }),
  };
}

export const STORY_ARCS: StoryArc[] = ARCS.map(buildArc);

export const STORY_ARC_BY_ID: Record<StoryArcId, StoryArc> = Object.fromEntries(
  STORY_ARCS.map((arc) => [arc.id, arc]),
) as Record<StoryArcId, StoryArc>;

export const STORY_TASKS: Task[] = STORY_ARCS.flatMap((arc) => arc.chapters.flatMap((chapter) => chapter.tasks));

export const STORY_TASK_BY_ID: Record<string, Task> = Object.fromEntries(
  STORY_TASKS.map((task) => [task.id, task]),
);

export const STORY_TASK_META: Record<string, { arcId: StoryArcId; chapterId: string }> = Object.fromEntries(
  STORY_ARCS.flatMap((arc) =>
    arc.chapters.flatMap((chapter) =>
      chapter.tasks.map((task) => [task.id, { arcId: arc.id, chapterId: chapter.id }]),
    ),
  ),
);

export function isStoryTask(task: Task): boolean {
  return task.flags.includes('hikaye');
}

export function storyArcForTask(taskId: string): StoryArc | null {
  const meta = STORY_TASK_META[taskId];
  return meta ? STORY_ARC_BY_ID[meta.arcId] ?? null : null;
}

export function storyChapterForTask(taskId: string): StoryChapter | null {
  const meta = STORY_TASK_META[taskId];
  if (!meta) return null;
  const arc = STORY_ARC_BY_ID[meta.arcId];
  return arc?.chapters.find((chapter) => chapter.id === meta.chapterId) ?? arc?.chapters[0] ?? null;
}

/** Takvimde şu an açık olan hikâye yayı. Öncelik: kış → sınav → bayram → cesaret. */
export function activeStoryArc(date: Date = new Date()): StoryArc | null {
  return STORY_ARCS.find((arc) => arc.windows.some((window) => inSeasonWindow(date, window))) ?? null;
}

export function isStoryArcOpen(arc: StoryArc, date: Date = new Date()): boolean {
  return arc.windows.some((window) => inSeasonWindow(date, window));
}

export function storyArcStatusLabel(arc: StoryArc, date: Date = new Date()): string {
  return isStoryArcOpen(arc, date) ? 'şu an açık' : `penceresi: ${arc.windowLabel}`;
}

function startOfLocalDay(date: Date): Date {
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  return start;
}

/** 1. bölüm başlangıç günü, sonraki bölümler 7 günde bir. */
export function chapterUnlockAt(run: StoryRun, chapterNumber: number): Date {
  const start = new Date(run.startedAt);
  if (Number.isNaN(start.getTime())) return new Date();
  const unlock = startOfLocalDay(start);
  unlock.setDate(unlock.getDate() + Math.max(0, chapterNumber - 1) * 7);
  return unlock;
}

export function isChapterUnlocked(run: StoryRun, chapterNumber: number, now: Date = new Date()): boolean {
  return now.getTime() >= chapterUnlockAt(run, chapterNumber).getTime();
}

export function daysUntilChapter(run: StoryRun, chapterNumber: number, now: Date = new Date()): number {
  const unlock = chapterUnlockAt(run, chapterNumber);
  const diff = unlock.getTime() - startOfLocalDay(now).getTime();
  return Math.max(0, Math.ceil(diff / 86400000));
}

export function storyDoneCount(run: StoryRun | null): number {
  return run?.completedChapters.length ?? 0;
}

export function isStoryCompletedThisYear(story: StoryState, arcId: string, date: Date = new Date()): boolean {
  return story.history.some(
    (entry) => entry.arcId === arcId && new Date(entry.completedAt).getFullYear() === date.getFullYear(),
  );
}

export function normalizeStoryState(value: unknown): StoryState {
  const fallback: StoryState = { active: null, history: [] };
  if (!value || typeof value !== 'object') return fallback;
  const input = value as Partial<StoryState>;
  let active: StoryRun | null = null;
  if (input.active && typeof input.active === 'object') {
    const run = input.active as Partial<StoryRun>;
    const arc = typeof run.arcId === 'string' ? STORY_ARC_BY_ID[run.arcId as StoryArcId] : null;
    const started = typeof run.startedAt === 'string' ? new Date(run.startedAt) : null;
    if (arc && started && !Number.isNaN(started.getTime())) {
      const completedChapters = Array.isArray(run.completedChapters)
        ? run.completedChapters.filter((id): id is string => typeof id === 'string' && arc.chapters.some((chapter) => chapter.id === id))
        : [];
      const chapterTasks =
        run.chapterTasks && typeof run.chapterTasks === 'object'
          ? Object.fromEntries(
              Object.entries(run.chapterTasks).filter(
                ([chapterId, taskId]) =>
                  typeof taskId === 'string' &&
                  arc.chapters.some((chapter) => chapter.id === chapterId && chapter.tasks.some((task) => task.id === taskId)),
              ),
            )
          : {};
      active = {
        arcId: arc.id,
        startedAt: started.toISOString(),
        completedChapters,
        chapterTasks,
        completedAt: typeof run.completedAt === 'string' ? run.completedAt : undefined,
      };
    }
  }
  const history = Array.isArray(input.history)
    ? input.history
        .filter(
          (entry): entry is { arcId: string; completedAt: string } =>
            Boolean(entry) &&
            typeof entry === 'object' &&
            typeof (entry as { arcId?: unknown }).arcId === 'string' &&
            typeof (entry as { completedAt?: unknown }).completedAt === 'string' &&
            Boolean(STORY_ARC_BY_ID[(entry as { arcId: string }).arcId as StoryArcId]),
        )
        .slice(-24)
    : [];
  return { active, history };
}

export interface StoryAdvance {
  story: StoryState;
  arc: StoryArc | null;
  chapter: StoryChapter | null;
  arcCompleted: boolean;
}

/** Günün hikâye görevi tamamlandığında çağrılır; aynı bölüm ikinci kez sayılmaz. */
export function advanceStory(
  story: StoryState,
  dayStory: { arcId: string; chapterId: string } | undefined,
  taskId: string,
  at: string,
): StoryAdvance {
  const empty: StoryAdvance = { story, arc: null, chapter: null, arcCompleted: false };
  if (!dayStory || !story.active || story.active.arcId !== dayStory.arcId) return empty;
  const arc = STORY_ARC_BY_ID[dayStory.arcId as StoryArcId];
  const chapter = arc?.chapters.find((item) => item.id === dayStory.chapterId);
  if (!arc || !chapter) return empty;
  const active = story.active;
  if (active.completedAt || active.completedChapters.includes(chapter.id)) return { ...empty, arc, chapter };
  if (!chapter.tasks.some((task) => task.id === taskId)) return { ...empty, arc, chapter };
  const completedChapters = [...active.completedChapters, chapter.id];
  const chapterTasks = { ...active.chapterTasks, [chapter.id]: taskId };
  const arcCompleted = completedChapters.length >= arc.chapters.length;
  const nextActive: StoryRun = {
    ...active,
    completedChapters,
    chapterTasks,
    completedAt: arcCompleted ? at : active.completedAt,
  };
  const history = arcCompleted
    ? [...story.history.filter((entry) => !(entry.arcId === arc.id && entry.completedAt === at)), { arcId: arc.id, completedAt: at }].slice(-24)
    : story.history;
  return { story: { active: nextActive, history }, arc, chapter, arcCompleted };
}

export function startStoryRun(arc: StoryArc, now: Date = new Date()): StoryRun {
  return {
    arcId: arc.id,
    startedAt: startOfLocalDay(now).toISOString(),
    completedChapters: [],
    chapterTasks: {},
  };
}
