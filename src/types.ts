export type CategoryId = 'sosyal' | 'beden' | 'zihin' | 'yaraticilik' | 'iliski' | 'gizem';
export type DurationBucket = 'kisa' | 'orta' | 'uzun';
export type Place = 'ev' | 'disari' | 'her';
export type SocialLevel = 0 | 1 | 2 | 3;
export type Difficulty = 1 | 2 | 3 | 4 | 5;
export type Rarity = 'yaygin' | 'nadir' | 'efsane' | 'gizli';
export type MoodId = 'iyi' | 'sakin' | 'gururlu' | 'zor' | 'degisik';
export type BoxType = 'gunluk' | 'nadir' | 'efsane' | 'gizli' | 'arkadas' | 'hediye' | 'donus';
export type Hours = 'sabah' | 'gunduz' | 'aksam' | 'gece' | 'her';
export type TaskStatus =
  | 'yeni'
  | 'acildi'
  | 'tamamlandi'
  | 'kismen'
  | 'yapilmadi'
  | 'ertelendi'
  | 'degistirildi';

export interface Task {
  id: string;
  text: string;
  category: CategoryId;
  sub: string;
  duration: DurationBucket;
  difficulty: Difficulty;
  social: SocialLevel;
  money: boolean;
  place: Place;
  photo: boolean;
  hours: Hours;
  cooldown: number;
  flags: string[];
  minAge: number;
}

export type Pronoun = 'sen' | 'siz';
export type AgeBucket = '13-17' | '18-24' | '25-34' | '35-44' | '45-54' | '55+' | 'gizli';

export interface Profile {
  name: string;
  pronoun: Pronoun;
  categories: CategoryId[];
  difficulty: 1 | 2 | 3;
  dailyMinutes: 2 | 5 | 15;
  notifyHour: number;
  socialEnabled: boolean;
  ageBucket: AgeBucket;
  onboardingDone: boolean;
  flexibleStreak: boolean;
  quietHours: boolean;
  joinedAt: string;
}

export interface Preferences {
  fontScale: number;
  highContrast: boolean;
  reduceMotion: boolean;
  haptics: boolean;
  sound: boolean;
  notifications: boolean;
  /** Kilit ekranı odak sayacı; yalnızca kullanıcı sayacı başlatınca görünür. */
  focusLive: boolean;
}

export interface Economy {
  sparks: number;
  stardust: number;
  xp: number;
  lifetimeSparks: number;
}

export interface StreakState {
  current: number;
  longest: number;
  lastCompleted: string | null;
  freezes: number;
  freezeMonth: string;
  skipUsedWeek: string | null;
}

export interface Completion {
  id: string;
  taskId: string;
  text: string;
  category: CategoryId;
  sub: string;
  rarity: Rarity;
  at: string;
  day: string;
  note?: string;
  mood?: MoodId;
  hasPhoto: boolean;
  hasAudio: boolean;
  partial: boolean;
  sparks: number;
  xp: number;
  shared: boolean;
}

export interface DayState {
  date: string;
  taskId: string | null;
  boxType: BoxType;
  status: TaskStatus;
  openedAt?: string;
  rerolls: number;
  assignedAt: string;
  friendNote?: string;
  fromName?: string;
  isWelcome?: boolean;
  /** Dün "bugün olmadı" denildiyse bugün daha yumuşak bir kutu seçilir. */
  gentle?: boolean;
  rerolledIds: string[];
  reasons?: string[];
  rarity?: Rarity;
  /** Aktif sezon kutusuysa sezon kimliği. */
  season?: string;
  /** Mikro mod ile seçilmiş bir dakikalık görev. */
  micro?: boolean;
  /** "Sonra" dendiyse zaman damgası; kutu silinmez, yarın da burada kalır. */
  postponedAt?: string;
  /** Bu görev bir sezon hikâyesi bölümünden seçildiyse. */
  story?: { arcId: string; chapterId: string };
  /** Health Connect adım verisi bugünkü hareket görevini doğruladı. */
  healthVerified?: boolean;
}

export interface DailyMetaState {
  date: string;
  ids: string[];
  claimed: string[];
  bonusClaimed: boolean;
}

export interface Inventory {
  owned: string[];
  equipped: { theme: string; frame: string; avatar: string };
}

export interface SocialIdentity {
  deviceId: string;
  displayName: string;
  shareAnonymously: boolean;
  reacted: Record<string, string>;
  hidden: boolean;
  /** 0.25.0 · Benzersiz topluluk etiketi; boşsa yalnızca görünen ad kullanılır. */
  username: string;
  /** 0.25.0 · Arkadaşların görebildiği kısa biyografi. */
  bio: string;
  /** 0.25.0 · Profil arkasındaki canlı fon kimliği. */
  backdrop: string;
  /** 0.25.0 · Profilde sergilenen rozet; yalnızca kazanılmış olabilir. */
  showcaseBadge: string | null;
  /** 0.25.0 · Hesap silme ve profil yazma için cihazda kalan gizli anahtar. */
  accountToken: string;
  /** 0.26.0 · Yedi gün görünen kısa durum; boşsa gösterilmez. */
  statusText: string;
  /** 0.26.0 · Durumun yanındaki tek emoji. */
  statusEmoji: string;
  /** 0.26.0 · Durumun son geçerlilik anı (ISO); geçmişse gösterilmez. */
  statusUntil: string | null;
}

export interface ChallengeState {
  done: boolean;
  at?: string;
  shared: boolean;
  claimed?: boolean;
}

export type Energy = 'nazik' | 'denge' | 'cesur';

export interface BreathSession {
  id: string;
  at: string;
  seconds: number;
}

export interface SocialMeta {
  friends: number;
  clan: boolean;
  clanOwner: boolean;
}

export interface FocusState {
  minutes: number;
  sessions: number;
}

/** Tek bir odak oturumu; cihazda kalır, yalnızca kullanıcı başlatınca oluşur. */
export interface FocusSession {
  id: string;
  at: string;
  /** YYYY-MM-DD */
  day: string;
  minutes: number;
  taskText: string;
  taskId?: string;
}

export interface PathStepRecord {
  /** Sıfır tabanlı adım. */
  step: number;
  /** YYYY-MM-DD */
  day: string;
  at: string;
  note?: string;
}

/** Bir yolun kullanıcıya ait ilerlemesi. */
export interface PathRun {
  pathId: string;
  startedAt: string;
  completed: PathStepRecord[];
  finishedAt?: string;
}

export interface PathState {
  active: PathRun | null;
  history: PathRun[];
}

export interface WeeklyReview {
  id: string;
  /** Pazartesi başlangıçlı hafta anahtarı. */
  weekKey: string;
  at: string;
  wins: string;
  friction: string;
  intention: string;
  mood?: MoodId;
}

/** 0.22.0 · Geleceğe bırakılan, açılma günü gelene kadar kapalı mektup. */
export interface TimeCapsule {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  /** YYYY-MM-DD · bu günden itibaren açılabilir. */
  openAt: string;
  openedAt?: string;
}

export interface RitualStepState {
  taskId: string;
  done: boolean;
}

/** Bugün süren ritüel: adımlar işaretlendikçe ilerler, gün sonunda sıfırlanır. */
export interface RitualRun {
  id: string;
  /** YYYY-MM-DD */
  day: string;
  startedAt: string;
  steps: RitualStepState[];
}

/** Konum tercihi; koordinatlar burada tutulmaz, yalnızca "evde/dışarıda" sonucu. */
export interface LocationState {
  enabled: boolean;
  outside: boolean | null;
  checkedAt: string | null;
  method: 'manual' | 'device' | null;
}

/** Health Connect'ten okunan son değerler; yalnızca cihazda saklanır. */
export interface HealthState {
  connected: boolean;
  steps: number | null;
  sleepMinutes: number | null;
  /** Uyku izni verildi mi? Adım izni tek başına yeterli. */
  sleepGranted: boolean;
  syncedAt: string | null;
  lastVerifiedDay: string | null;
}

/** 0.18.0 · Sezonluk hikâye yayı: bir koşu, haftalık bölümler. */
export interface StoryRun {
  arcId: string;
  /** Yerel günün başlangıcı; bölümler buradan 7 günde bir açılır. */
  startedAt: string;
  completedChapters: string[];
  /** chapterId → tamamlanan görev kimliği. */
  chapterTasks: Record<string, string>;
  completedAt?: string;
}

export interface StoryHistoryEntry {
  arcId: string;
  completedAt: string;
}

export interface StoryState {
  active: StoryRun | null;
  history: StoryHistoryEntry[];
}

export interface AppState {
  version: number;
  profile: Profile;
  preferences: Preferences;
  economy: Economy;
  streak: StreakState;
  completions: Completion[];
  days: Record<string, DayState>;
  meta: DailyMetaState | null;
  inventory: Inventory;
  badges: Record<string, string>;
  social: SocialIdentity;
  challenges: Record<string, ChallengeState>;
  seen: Record<string, string>;
  premium: boolean;
  tutorialStep: number;
  lastOpen: string;
  favorites: string[];
  journal: JournalEntry[];
  inbox: InboxItem[];
  energy: Energy;
  weeklyGoal: number;
  weeklyGoalClaims: string[];
  breaths: BreathSession[];
  focus: FocusState;
  /** 0.21.0 · Odak oturumlarının cihazda kalan günlüğü. */
  focusLog: FocusSession[];
  /** 0.21.0 · Rehberli yollar: tek aktif yol + biten yol geçmişi. */
  paths: PathState;
  /** 0.21.0 · Haftalık değerlendirmeler; haftada bir kayıt. */
  reviews: WeeklyReview[];
  /** 0.22.0 · Günlük kart çekilişleri: gün anahtarı -> kart kimliği. */
  dailyCards: Record<string, string>;
  /** 0.22.0 · Koleksiyona alınan kartlar. */
  savedCards: string[];
  /** 0.22.0 · Zaman kapsülleri; kapalı ve açılmış mektuplar. */
  capsules: TimeCapsule[];
  /** 0.23.0 · Haftalık bingo: hafta anahtarı -> alınan çizgiler. */
  bingoClaims: Record<string, string[]>;
  /** 0.24.0 · Anı fenerinin yandığı geceler; her gün en fazla bir kez. */
  lanternNights: string[];
  socialMeta: SocialMeta;
  spins: Record<string, number>;
  moodsByDay: Record<string, MoodId>;
  ritual: RitualRun | null;
  ritualClaims: string[];
  failures: { at: string; category: CategoryId; day: string }[];
  lastResult: CompletionResult | null;
  toast: { id: string; text: string; tone?: 'default' | 'success' | 'soft' } | null;
  /** 0.15.0 · Mikro mod tercihi (1 dakikalık görevler). */
  microMode: boolean;
  /** Alınan sezon kutuları: `${seasonId}-${yıl}`. */
  seasonClaims: string[];
  /** Bugün açılamayan sezon kutusu yarına taşınır. */
  pendingSeasonal: string | null;
  /** Gün → görev kimliği: anonim topluluk sayacına katıldığın günler. */
  communitySteps: Record<string, string>;
  /** 0.16.0 · Konum yalnızca cihazda: evde/dışarıda tercihi. */
  location: LocationState;
  /** 0.16.0 · Health Connect özeti (adım/uyku). */
  health: HealthState;
  /** 0.18.0 · Sezonluk hikâye yayı ilerlemesi. */
  story: StoryState;
  /** Oy verilen topluluk önerileri; aynı öneriye iki kez oy sayılmaz. */
  suggestionVotes: number[];
}

export type InboxKind = 'rozet' | 'seviye' | 'meydan' | 'sistem' | 'seri';

export interface InboxItem {
  id: string;
  at: string;
  title: string;
  body: string;
  kind: InboxKind;
  read: boolean;
}

export interface JournalEntry {
  id: string;
  /** YYYY-MM-DD */
  day: string;
  at: string;
  promptId: string;
  text: string;
  mood?: MoodId;
}

export interface CompletionResult {
  completion: Completion;
  task: Task;
  newBadges: string[];
  levelUp: { from: number; to: number; rewards: LevelUpRewardInfo[] } | null;
  streak: { usedFreeze: boolean; reset: boolean; skipped: boolean; comeback: boolean };
  missionProgress: string[];
}

export interface LevelUpRewardInfo {
  level: number;
  label: string;
  sparks: number;
  freeze: number;
  theme?: string;
}

export interface TaskScoreContext {
  now: Date;
  profile: Profile;
  history: Completion[];
  seenTaskIds: Record<string, string>;
  interests: Record<string, number>;
  socialEnabled: boolean;
}
