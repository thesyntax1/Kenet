import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { BADGE_BY_ID, BADGES, evaluateBadges } from '../data/badges';
import { BOXES } from '../data/boxes';
import { DAILY_MISSIONS, weeklyChallengeFor } from '../data/meta';
import { AVATARS, FRAMES, THEMES, THEME_BY_ID } from '../data/boxes';
import { TASK_BY_ID, getTask } from '../data/tasks';
import { applyCompletion, refillMonthlyFreezes } from '../engine/streak';
import { badgeStats } from '../engine/stats';
import { completionReward, rewardsBetween } from '../engine/progression';
import { recommendTask, chooseBoxType } from '../engine/recommend';
import { healthVerifiesTask } from '../engine/health';
import { randomId } from '../engine/rng';
import { addDays, dayKey, daysBetween, weekStartKey } from '../lib/date';
import { RITUAL_BY_ID } from '../data/rituals';
import { PATH_BY_ID } from '../data/paths';
import { CARD_BY_ID, cardForDay } from '../data/cards';
import { CAPSULE_DAY_OPTIONS } from '../data/capsules';
import { bingoBoard, bingoClaimable, bingoReward } from '../engine/bingo';
import { LANTERN_REWARD, lanternMemory } from '../engine/lantern';
import { cleanBackdrop, cleanBio, cleanDisplayName, cleanStatusEmoji, cleanStatusText, newAccountToken, normalizeUsername, statusEndsAt, usernameProblem } from '../lib/account';
import { DEFAULT_BACKDROP } from '../data/profileLooks';
import { SEASON_BY_ID, activeSeason, seasonClaimKey } from '../data/seasons';
import {
  STORY_ARC_BY_ID,
  advanceStory,
  isChapterUnlocked,
  isStoryArcOpen,
  isStoryCompletedThisYear,
  isStoryTask,
  normalizeStoryState,
  startStoryRun,
  type StoryArcId,
} from '../data/story';
import type {
  AppState,
  BoxType,
  CategoryId,
  Completion,
  CompletionResult,
  DayState,
  InboxItem,
  BreathSession,
  Energy,
  HealthState,
  FocusSession,
  JournalEntry,
  LocationState,
  MoodId,
  Preferences,
  Profile,
  Rarity,
  RitualRun,
  WeeklyReview,
  TimeCapsule,
  SocialMeta,
  SocialIdentity,
} from '../types';

const STORAGE_KEY = 'kutucuk-state-v1';
const TOTAL_FREE_REROLLS = 1;
const PREMIUM_REROLLS = 3;
const REROLL_COST = 20;

const NAMES = ['Meraklı Kutu', 'Gece Yolcusu', 'Küçük Kâşif', 'Sessiz Kıvılcım', 'Kutu Meraklısı', 'Yıldız Toplayıcı'];

export function defaultProfile(): Profile {
  return {
    name: '',
    pronoun: 'sen',
    categories: ['sosyal', 'beden', 'zihin', 'yaraticilik', 'iliski', 'gizem'],
    difficulty: 2,
    dailyMinutes: 5,
    notifyHour: 20,
    socialEnabled: true,
    ageBucket: 'gizli',
    onboardingDone: false,
    flexibleStreak: true,
    quietHours: true,
    joinedAt: new Date().toISOString(),
  };
}

function normalizeSocial(input: Partial<SocialIdentity> | undefined, fallback: SocialIdentity): SocialIdentity {
  const username = normalizeUsername(typeof input?.username === 'string' ? input.username : '');
  const token = typeof input?.accountToken === 'string' ? input.accountToken.trim() : '';
  const statusText = cleanStatusText(typeof input?.statusText === 'string' ? input.statusText : fallback.statusText);
  return {
    ...fallback,
    ...input,
    displayName: cleanDisplayName(typeof input?.displayName === 'string' ? input.displayName : fallback.displayName) || fallback.displayName,
    username: usernameProblem(username) === null ? username : '',
    bio: cleanBio(typeof input?.bio === 'string' ? input.bio : fallback.bio),
    backdrop: cleanBackdrop(input?.backdrop, DEFAULT_BACKDROP),
    showcaseBadge: typeof input?.showcaseBadge === 'string' ? input.showcaseBadge : null,
    accountToken: token.length >= 12 ? token : fallback.accountToken,
    statusText,
    statusEmoji: statusText ? cleanStatusEmoji(typeof input?.statusEmoji === 'string' ? input.statusEmoji : fallback.statusEmoji) : '',
    statusUntil:
      statusText && typeof input?.statusUntil === 'string' && Number.isFinite(Date.parse(input.statusUntil))
        ? new Date(input.statusUntil).toISOString()
        : null,
  };
}

function defaultState(): AppState {
  return {
    version: 1,
    profile: defaultProfile(),
    preferences: { fontScale: 1, highContrast: false, reduceMotion: false, haptics: true, sound: true, notifications: true, focusLive: true },
    economy: { sparks: 0, stardust: 0, xp: 0, lifetimeSparks: 0 },
    streak: { current: 0, longest: 0, lastCompleted: null, freezes: 1, freezeMonth: '', skipUsedWeek: null },
    completions: [],
    days: {},
    meta: null,
    inventory: {
      owned: ['gece', 'seftali', 'orman', 'sade', 'kutu', 'kedi', 'altin-cerceve'],
      equipped: { theme: 'gece', frame: 'sade', avatar: 'kutu' },
    },
    badges: {},
    social: {
      deviceId: randomId('cihaz'),
      displayName: NAMES[Math.floor(Math.random() * NAMES.length)],
      shareAnonymously: false,
      reacted: {},
      hidden: false,
      username: '',
      bio: '',
      backdrop: DEFAULT_BACKDROP,
      showcaseBadge: null,
      accountToken: newAccountToken(),
      statusText: '',
      statusEmoji: '',
      statusUntil: null,
    },
    challenges: {},
    seen: {},
    premium: false,
    tutorialStep: 0,
    lastOpen: new Date().toISOString(),
    favorites: [],
    journal: [],
    inbox: [],
    energy: 'denge',
    weeklyGoal: 4,
    weeklyGoalClaims: [],
    breaths: [],
    focus: { minutes: 0, sessions: 0 },
    focusLog: [],
    paths: { active: null, history: [] },
    reviews: [],
    dailyCards: {},
    savedCards: [],
    capsules: [],
    bingoClaims: {},
    lanternNights: [],
    socialMeta: { friends: 0, clan: false, clanOwner: false },
    spins: {},
    moodsByDay: {},
    ritual: null,
    ritualClaims: [],
    failures: [],
    lastResult: null,
    toast: null,
    microMode: false,
    seasonClaims: [],
    pendingSeasonal: null,
    communitySteps: {},
    location: { enabled: false, outside: null, checkedAt: null, method: null },
    health: { connected: false, steps: null, sleepMinutes: null, sleepGranted: false, syncedAt: null, lastVerifiedDay: null },
    suggestionVotes: [],
    story: { active: null, history: [] },
  };
}

export type ItemKind = 'theme' | 'frame' | 'avatar';

export interface CompleteInput {
  note?: string;
  mood?: MoodId;
  hasPhoto: boolean;
  hasAudio: boolean;
  partial: boolean;
  shareToFeed: boolean;
}

interface GameActions {
  ensureToday: () => void;
  finishOnboarding: (profile: Partial<Profile>) => void;
  openBox: (boxType?: BoxType) => void;
  openPremiumBox: () => boolean;
  rerollTask: () => { ok: boolean; message: string };
  completeTask: (input: CompleteInput) => CompletionResult | null;
  failTask: () => void;
  postponeTask: () => void;
  resumeTask: () => void;
  claimMission: (id: string) => void;
  claimBonus: () => void;
  claimChallenge: () => { ok: boolean; reward: number };
  startChallenge: () => { ok: boolean; message: string };
  markChallengeShared: () => void;
  buy: (kind: ItemKind, id: string, price: number) => { ok: boolean; message: string };
  equip: (kind: ItemKind, id: string) => void;
  setPrefs: (prefs: Partial<Preferences>) => void;
  setProfile: (profile: Partial<Profile>) => void;
  setPremium: (value: boolean) => void;
  setDisplayName: (name: string) => void;
  updateAccount: (patch: { displayName?: string; username?: string; bio?: string; backdrop?: string; showcaseBadge?: string | null }) => void;
  setStatus: (text: string, emoji: string) => void;
  deleteAccountLocal: () => void;
  setAnonymous: (value: boolean) => void;
  notify: (text: string, tone?: 'default' | 'success' | 'soft') => void;
  clearToast: () => void;
  clearResult: () => void;
  receiveFriendTask: (payload: { taskId: string; from: string; note?: string }) => void;
  protectStreak: () => { ok: boolean; message: string };
  markSeen: (key: string) => void;
  markCompletionShared: (id: string) => void;
  toggleFavorite: (taskId: string) => boolean;
  saveJournal: (input: { text: string; promptId: string; mood?: MoodId }) => JournalEntry | null;
  deleteJournal: (id: string) => void;
  markInboxRead: (id?: string) => void;
  clearInbox: () => void;
  setEnergy: (energy: Energy) => void;
  setWeeklyGoal: (goal: number) => void;
  claimWeeklyGoal: () => { ok: boolean; reward: number };
  logBreath: (seconds: number) => void;
  addFocus: (minutes: number, taskText?: string, taskId?: string) => void;
  startPath: (pathId: string) => { ok: boolean; message: string };
  completePathStep: (step: number, note?: string) => { ok: boolean; message: string; reward?: number };
  leavePath: () => void;
  syncBadges: () => string[];
  drawDailyCard: () => { ok: boolean; message: string; cardId?: string };
  toggleSavedCard: (cardId: string) => boolean;
  sealCapsule: (input: { title: string; body: string; days: number }) => { ok: boolean; message: string; capsule?: TimeCapsule };
  openCapsule: (id: string) => { ok: boolean; message: string };
  deleteCapsule: (id: string) => void;
  claimBingo: () => { ok: boolean; message: string; reward: number };
  lightLantern: () => { ok: boolean; message: string; reward: number };
  saveWeeklyReview: (input: { wins: string; friction: string; intention: string; mood?: MoodId | null }) => { ok: boolean; message: string; reward: number };
  setSocialMeta: (meta: Partial<SocialMeta>) => void;
  spinWheel: () => { ok: boolean; reward: number };
  setDayMood: (mood: MoodId | null) => void;
  grantSparks: (amount: number, title: string, body?: string) => void;
  chooseTask: (taskId: string) => { ok: boolean; message: string };
  startStory: (arcId: string) => { ok: boolean; message: string };
  chooseStoryTask: (arcId: string, chapterId: string, taskId: string) => { ok: boolean; message: string };
  startRitual: (ritualId: string, taskIds: string[]) => { ok: boolean; message: string };
  toggleRitualStep: (taskId: string) => void;
  finishRitual: () => { ok: boolean; reward: number; message: string };
  cancelRitual: () => void;
  setCompletionMood: (completionId: string, mood: MoodId | null) => void;
  importState: (data: unknown) => { ok: boolean; message: string };
  exportState: () => string;
  resetAll: () => void;
  setTutorialStep: (step: number) => void;
  /** Mikro mod: bugünün kutusu açılmadıysa hemen bir dakikalık göreve döner. */
  setMicroMode: (value: boolean) => void;
  /** Sezon kutusunu al: tema + kıvılcım + sezonluk görev. */
  claimSeasonalBox: () => { ok: boolean; message: string; sparks?: number; themeId?: string };
  markCommunityStep: (day: string, taskId: string) => void;
  /** Konum özelliğini aç/kapat; kapalıyken hiçbir konum okunmaz. */
  setLocationEnabled: (enabled: boolean) => void;
  /** "Evdeyim/dışarıdayım" sonucunu uygula; açılmamış kutuyu yeniden seçer. */
  setOutsideMode: (outside: boolean | null, method?: 'manual' | 'device') => void;
  /** Health Connect özetini yaz; hareket görevini otomatik doğrular. */
  setHealth: (patch: Partial<HealthState>) => void;
  /** Aynı öneriye ikinci oy verilmesini engeller. */
  markSuggestionVote: (id: number) => void;
}

export function rarityForBox(box: BoxType): Rarity {
  if (box === 'efsane' || box === 'hediye') return 'efsane';
  if (box === 'nadir' || box === 'donus') return 'nadir';
  if (box === 'gizli' || box === 'arkadas') return 'gizli';
  return 'yaygin';
}

function missionProgress(state: AppState): string[] {
  const today = dayKey();
  const day = state.days[today];
  const items = state.completions.filter((c) => c.day === today);
  const progress: string[] = [];
  if (day?.openedAt) progress.push('kutunu-ac');
  if (items.length > 0) progress.push('bir-gorev');
  if (items.some((c) => c.hasPhoto || c.hasAudio || Boolean(c.note?.trim()))) progress.push('iz-birak');
  return progress;
}

function buildDay(
  state: AppState,
  boxType: BoxType,
  exclude: string[],
  attempt = 0,
  opts: { gentle?: boolean; season?: string; micro?: boolean; date?: string; outside?: boolean | null } = {},
): DayState {
  const gentle = Boolean(opts.gentle);
  const season = opts.season;
  // Sezon kutusu her zaman önceliklidir; mikro bayrağı yalnızca açıkça verilirse ya da yeni gün kurulurken uygulanır.
  const micro = !season && ('micro' in opts ? Boolean(opts.micro) : state.microMode);
  const outside = 'outside' in opts ? opts.outside : state.location.enabled ? state.location.outside : null;
  const today = opts.date ?? dayKey();
  const lastSeen = state.seen;
  const recentFailures = state.failures
    .filter((f) => daysBetween(f.day, today) <= 7)
    .map((f) => f.category);
  const { task, reasons } = recommendTask({
    now: new Date(),
    profile: state.profile,
    history: state.completions,
    lastSeen,
    recentFailures,
    exclude,
    boxType,
    streak: state.streak.current,
    energy: gentle ? 'nazik' : state.energy,
    seedKey: `${today}:${boxType}:${attempt}${gentle ? ':gentle' : ''}${micro ? ':mikro' : ''}${outside === true ? ':disari' : outside === false ? ':ev' : ''}${season ? `:${season}` : ''}`,
    season,
    micro,
    outside,
  });
  return {
    date: today,
    taskId: task.id,
    boxType,
    status: 'yeni',
    openedAt: undefined,
    rerolls: 0,
    assignedAt: new Date().toISOString(),
    rerolledIds: exclude,
    reasons: gentle ? ['Dün olmadı; bugün daha yumuşak bir kutu seçtik', ...reasons.slice(0, 2)] : reasons,
    rarity: rarityForBox(boxType),
    gentle,
    season,
    micro: micro || undefined,
  };
}

export const useGame = create<AppState & GameActions>()(
  persist(
    (set, get) => ({
      ...defaultState(),

      ensureToday: () => {
        const state = get();
        const today = dayKey();
        const streak = refillMonthlyFreezes(state.streak, today, state.premium);
        if (state.days[today]) {
          if (streak !== state.streak) set({ streak });
          if (!state.meta || state.meta.date !== today) {
            set({
              meta: {
                date: today,
                ids: DAILY_MISSIONS.map((m) => m.id),
                claimed: [],
                bonusClaimed: false,
              },
            });
          }
          return;
        }
        const last = state.streak.lastCompleted;
        const daysSinceLast = last ? daysBetween(last, today) : 0;
        const boxType = chooseBoxType({ streak: state.streak.current, daysSinceLast, premium: state.premium });
        // Profil tamamlanmadıysa kutuyu henüz oluşturma.
        if (!state.profile.onboardingDone) {
          set({ streak, lastOpen: new Date().toISOString() });
          return;
        }
        const yesterday = addDays(today, -1);
        const yesterdayStatus = state.days[yesterday]?.status;
        // Ceza yok: dün yapılamadıysa bugün daha kolay bir kutu gelir.
        const gentle = yesterdayStatus === 'yapilmadi' || yesterdayStatus === 'ertelendi';
        // Sezon kutusu varsa önce o; yoksa mikro mod günlük kutuya dönüşür.
        const todaySeason = activeSeason();
        const pendingSeason =
          state.pendingSeasonal && todaySeason?.id === state.pendingSeasonal ? state.pendingSeasonal : null;
        const micro = !pendingSeason && state.microMode;
        const finalType: BoxType = pendingSeason ? 'hediye' : micro ? 'gunluk' : gentle ? 'donus' : boxType;
        const day = buildDay({ ...state, streak }, finalType, [], 0, {
          gentle,
          season: pendingSeason ?? undefined,
          micro,
        });
        if (pendingSeason) {
          const season = SEASON_BY_ID[pendingSeason as keyof typeof SEASON_BY_ID];
          day.reasons = [`${season?.name ?? 'Sezon'} kutusu yarından bugüne geldi`, ...(day.reasons ?? []).slice(0, 2)];
        }
        const seen = { ...state.seen, [day.taskId as string]: today };
        const keptDays: Record<string, DayState> = {};
        const cutoff = addDays(today, -180);
        for (const [key, value] of Object.entries(state.days)) {
          if (key >= cutoff) keptDays[key] = value;
        }
        set({
          streak,
          seen,
          days: { ...keptDays, [today]: day },
          meta: { date: today, ids: DAILY_MISSIONS.map((m) => m.id), claimed: [], bonusClaimed: false },
          lastOpen: new Date().toISOString(),
          pendingSeasonal: pendingSeason ? null : state.pendingSeasonal,
        });
      },

      finishOnboarding: (profile) => {
        const state = get();
        const nextProfile: Profile = { ...state.profile, ...profile, onboardingDone: true, joinedAt: state.profile.joinedAt };
        const today = dayKey();
        const nextState = { ...state, profile: nextProfile };
        const day = buildDay(nextState, 'hediye', []);
        day.isWelcome = true;
        set({
          profile: nextProfile,
          social: {
            ...state.social,
            displayName: cleanDisplayName(profile.name ?? '') || state.social.displayName,
          },
          days: { ...state.days, [today]: day },
          seen: { ...state.seen, [day.taskId as string]: today },
          economy: { ...state.economy, sparks: state.economy.sparks + 20 },
          meta: { date: today, ids: DAILY_MISSIONS.map((m) => m.id), claimed: [], bonusClaimed: false },
          toast: { id: randomId('toast'), text: 'İlk kutun hediye. Açmaya hazır!', tone: 'success' },
        });
      },

      openBox: (boxType) => {
        const state = get();
        const today = dayKey();
        const day = state.days[today];
        if (!day) return;
        const nextType = boxType ?? day.boxType;
        // Geri dönüş kutusu ilk açılışta küçük bir "seni özledik" hediyesi verir.
        const welcomeBack = nextType === 'donus' && !day.openedAt;
        set({
          days: {
            ...state.days,
            [today]: {
              ...day,
              boxType: nextType,
              rarity: rarityForBox(nextType),
              status: day.status === 'yeni' ? 'acildi' : day.status,
              openedAt: day.openedAt ?? new Date().toISOString(),
            },
          },
          ...(welcomeBack
            ? {
                economy: { ...state.economy, sparks: state.economy.sparks + 15, lifetimeSparks: state.economy.lifetimeSparks + 15 },
                toast: { id: randomId('toast'), text: 'Seni özledik. Geri dönüş hediyesi: +15 kıvılcım', tone: 'soft' as const },
              }
            : {}),
        });
      },

      openPremiumBox: () => {
        const state = get();
        if (!state.premium) {
          set({ toast: { id: randomId('toast'), text: 'İkinci kutu Premium’a özel.', tone: 'soft' } });
          return false;
        }
        const today = dayKey();
        const day = state.days[today];
        if (!day) return false;
        if (day.rerolledIds.length > 0) return false;
        if (day.story) {
          set({ toast: { id: randomId('toast'), text: 'Hikâye görevini tamamla; sonra ikinci kutuyu açabilirsin.', tone: 'soft' } });
          return false;
        }
        const next = buildDay(state, 'nadir', [day.taskId as string], 1, { season: day.season, micro: false });
        next.isWelcome = day.isWelcome;
        next.gentle = day.gentle;
        set({
          days: { ...state.days, [today]: next },
          seen: { ...state.seen, [next.taskId as string]: today },
          toast: { id: randomId('toast'), text: 'İkinci kutun açıldı. İkisinden birini seç.', tone: 'success' },
        });
        return true;
      },

      rerollTask: () => {
        const state = get();
        const today = dayKey();
        const day = state.days[today];
        if (!day?.taskId) return { ok: false, message: 'Bugün için kutu yok.' };
        const limit = state.premium ? PREMIUM_REROLLS : TOTAL_FREE_REROLLS;
        const free = day.rerolls < limit;
        if (!free && state.economy.sparks < REROLL_COST) {
          return { ok: false, message: `Değiştirme hakkın bitti. ${REROLL_COST} kıvılcım gerekiyor.` };
        }
        const exclude = [...day.rerolledIds, day.taskId];
        if (day.story) {
          const storyArc = STORY_ARC_BY_ID[day.story.arcId as StoryArcId];
          const storyChapter = storyArc?.chapters.find((chapter) => chapter.id === day.story?.chapterId);
          const alternative = storyChapter?.tasks.find((task) => task.id !== day.taskId && !exclude.includes(task.id));
          if (!storyArc || !storyChapter || !alternative) {
            return { ok: false, message: 'Bu bölümde başka bir görev yok. Bugünkü görevi tamamlayabilirsin.' };
          }
          const nextDay: DayState = {
            ...day,
            taskId: alternative.id,
            status: day.openedAt ? 'acildi' : 'yeni',
            rerolls: day.rerolls + 1,
            rerolledIds: exclude,
            assignedAt: new Date().toISOString(),
            healthVerified: undefined,
            story: day.story,
          };
          set({
            days: { ...state.days, [today]: nextDay },
            seen: { ...state.seen, [alternative.id]: today },
            economy: free ? state.economy : { ...state.economy, sparks: state.economy.sparks - REROLL_COST },
            toast: {
              id: randomId('toast'),
              text: free ? 'Bölümün diğer görevi seçildi.' : `${REROLL_COST} kıvılcım harcandı, diğer görev hazır.`,
              tone: 'soft',
            },
          });
          return { ok: true, message: 'Yeni görev hazır.' };
        }
        const next = buildDay(state, day.boxType, exclude, day.rerolls + 1, {
          season: day.season,
          micro: day.micro,
          gentle: day.gentle,
        });
        next.isWelcome = day.isWelcome;
        next.rerolls = day.rerolls + 1;
        next.openedAt = day.openedAt;
        next.status = day.openedAt ? 'acildi' : 'yeni';
        set({
          days: { ...state.days, [today]: next },
          seen: { ...state.seen, [next.taskId as string]: today },
          economy: free ? state.economy : { ...state.economy, sparks: state.economy.sparks - REROLL_COST },
          toast: {
            id: randomId('toast'),
            text: free ? 'Yeni bir görev seçildi.' : `${REROLL_COST} kıvılcım harcandı, yeni görev hazır.`,
            tone: 'soft',
          },
        });
        return { ok: true, message: 'Yeni görev hazır.' };
      },

      completeTask: (input) => {
        const state = get();
        const today = dayKey();
        const day = state.days[today];
        const task = getTask(day?.taskId);
        if (!day || !task) return null;
        if (day.status === 'tamamlandi' || day.status === 'kismen') return null;
        const nowIso = new Date().toISOString();
        const storyUpdate = advanceStory(state.story, day.story, task.id, nowIso);
        const storyReward = storyUpdate.arcCompleted ? 40 : 0;
        const rarity = day.rarity ?? rarityForBox(day.boxType);
        const streakUpdate = applyCompletion(state.streak, today, {
          flexible: state.profile.flexibleStreak,
          premium: state.premium,
        });
        const reward = completionReward({
          task,
          rarity,
          streak: streakUpdate.streak.current,
          hasPhoto: input.hasPhoto,
          hasAudio: input.hasAudio,
          partial: input.partial,
        });
        const completion: Completion = {
          id: randomId('k'),
          taskId: task.id,
          text: task.text,
          category: task.category,
          sub: task.sub,
          rarity,
          at: new Date().toISOString(),
          day: today,
          note: input.note?.slice(0, 280),
          mood: input.mood,
          hasPhoto: input.hasPhoto,
          hasAudio: input.hasAudio,
          partial: input.partial,
          sparks: reward.sparks,
          xp: reward.xp,
          shared: false,
        };
        const oldXp = state.economy.xp;
        const newXp = oldXp + reward.xp;
        const levelInfo = rewardsBetween(oldXp, newXp);
        const levelSparks = levelInfo.rewards.reduce((sum, r) => sum + r.sparks, 0);
        const levelFreezes = levelInfo.rewards.reduce((sum, r) => sum + r.freeze, 0);
        const unlockedThemes = levelInfo.rewards.map((r) => r.theme).filter((t): t is string => Boolean(t));
        const owned = Array.from(new Set([...state.inventory.owned, ...unlockedThemes]));
        const challenge = weeklyChallengeFor(new Date());
        const challenges =
          task.id === challenge.taskId
            ? { ...state.challenges, [challenge.key]: { ...(state.challenges[challenge.key] ?? { shared: false }), done: true, at: new Date().toISOString() } }
            : state.challenges;
        const finalStreak = { ...streakUpdate.streak, freezes: streakUpdate.streak.freezes + levelFreezes };
        const nextState: AppState = {
          ...state,
          completions: [completion, ...state.completions].slice(0, 2000),
          days: {
            ...state.days,
            [today]: { ...day, status: input.partial ? 'kismen' : 'tamamlandi', openedAt: day.openedAt ?? new Date().toISOString() },
          },
          streak: finalStreak,
          economy: {
            ...state.economy,
            sparks: state.economy.sparks + reward.sparks + levelSparks + storyReward,
            lifetimeSparks: state.economy.lifetimeSparks + reward.sparks + storyReward,
            xp: newXp,
          },
          inventory: { ...state.inventory, owned },
          challenges,
          story: storyUpdate.story,
        };
        const stats = badgeStats(nextState);
        const newBadgeIds = evaluateBadges(stats, state.badges);
        const badges = { ...state.badges };
        const now = new Date().toISOString();
        for (const id of newBadgeIds) badges[id] = now;
        const inboxItems: InboxItem[] = newBadgeIds.flatMap((id) => {
          const badge = BADGE_BY_ID[id];
          return badge
            ? [{ id: randomId('in'), at: now, title: `Yeni rozet: ${badge.name}`, body: badge.desc, kind: 'rozet' as const, read: false }]
            : [];
        });
        if (storyUpdate.arc && storyUpdate.chapter) {
          inboxItems.push({
            id: randomId('in'),
            at: now,
            title: storyUpdate.arcCompleted ? `${storyUpdate.arc.title} tamamlandı` : `${storyUpdate.chapter.title} tamamlandı`,
            body: storyUpdate.arcCompleted
              ? `${storyUpdate.arc.closing} +${storyReward} kıvılcım hesabına eklendi.`
              : `${storyUpdate.arc.title} · ${storyUpdate.chapter.number}. bölüm tamamlandı. Sıradaki bölüm 7 gün sonra açılır.`,
            kind: 'sistem' as const,
            read: false,
          });
        }
        if (levelInfo.levels.length > 0) {
          inboxItems.push({
            id: randomId('in'),
            at: now,
            title: `Seviye ${levelInfo.level}`,
            body: levelInfo.rewards.map((reward) => reward.label).join(' · ') || 'Yeni bir seviye açıldı.',
            kind: 'seviye',
            read: false,
          });
        }
        const withBadges = { ...nextState, badges };
        const result: CompletionResult = {
          completion,
          task,
          newBadges: newBadgeIds,
          levelUp: levelInfo.levels.length
            ? { from: levelInfo.levels[0] - 1, to: levelInfo.level, rewards: levelInfo.rewards }
            : null,
          streak: {
            usedFreeze: streakUpdate.usedFreeze,
            reset: streakUpdate.reset,
            skipped: streakUpdate.skipped,
            comeback: streakUpdate.comeback,
          },
          missionProgress: missionProgress(withBadges),
        };
        set({
          completions: withBadges.completions,
          days: withBadges.days,
          streak: withBadges.streak,
          economy: withBadges.economy,
          inventory: withBadges.inventory,
          challenges: withBadges.challenges,
          story: withBadges.story,
          badges,
          inbox: [...inboxItems, ...state.inbox].slice(0, 100),
          lastResult: result,
          toast: storyUpdate.chapter
            ? {
                id: randomId('toast'),
                text: storyUpdate.arcCompleted
                  ? `${storyUpdate.arc?.title ?? 'Hikâye'} tamamlandı! +${storyReward} kıvılcım`
                  : `${storyUpdate.chapter.title} tamamlandı. Sıradaki bölüm 7 gün sonra.`,
                tone: 'success' as const,
              }
            : state.toast,
        });
        return result;
      },

      protectStreak: () => {
        const state = get();
        const today = dayKey();
        if (state.streak.current <= 0) return { ok: false, message: 'Korunacak bir seri yok. Bugün ilk günün olabilir.' };
        if (state.streak.lastCompleted === today) return { ok: false, message: 'Bugün serin zaten güvende.' };
        if (state.streak.freezes <= 0) return { ok: false, message: 'Dondurma hakkın kalmadı. Yeni ay bir tane daha gelecek.' };
        const next = {
          ...state.streak,
          freezes: state.streak.freezes - 1,
          lastCompleted: today,
        };
        set({
          streak: next,
          inbox: [
            {
              id: randomId('in'),
              at: new Date().toISOString(),
              title: 'Serin korundu',
              body: `Bir dondurma hakkı kullandın. ${next.current} günlük serin olduğu gibi duruyor.`,
              kind: 'seri' as const,
              read: false,
            },
            ...state.inbox,
          ].slice(0, 100),
          toast: { id: randomId('toast'), text: 'Serin korundu. Bugün dinlenmek de bir adım.', tone: 'soft' },
        });
        return { ok: true, message: 'Dondurma kullanıldı, serin korundu.' };
      },

      failTask: () => {
        const state = get();
        const today = dayKey();
        const day = state.days[today];
        const task = getTask(day?.taskId);
        if (!day || !task) return;
        if (day.status === 'tamamlandi' || day.status === 'kismen') return;
        set({
          days: { ...state.days, [today]: { ...day, status: 'yapilmadi' } },
          failures: [...state.failures, { at: new Date().toISOString(), category: task.category, day: today }].slice(-40),
          toast: { id: randomId('toast'), text: 'Sorun değil. Yarın yeni bir kutu var.', tone: 'soft' },
        });
      },

      postponeTask: () => {
        const state = get();
        const today = dayKey();
        const day = state.days[today];
        if (!day) return;
        set({
          days: {
            ...state.days,
            [today]: { ...day, status: 'ertelendi', postponedAt: new Date().toISOString() },
          },
          toast: { id: randomId('toast'), text: 'Sonra dedin. Kutu burada kalıyor; istediğinde açabilirsin.', tone: 'soft' },
        });
      },

      resumeTask: () => {
        const state = get();
        const today = dayKey();
        const day = state.days[today];
        if (!day) return;
        set({ days: { ...state.days, [today]: { ...day, status: day.openedAt ? 'acildi' : 'yeni' } } });
      },

      claimMission: (id) => {
        const state = get();
        const today = dayKey();
        if (!state.meta || state.meta.date !== today) return;
        if (state.meta.claimed.includes(id)) return;
        if (!missionProgress(state).includes(id)) return;
        const mission = DAILY_MISSIONS.find((m) => m.id === id);
        if (!mission) return;
        set({
          meta: { ...state.meta, claimed: [...state.meta.claimed, id] },
          economy: { ...state.economy, sparks: state.economy.sparks + mission.reward },
          toast: { id: randomId('toast'), text: `+${mission.reward} kıvılcım`, tone: 'success' },
        });
      },

      claimBonus: () => {
        const state = get();
        const today = dayKey();
        if (!state.meta || state.meta.date !== today || state.meta.bonusClaimed) return;
        if (missionProgress(state).length < 3) return;
        set({
          meta: { ...state.meta, bonusClaimed: true },
          economy: { ...state.economy, sparks: state.economy.sparks + 25 },
          toast: { id: randomId('toast'), text: 'Günlük üçlü tamam! +25 kıvılcım', tone: 'success' },
        });
      },

      claimChallenge: () => {
        const challenge = weeklyChallengeFor(new Date());
        const state = get();
        const entry = state.challenges[challenge.key];
        if (!entry?.done) return { ok: false, reward: 0 };
        if (entry.claimed) return { ok: false, reward: 0 };
        set({
          challenges: { ...state.challenges, [challenge.key]: { ...entry, claimed: true } },
          economy: { ...state.economy, sparks: state.economy.sparks + challenge.reward },
          inbox: [
            {
              id: randomId('in'),
              at: new Date().toISOString(),
              title: 'Haftanın meydan okuması tamam',
              body: `+${challenge.reward} kıvılcım hesabına eklendi.`,
              kind: 'meydan' as const,
              read: false,
            },
            ...state.inbox,
          ].slice(0, 100),
          toast: { id: randomId('toast'), text: `Meydan okuma tamam! +${challenge.reward} kıvılcım`, tone: 'success' },
        });
        return { ok: true, reward: challenge.reward };
      },

      startChallenge: () => {
        const state = get();
        const challenge = weeklyChallengeFor(new Date());
        const today = dayKey();
        const day = state.days[today];
        if (day && (day.status === 'tamamlandi' || day.status === 'kismen')) {
          return { ok: false, message: 'Bugün zaten bir görev tamamladın. Bu hafta içinde istediğin gün katılabilirsin.' };
        }
        const task = getTask(challenge.taskId);
        if (!task) return { ok: false, message: 'Meydan okuma bulunamadı.' };
        set({
          days: {
            ...state.days,
            [today]: {
              date: today,
              taskId: task.id,
              boxType: 'nadir',
              status: 'acildi',
              openedAt: new Date().toISOString(),
              rerolls: day?.rerolls ?? 0,
              assignedAt: new Date().toISOString(),
              rerolledIds: [],
              rarity: 'nadir',
              reasons: ['Haftanın meydan okumasına katıldın'],
            },
          },
          seen: { ...state.seen, [task.id]: today },
        });
        return { ok: true, message: 'Meydan okuma kutun açıldı.' };
      },

      markChallengeShared: () => {
        const challenge = weeklyChallengeFor(new Date());
        const state = get();
        const entry = state.challenges[challenge.key];
        if (!entry) return;
        set({ challenges: { ...state.challenges, [challenge.key]: { ...entry, shared: true } } });
      },

      buy: (kind, id, price) => {
        const state = get();
        if (state.inventory.owned.includes(id)) return { ok: false, message: 'Zaten envanterinde.' };
        if (state.economy.sparks < price) return { ok: false, message: `${price - state.economy.sparks} kıvılcım daha gerekiyor.` };
        set({
          economy: { ...state.economy, sparks: state.economy.sparks - price },
          inventory: {
            ...state.inventory,
            owned: [...state.inventory.owned, id],
            equipped: {
              ...state.inventory.equipped,
              ...(kind === 'theme' ? { theme: id } : kind === 'frame' ? { frame: id } : { avatar: id }),
            },
          },
          toast: { id: randomId('toast'), text: 'Envanterine eklendi!', tone: 'success' },
        });
        return { ok: true, message: 'Satın alındı.' };
      },

      equip: (kind, id) => {
        const state = get();
        if (!state.inventory.owned.includes(id)) return;
        set({
          inventory: {
            ...state.inventory,
            equipped: {
              ...state.inventory.equipped,
              ...(kind === 'theme' ? { theme: id } : kind === 'frame' ? { frame: id } : { avatar: id }),
            },
          },
        });
      },

      setPrefs: (prefs) => set((s) => ({ preferences: { ...s.preferences, ...prefs } })),
      setProfile: (profile) =>
        set((s) => ({
          profile: { ...s.profile, ...profile },
          ...(profile.name !== undefined && cleanDisplayName(profile.name)
            ? { social: { ...s.social, displayName: cleanDisplayName(profile.name) } }
            : {}),
        })),
      setPremium: (value) => set({ premium: value }),
      setDisplayName: (name) => get().updateAccount({ displayName: name }),
      updateAccount: (patch) =>
        set((s) => {
          const social = { ...s.social };
          if (patch.displayName !== undefined) {
            const displayName = cleanDisplayName(patch.displayName);
            if (displayName) social.displayName = displayName;
          }
          if (patch.username !== undefined) {
            const username = normalizeUsername(patch.username);
            if (!username || usernameProblem(username) === null) social.username = username;
          }
          if (patch.bio !== undefined) social.bio = cleanBio(patch.bio);
          if (patch.backdrop !== undefined) social.backdrop = cleanBackdrop(patch.backdrop, DEFAULT_BACKDROP);
          if (patch.showcaseBadge !== undefined) {
            social.showcaseBadge = patch.showcaseBadge && s.badges[patch.showcaseBadge] ? patch.showcaseBadge : null;
          }
          return {
            social,
            profile: social.displayName === s.profile.name ? s.profile : { ...s.profile, name: social.displayName },
          };
        }),
      setStatus: (text, emoji) =>
        set((s) => {
          const statusText = cleanStatusText(text);
          return {
            social: {
              ...s.social,
              statusText,
              statusEmoji: statusText ? cleanStatusEmoji(emoji) : '',
              statusUntil: statusText ? statusEndsAt() : null,
            },
          };
        }),
      setAnonymous: (value) => set((s) => ({ social: { ...s.social, shareAnonymously: value } })),

      notify: (text, tone = 'default') => set({ toast: { id: randomId('toast'), text, tone } }),
      clearToast: () => set({ toast: null }),
      clearResult: () => set({ lastResult: null }),

      receiveFriendTask: (payload) => {
        const state = get();
        const today = dayKey();
        const task = getTask(payload.taskId);
        if (!task) return;
        const day = state.days[today];
        const newDay: DayState = {
          date: today,
          taskId: task.id,
          boxType: 'arkadas',
          status: 'acildi',
          openedAt: new Date().toISOString(),
          rerolls: day?.rerolls ?? 0,
          assignedAt: new Date().toISOString(),
          rerolledIds: [],
          fromName: payload.from,
          friendNote: payload.note,
          rarity: 'gizli',
          reasons: [`${payload.from} senin için seçti`],
        };
        set({
          days: { ...state.days, [today]: newDay },
          seen: { ...state.seen, [task.id]: today },
          toast: { id: randomId('toast'), text: `${payload.from} sana bir kutu gönderdi!`, tone: 'success' },
        });
      },

      markSeen: (key) => set((s) => ({ seen: { ...s.seen, [key]: dayKey() } })),

      markCompletionShared: (id) =>
        set((s) => ({
          completions: s.completions.map((c) => (c.id === id ? { ...c, shared: true } : c)),
        })),

      toggleFavorite: (taskId) => {
        const state = get();
        const has = state.favorites.includes(taskId);
        set({
          favorites: has ? state.favorites.filter((id) => id !== taskId) : [...state.favorites, taskId].slice(-500),
        });
        return !has;
      },

      saveJournal: (input) => {
        const text = input.text.trim();
        if (!text) return null;
        const entry: JournalEntry = {
          id: randomId('j'),
          day: dayKey(),
          at: new Date().toISOString(),
          promptId: input.promptId,
          text: text.slice(0, 1200),
          mood: input.mood,
        };
        set((s) => ({ journal: [entry, ...s.journal].slice(0, 500) }));
        get().syncBadges();
        return entry;
      },

      deleteJournal: (id) => set((s) => ({ journal: s.journal.filter((entry) => entry.id !== id) })),

      markInboxRead: (id) =>
        set((s) => ({
          inbox: s.inbox.map((item) => (id ? (item.id === id ? { ...item, read: true } : item) : { ...item, read: true })),
        })),

      clearInbox: () => set({ inbox: [] }),

      setEnergy: (energy) => {
        const state = get();
        const today = dayKey();
        const day = state.days[today];
        if (day && !day.openedAt && !day.story) {
          const rebuilt = buildDay({ ...state, energy }, day.boxType, [], 0, {
            season: day.season,
            micro: day.micro,
            gentle: day.gentle,
          });
          set({ energy, days: { ...state.days, [today]: { ...rebuilt, boxType: day.boxType } } });
          return;
        }
        set({ energy });
      },

      setWeeklyGoal: (goal) => set({ weeklyGoal: Math.max(3, Math.min(14, Math.round(goal))) }),

      claimWeeklyGoal: () => {
        const state = get();
        const week = weekStartKey(dayKey());
        if (state.weeklyGoalClaims.includes(week)) return { ok: false, reward: 0 };
        const done = state.completions.filter((c) => weekStartKey(c.day) === week).length;
        if (done < state.weeklyGoal) return { ok: false, reward: 0 };
        const reward = 60;
        set({
          economy: { ...state.economy, sparks: state.economy.sparks + reward },
          weeklyGoalClaims: [...state.weeklyGoalClaims, week].slice(-60),
          inbox: [
            {
              id: randomId('in'),
              at: new Date().toISOString(),
              title: 'Haftalık hedef tamam',
              body: `${state.weeklyGoal} görev tamamlandı, +${reward} kıvılcım hesabına eklendi.`,
              kind: 'sistem' as const,
              read: false,
            },
            ...state.inbox,
          ].slice(0, 100),
          toast: { id: randomId('toast'), text: `Haftalık hedef tamam! +${reward} kıvılcım`, tone: 'success' },
        });
        return { ok: true, reward };
      },

      logBreath: (seconds) => {
        const state = get();
        const entry: BreathSession = { id: randomId('breath'), at: new Date().toISOString(), seconds };
        set({ breaths: [entry, ...state.breaths].slice(0, 200) });
      },

      setSocialMeta: (meta) => set((s) => ({ socialMeta: { ...s.socialMeta, ...meta } })),

      spinWheel: () => {
        const state = get();
        const today = dayKey();
        if (state.spins[today]) return { ok: false, reward: 0 };
        const table: [number, number][] = [
          [5, 26],
          [8, 22],
          [10, 18],
          [12, 13],
          [15, 9],
          [20, 6],
          [25, 4],
          [30, 2],
        ];
        const roll = Math.random() * 100;
        let acc = 0;
        let reward = 5;
        for (const [value, weight] of table) {
          acc += weight;
          if (roll <= acc) {
            reward = value;
            break;
          }
        }
        set({
          economy: { ...state.economy, sparks: state.economy.sparks + reward },
          spins: { ...state.spins, [today]: reward },
          toast: { id: randomId('toast'), text: `Şans çarkı: +${reward} kıvılcım`, tone: 'success' },
        });
        return { ok: true, reward };
      },

      grantSparks: (amount, title, body) => {
        const state = get();
        if (amount <= 0) return;
        set({
          economy: { ...state.economy, sparks: state.economy.sparks + amount },
          toast: { id: randomId('toast'), text: `${title} +${amount} kıvılcım`, tone: 'success' },
          inbox: [
            { id: randomId('in'), at: new Date().toISOString(), title, body: body ?? `+${amount} kıvılcım hesabına eklendi.`, kind: 'sistem' as const, read: false },
            ...state.inbox,
          ].slice(0, 100),
        });
      },

      setDayMood: (mood) => {
        const state = get();
        const today = dayKey();
        const next = { ...state.moodsByDay };
        if (mood) next[today] = mood;
        else delete next[today];
        set({ moodsByDay: next });
      },

      /** Keşfet ekranından görev seçimi: bugünün kutusunu kullanıcı belirler. */
      chooseTask: (taskId) => {
        const state = get();
        const task = getTask(taskId);
        if (!task) return { ok: false, message: 'Görev bulunamadı.' };
        if (isStoryTask(task)) return { ok: false, message: 'Hikâye görevini Sezon Hikâyesi ekranından seç.' };
        if (!state.profile.onboardingDone) return { ok: false, message: 'Önce ilk kutunu aç.' };
        const today = dayKey();
        const day = state.days[today];
        if (day && (day.status === 'tamamlandi' || day.status === 'kismen')) {
          return { ok: false, message: 'Bugünün görevini tamamladın. Yarın yeni bir kutu var.' };
        }
        if (day?.taskId === task.id && day.status !== 'yeni') {
          return { ok: false, message: 'Bu görev zaten bugünün kutusunda.' };
        }
        const nextDay: DayState = {
          date: today,
          taskId: task.id,
          boxType: 'gunluk',
          status: 'acildi',
          openedAt: day?.openedAt ?? new Date().toISOString(),
          rerolls: day?.rerolls ?? 0,
          assignedAt: new Date().toISOString(),
          rerolledIds: day?.rerolledIds ?? [],
          reasons: ['sen seçtin'],
          rarity: 'yaygin',
        };
        set({
          days: { ...state.days, [today]: nextDay },
          seen: { ...state.seen, [task.id]: today },
          toast: { id: randomId('toast'), text: 'Görev bugünün kutusuna alındı.', tone: 'success' },
        });
        return { ok: true, message: 'Görev bugünün kutusuna alındı.' };
      },

      startStory: (arcId) => {
        const state = get();
        const arc = STORY_ARC_BY_ID[arcId as StoryArcId];
        if (!arc) return { ok: false, message: 'Hikâye bulunamadı.' };
        if (!state.profile.onboardingDone) return { ok: false, message: 'Önce ilk kutunu aç.' };
        const story = normalizeStoryState(state.story);
        if (story.active && !story.active.completedAt) {
          if (story.active.arcId === arc.id) return { ok: true, message: 'Hikâye zaten başladı.' };
          return { ok: false, message: 'Önce süren hikâyeyi tamamla; sonra yeni bir hikâye başlayabilirsin.' };
        }
        if (isStoryCompletedThisYear(story, arc.id)) {
          return { ok: false, message: 'Bu hikâyeyi bu yıl tamamladın. Yeni yılda tekrar açılacak.' };
        }
        if (!isStoryArcOpen(arc)) {
          return { ok: false, message: `Bu hikâyenin penceresi şu an açık değil. ${arc.windowLabel}` };
        }
        const active = startStoryRun(arc);
        set({
          story: { ...story, active },
          toast: { id: randomId('toast'), text: `${arc.title} başladı. İlk bölüm seni bekliyor.`, tone: 'soft' },
        });
        return { ok: true, message: `${arc.title} başladı.` };
      },

      chooseStoryTask: (arcId, chapterId, taskId) => {
        const state = get();
        const arc = STORY_ARC_BY_ID[arcId as StoryArcId];
        const chapter = arc?.chapters.find((item) => item.id === chapterId);
        const task = chapter?.tasks.find((item) => item.id === taskId);
        if (!arc || !chapter || !task) return { ok: false, message: 'Hikâye görevi bulunamadı.' };
        if (!state.profile.onboardingDone) return { ok: false, message: 'Önce ilk kutunu aç.' };
        const story = normalizeStoryState(state.story);
        let active = story.active;
        if (!active || active.arcId !== arc.id) {
          if (active && !active.completedAt) {
            return { ok: false, message: 'Önce süren hikâyeyi tamamla.' };
          }
          if (isStoryCompletedThisYear(story, arc.id)) {
            return { ok: false, message: 'Bu hikâyeyi bu yıl tamamladın.' };
          }
          if (!isStoryArcOpen(arc)) {
            return { ok: false, message: `Bu hikâyenin penceresi şu an açık değil. ${arc.windowLabel}` };
          }
          active = startStoryRun(arc);
        }
        if (active.completedAt) return { ok: false, message: 'Bu hikâye tamamlandı.' };
        if (active.completedChapters.includes(chapter.id)) {
          return { ok: false, message: 'Bu bölümü zaten tamamladın.' };
        }
        const firstOpen = arc.chapters.find((item) => !active?.completedChapters.includes(item.id));
        if (firstOpen?.id !== chapter.id) {
          return { ok: false, message: 'Bölümler sırayla açılır. Önce süren bölümü tamamla.' };
        }
        if (!isChapterUnlocked(active, chapter.number)) {
          return { ok: false, message: `Bu bölüm henüz açılmadı. ${chapter.number}. bölüm 7 gün sonra açılır.` };
        }
        const today = dayKey();
        const day = state.days[today];
        if (day && (day.status === 'tamamlandi' || day.status === 'kismen')) {
          return { ok: false, message: 'Bugünün görevini tamamladın. Yarın bu bölüme devam edebilirsin.' };
        }
        const nextDay: DayState = {
          date: today,
          taskId: task.id,
          boxType: 'gunluk',
          status: 'acildi',
          openedAt: day?.openedAt ?? new Date().toISOString(),
          rerolls: day?.rerolls ?? 0,
          assignedAt: new Date().toISOString(),
          rerolledIds: day?.rerolledIds ?? [],
          reasons: [`${arc.title} · ${chapter.title}`, chapter.prompt],
          rarity: 'yaygin',
          story: { arcId: arc.id, chapterId: chapter.id },
        };
        set({
          story: { ...story, active },
          days: { ...state.days, [today]: nextDay },
          seen: { ...state.seen, [task.id]: today },
          toast: { id: randomId('toast'), text: `${chapter.title} bugünün kutusunda.`, tone: 'success' },
        });
        return { ok: true, message: 'Hikâye görevi bugünün kutusuna alındı.' };
      },

      startRitual: (ritualId, taskIds) => {
        const state = get();
        const today = dayKey();
        if (state.ritual && state.ritual.day === today) {
          return { ok: false, message: 'Bugünkü ritüelin sürüyor. Önce onu bitir.' };
        }
        const steps = taskIds.map((id) => getTask(id)).filter((task): task is NonNullable<typeof task> => Boolean(task)).slice(0, 4);
        if (steps.length < 2) return { ok: false, message: 'Ritüel için en az iki adım gerekli.' };
        const run: RitualRun = {
          id: ritualId,
          day: today,
          startedAt: new Date().toISOString(),
          steps: steps.map((task) => ({ taskId: task.id, done: false })),
        };
        set({
          ritual: run,
          toast: {
            id: randomId('toast'),
            text: `${RITUAL_BY_ID[ritualId]?.name ?? 'Ritüel'} başladı. Acele yok.`,
            tone: 'soft',
          },
        });
        return { ok: true, message: 'Ritüel başladı.' };
      },

      toggleRitualStep: (taskId) => {
        const state = get();
        const today = dayKey();
        const run = state.ritual;
        if (!run || run.day !== today) return;
        const exists = run.steps.some((step) => step.taskId === taskId);
        if (!exists) return;
        set({
          ritual: {
            ...run,
            steps: run.steps.map((step) => (step.taskId === taskId ? { ...step, done: !step.done } : step)),
          },
        });
      },

      finishRitual: () => {
        const state = get();
        const today = dayKey();
        const run = state.ritual;
        if (!run || run.day !== today) return { ok: false, reward: 0, message: 'Süren bir ritüel yok.' };
        if (run.steps.some((step) => !step.done)) {
          return { ok: false, reward: 0, message: 'Önce üç adımı da işaretle.' };
        }
        const claimKey = `${run.day}:${run.id}`;
        if (state.ritualClaims.includes(claimKey)) {
          return { ok: false, reward: 0, message: 'Bugünkü ritüel ödülünü zaten aldın.' };
        }
        const ritual = RITUAL_BY_ID[run.id];
        const reward = ritual?.reward ?? 18;
        set({
          economy: { ...state.economy, sparks: state.economy.sparks + reward },
          ritualClaims: [...state.ritualClaims, claimKey].slice(-400),
          ritual: null,
          toast: { id: randomId('toast'), text: `Ritüel tamam! +${reward} kıvılcım`, tone: 'success' },
          inbox: [
            {
              id: randomId('in'),
              at: new Date().toISOString(),
              title: `${ritual?.name ?? 'Ritüel'} tamamlandı`,
              body: `${run.steps.length} adımı bitirdin, +${reward} kıvılcım hesabına eklendi.`,
              kind: 'sistem' as const,
              read: false,
            },
            ...state.inbox,
          ].slice(0, 100),
        });
        return { ok: true, reward, message: `Ritüel tamam! +${reward} kıvılcım` };
      },

      cancelRitual: () => {
        const today = dayKey();
        const run = get().ritual;
        if (!run || run.day !== today) return;
        set({ ritual: null, toast: { id: randomId('toast'), text: 'Ritüel bırakıldı. Yarın tekrar denersin.', tone: 'soft' } });
      },

      addFocus: (minutes, taskText = '', taskId) => {
        const state = get();
        const safeMinutes = Math.max(0, Math.round(minutes));
        if (!safeMinutes) return;
        const now = new Date();
        const entry: FocusSession = {
          id: randomId('odak'),
          at: now.toISOString(),
          day: dayKey(now),
          minutes: safeMinutes,
          taskText: taskText.trim().slice(0, 140) || 'Küçük bir odak',
          taskId,
        };
        set({
          focus: {
            minutes: state.focus.minutes + safeMinutes,
            sessions: state.focus.sessions + 1,
          },
          focusLog: [...(state.focusLog ?? []), entry].slice(-500),
        });
        get().syncBadges();
      },

      startPath: (pathId) => {
        const state = get();
        const path = PATH_BY_ID[pathId];
        if (!path) return { ok: false, message: 'Yol bulunamadı.' };
        if (state.paths?.active) return { ok: false, message: 'Önce devam eden yolu tamamla ya da bırak.' };
        set({
          paths: {
            active: { pathId, startedAt: new Date().toISOString(), completed: [] },
            history: state.paths?.history ?? [],
          },
          toast: { id: randomId('toast'), text: `${path.name} başladı. İlk adım seni bekliyor.`, tone: 'success' },
        });
        return { ok: true, message: 'Yol başladı.' };
      },

      completePathStep: (step, note) => {
        const state = get();
        const active = state.paths?.active;
        if (!active) return { ok: false, message: 'Önce bir yol başlat.' };
        const path = PATH_BY_ID[active.pathId];
        if (!path) return { ok: false, message: 'Yol bulunamadı.' };
        if (step !== active.completed.length) return { ok: false, message: 'Sıradaki adımdan devam et.' };
        const text = note?.trim().slice(0, 500);
        const now = new Date().toISOString();
        const completed = [...active.completed, { step, day: dayKey(), at: now, note: text || undefined }];
        const finished = completed.length >= path.days.length;
        const finishedAt = finished ? now : undefined;
        const nextRun = { ...active, completed, finishedAt };
        const reward = finished ? 100 : 15;
        const nextEconomy = {
          ...state.economy,
          sparks: state.economy.sparks + reward,
          lifetimeSparks: state.economy.lifetimeSparks + reward,
          xp: state.economy.xp + (finished ? 120 : 20),
        };
        const toast = finished
          ? `${path.name} tamamlandı. +${reward} kıvılcım.`
          : `Adım kaydedildi. +${reward} kıvılcım.`;
        set({
          paths: {
            active: finished ? null : nextRun,
            history: finished ? [...(state.paths?.history ?? []), nextRun].slice(-25) : (state.paths?.history ?? []),
          },
          economy: nextEconomy,
          inbox: finished
            ? [
                {
                  id: randomId('in'),
                  at: now,
                  title: `${path.name} tamamlandı`,
                  body: `${path.days.length} günlük yol bitti. +${reward} kıvılcım ve yeni bir rozet seni bekliyor.`,
                  kind: 'sistem' as const,
                  read: false,
                },
                ...state.inbox,
              ].slice(0, 40)
            : state.inbox,
          toast: { id: randomId('toast'), text: toast, tone: 'success' },
        });
        get().syncBadges();
        return { ok: true, message: toast, reward };
      },

      leavePath: () => {
        const state = get();
        if (!state.paths?.active) return;
        set({
          paths: { ...state.paths, active: null },
          toast: { id: randomId('toast'), text: 'Yol bırakıldı. İstediğin zaman yeniden başlayabilirsin.', tone: 'soft' },
        });
      },

      saveWeeklyReview: (input) => {
        const state = get();
        const text = {
          wins: input.wins.trim().slice(0, 900),
          friction: input.friction.trim().slice(0, 900),
          intention: input.intention.trim().slice(0, 300),
        };
        if (!text.wins && !text.friction && !text.intention) {
          return { ok: false, message: 'En az bir cümle yaz.', reward: 0 };
        }
        const weekKey = weekStartKey(dayKey());
        const existing = (state.reviews ?? []).find((review) => review.weekKey === weekKey);
        const review: WeeklyReview = {
          id: existing?.id ?? randomId('hafta'),
          weekKey,
          at: new Date().toISOString(),
          ...text,
          mood: input.mood ?? undefined,
        };
        const reward = existing ? 0 : 25;
        set({
          reviews: [review, ...(state.reviews ?? []).filter((item) => item.weekKey !== weekKey)].slice(0, 60),
          economy: reward
            ? {
                ...state.economy,
                sparks: state.economy.sparks + reward,
                lifetimeSparks: state.economy.lifetimeSparks + reward,
                xp: state.economy.xp + 30,
              }
            : state.economy,
          toast: {
            id: randomId('toast'),
            text: existing ? 'Haftalık değerlendirme güncellendi.' : `Hafta kapandı. +${reward} kıvılcım.`,
            tone: 'success',
          },
        });
        get().syncBadges();
        return { ok: true, message: existing ? 'Güncellendi.' : 'Hafta kaydedildi.', reward };
      },

      drawDailyCard: () => {
        const state = get();
        const today = dayKey();
        const existing = state.dailyCards?.[today];
        if (existing && CARD_BY_ID[existing]) {
          return { ok: true, message: 'Bugünün kartı zaten açık.', cardId: existing };
        }
        const card = cardForDay(today);
        set({
          dailyCards: { ...(state.dailyCards ?? {}), [today]: card.id },
          toast: { id: randomId('toast'), text: `Günün kartı: ${card.title}`, tone: 'success' },
        });
        get().syncBadges();
        return { ok: true, message: card.line, cardId: card.id };
      },

      toggleSavedCard: (cardId) => {
        const state = get();
        if (!CARD_BY_ID[cardId]) return false;
        const has = state.savedCards.includes(cardId);
        set({
          savedCards: has ? state.savedCards.filter((id) => id !== cardId) : [...state.savedCards, cardId].slice(-52),
          toast: {
            id: randomId('toast'),
            text: has ? 'Kart koleksiyondan çıkarıldı.' : 'Kart koleksiyona eklendi.',
            tone: 'soft',
          },
        });
        return !has;
      },

      sealCapsule: (input) => {
        const body = input.body.trim().slice(0, 2400);
        if (body.length < 10) return { ok: false, message: 'Birkaç cümle yaz; kapsül boş kalmasın.' };
        if (!(CAPSULE_DAY_OPTIONS as readonly number[]).includes(input.days)) {
          return { ok: false, message: 'Geçerli bir açılma süresi seç.' };
        }
        const capsule: TimeCapsule = {
          id: randomId('kapsul'),
          title: input.title.trim().slice(0, 80) || 'Kendime mektup',
          body,
          createdAt: new Date().toISOString(),
          openAt: addDays(dayKey(), input.days),
        };
        set({
          capsules: [capsule, ...(get().capsules ?? [])].slice(0, 100),
          toast: { id: randomId('toast'), text: `Kapsül kapandı. ${capsule.openAt} tarihinde açılacak.`, tone: 'success' },
        });
        get().syncBadges();
        return { ok: true, message: 'Kapsül kapandı. Zamanı gelince hatırlatılacak.', capsule };
      },

      openCapsule: (id) => {
        const state = get();
        const capsule = (state.capsules ?? []).find((item) => item.id === id);
        if (!capsule) return { ok: false, message: 'Kapsül bulunamadı.' };
        if (capsule.openedAt) return { ok: true, message: 'Bu kapsül zaten açıldı.' };
        if (dayKey() < capsule.openAt) {
          return { ok: false, message: 'Kapsülün zamanı henüz gelmedi. Acele etme.' };
        }
        set({
          capsules: state.capsules.map((item) =>
            item.id === id ? { ...item, openedAt: new Date().toISOString() } : item,
          ),
          toast: { id: randomId('toast'), text: 'Kapsül açıldı. Geçmişten gelen mektup seninle.', tone: 'success' },
        });
        get().syncBadges();
        return { ok: true, message: 'Kapsül açıldı.' };
      },

      deleteCapsule: (id) => {
        set({ capsules: (get().capsules ?? []).filter((capsule) => capsule.id !== id) });
      },

      claimBingo: () => {
        const state = get();
        const board = bingoBoard(state);
        const claims = state.bingoClaims?.[board.weekKey] ?? [];
        const lines = bingoClaimable(board, claims);
        const fullNew = board.full && !claims.includes('tam');
        if (lines.length === 0 && !fullNew) {
          return { ok: false, message: 'Şu an alınacak tamamlanmış çizgi yok. Bir görev daha?', reward: 0 };
        }
        const reward = bingoReward(lines.length, fullNew);
        const nextClaims = [...new Set([...claims, ...lines.map((line) => line.id), ...(fullNew ? ['tam'] : [])])];
        const nextBingo = Object.fromEntries(
          [...Object.entries(state.bingoClaims ?? {}), [board.weekKey, nextClaims]].slice(-16),
        );
        set({
          bingoClaims: nextBingo,
          economy: {
            ...state.economy,
            sparks: state.economy.sparks + reward,
            lifetimeSparks: state.economy.lifetimeSparks + reward,
            xp: state.economy.xp + lines.length * 12 + (fullNew ? 40 : 0),
          },
          inbox: fullNew
            ? [
                {
                  id: randomId('in'),
                  at: new Date().toISOString(),
                  title: 'Bingo tamamlandı',
                  body: `Haftanın dokuz kutusu da doldu. +${reward} kıvılcım hesabına eklendi.`,
                  kind: 'sistem' as const,
                  read: false,
                },
                ...state.inbox,
              ].slice(0, 40)
            : state.inbox,
          toast: {
            id: randomId('toast'),
            text: fullNew ? `Bingo tamamlandı. +${reward} kıvılcım.` : `${lines.length} çizgi alındı. +${reward} kıvılcım.`,
            tone: 'success',
          },
        });
        get().syncBadges();
        return { ok: true, message: fullNew ? 'Bingo tamamlandı.' : `${lines.length} çizgi alındı.`, reward };
      },

      lightLantern: () => {
        const state = get();
        const today = dayKey();
        const nights = state.lanternNights ?? [];
        if (nights.includes(today)) {
          return { ok: false, message: 'Fener bu gece zaten yandı. Yarın yine bakarız.', reward: 0 };
        }
        const memory = lanternMemory(state);
        if (!memory) {
          return { ok: false, message: 'Fener için henüz eski bir anı yok. Bugün küçük bir şey yaz; bir hafta sonra burada parlar.', reward: 0 };
        }
        set({
          lanternNights: [...nights, today].slice(-400),
          economy: {
            ...state.economy,
            sparks: state.economy.sparks + LANTERN_REWARD,
            lifetimeSparks: state.economy.lifetimeSparks + LANTERN_REWARD,
            xp: state.economy.xp + 4,
          },
          toast: {
            id: randomId('toast'),
            text: `Fener yandı. +${LANTERN_REWARD} kıvılcım.`,
            tone: 'success',
          },
        });
        get().syncBadges();
        return { ok: true, message: 'Fener yandı. Eski bir anı geri geldi.', reward: LANTERN_REWARD };
      },

      syncBadges: () => {
        const state = get();
        const stats = badgeStats(state);
        const ids = evaluateBadges(stats, state.badges);
        if (!ids.length) return ids;
        const now = new Date().toISOString();
        const badges = { ...state.badges };
        for (const id of ids) badges[id] = now;
        const items: InboxItem[] = ids.flatMap((id) => {
          const badge = BADGE_BY_ID[id];
          return badge
            ? [{ id: randomId('in'), at: now, title: `Yeni rozet: ${badge.name}`, body: badge.desc, kind: 'rozet' as const, read: false }]
            : [];
        });
        set({ badges, inbox: [...items, ...state.inbox].slice(0, 40) });
        return ids;
      },

      setCompletionMood: (completionId, mood) =>
        set((s) => ({
          completions: s.completions.map((c) =>
            c.id === completionId ? { ...c, mood: mood ?? undefined } : c,
          ),
        })),

      setTutorialStep: (step) => set({ tutorialStep: step }),

      setMicroMode: (value) => {
        const state = get();
        const today = dayKey();
        const day = state.days[today];
        if (!value) {
          if (day?.micro && !day.openedAt && !day.season && !day.story) {
            const rebuilt = buildDay(state, 'gunluk', [], 0, { micro: false, gentle: day.gentle });
            set({
              microMode: false,
              days: { ...state.days, [today]: rebuilt },
              seen: { ...state.seen, [rebuilt.taskId as string]: today },
              toast: { id: randomId('toast'), text: 'Mikro mod kapandı; bugünün kutusu normale döndü.', tone: 'soft' },
            });
            return;
          }
          set({ microMode: false, toast: { id: randomId('toast'), text: 'Mikro mod kapandı. Yarın normal kutuya dönersin.', tone: 'soft' } });
          return;
        }
        if (!day) {
          set({ microMode: true, toast: { id: randomId('toast'), text: 'Mikro mod açık. Kutun bir dakikalık olacak.', tone: 'soft' } });
          return;
        }
        if (day.season) {
          set({ microMode: true, toast: { id: randomId('toast'), text: 'Mikro mod açık. Sezon kutusundan sonra uygulanacak.', tone: 'soft' } });
          return;
        }
        if (day.openedAt) {
          set({ microMode: true, toast: { id: randomId('toast'), text: 'Mikro mod açık. Yarınki kutu bir dakikalık olacak.', tone: 'soft' } });
          return;
        }
        const rebuilt = buildDay(state, 'gunluk', [], 0, { micro: true, gentle: day.gentle });
        set({
          microMode: true,
          days: { ...state.days, [today]: rebuilt },
          seen: { ...state.seen, [rebuilt.taskId as string]: today },
          toast: { id: randomId('toast'), text: 'Mikro mod açık: bugün sadece bir dakikan varsa.', tone: 'soft' },
        });
      },

      claimSeasonalBox: () => {
        const state = get();
        const season = activeSeason();
        if (!season) {
          return { ok: false, message: 'Şu an aktif bir sezon yok. Yakında yeni bir kutu gelir.' };
        }
        const key = seasonClaimKey(season);
        if (state.seasonClaims.includes(key)) {
          return { ok: false, message: 'Bu sezonun kutusunu zaten aldın. Müzede duruyor.' };
        }
        if (!state.profile.onboardingDone) {
          return { ok: false, message: 'Önce ilk kutunu aç, sonra sezon kutusu gelir.' };
        }
        const today = dayKey();
        const day = state.days[today];
        const canReplace = Boolean(day && !day.openedAt && day.status === 'yeni');
        let days = state.days;
        if (canReplace && day) {
          const next = buildDay(state, 'hediye', [], 0, { season: season.id, micro: false });
          next.reasons = [`${season.name} için özel bir kutu`, season.blurb];
          days = { ...state.days, [today]: next };
        }
        const owned = Array.from(new Set([...state.inventory.owned, season.themeId]));
        const nextTaskId = days[today]?.taskId;
        const nextState = {
          seasonClaims: [...state.seasonClaims, key].slice(-24),
          pendingSeasonal: canReplace ? null : season.id,
          days,
          seen: canReplace && nextTaskId ? { ...state.seen, [nextTaskId]: today } : state.seen,
          economy: {
            ...state.economy,
            sparks: state.economy.sparks + 25,
            lifetimeSparks: state.economy.lifetimeSparks + 25,
          },
          inventory: {
            ...state.inventory,
            owned,
            equipped: { ...state.inventory.equipped, theme: season.themeId },
          },
          inbox: [
            {
              id: randomId('in'),
              at: new Date().toISOString(),
              title: `${season.name} kutusu geldi`,
              body: canReplace
                ? 'Bugünün kutusu sezonluk oldu. Tema envanterine eklendi, +25 kıvılcım.'
                : 'Bugünkü kutun açıldı; sezon kutusu yarın seni bekleyecek. Tema ve +25 kıvılcım şimdiden sende.',
              kind: 'sistem' as const,
              read: false,
            },
            ...state.inbox,
          ].slice(0, 100),
          toast: {
            id: randomId('toast'),
            text: canReplace
              ? `${season.name} kutusu açıldı · tema sende, +25 kıvılcım`
              : `${season.name} kutusu yarına hazır · tema sende, +25 kıvılcım`,
            tone: 'success' as const,
          },
        };
        set(nextState);
        return {
          ok: true,
          message: canReplace ? 'Sezon kutusu bugünün kutusu oldu.' : 'Sezon kutusu yarına hazırlandı.',
          sparks: 25,
          themeId: season.themeId,
        };
      },

      markCommunityStep: (day, taskId) => {
        const state = get();
        if (state.communitySteps[day] === taskId) return;
        const entries = Object.entries({ ...state.communitySteps, [day]: taskId })
          .sort(([a], [b]) => (a < b ? -1 : 1))
          .slice(-365);
        set({ communitySteps: Object.fromEntries(entries) });
      },

      setLocationEnabled: (enabled) => {
        set((state) => ({
          location: { ...state.location, enabled, outside: enabled ? state.location.outside : null, method: enabled ? state.location.method : null },
          toast: {
            id: randomId('toast'),
            text: enabled
              ? 'Konum tercihi açık. Koordinatların cihazında kalır; Kutucuk görmez.'
              : 'Konum tercihi kapandı. Konumun artık okunmaz.',
            tone: 'soft',
          },
        }));
      },

      setOutsideMode: (outside, method = 'manual') => {
        const state = get();
        const today = dayKey();
        const day = state.days[today];
        const checkedAt = new Date().toISOString();
        const location: LocationState = { enabled: true, outside, checkedAt, method };
        let days = state.days;
        let seen = state.seen;
        if (outside !== null && day && !day.openedAt && !day.season && !day.story) {
          const rebuilt = {
            ...buildDay({ ...state, location }, day.boxType, day.rerolledIds ?? [], 0, {
              micro: day.micro,
              gentle: day.gentle,
              outside,
            }),
            rerolls: day.rerolls ?? 0,
          };
          days = { ...state.days, [today]: rebuilt };
          seen = { ...state.seen, [rebuilt.taskId as string]: today };
        }
        const label = outside === true ? 'Dışarı modu açık' : outside === false ? 'Ev modu açık' : 'Konum belirsiz';
        set({
          location,
          days,
          seen,
          toast: {
            id: randomId('toast'),
            text: day?.openedAt
              ? `${label}. Bugünün kutusu açıldı; yarın bu tercih uygulanır.`
              : `${label}. Öneriler buna göre seçildi.`,
            tone: 'soft',
          },
        });
      },

      setHealth: (patch) => {
        const state = get();
        const health: HealthState = { ...state.health, ...patch };
        const today = dayKey();
        const day = state.days[today];
        const task = day?.taskId ? TASK_BY_ID[day.taskId] : null;
        const nowVerified = health.connected && healthVerifiesTask(task, health.steps);
        let days = state.days;
        let lastVerifiedDay = health.lastVerifiedDay;
        if (nowVerified && day && !day.healthVerified) {
          days = { ...state.days, [today]: { ...day, healthVerified: true } };
          lastVerifiedDay = today;
          health.lastVerifiedDay = today;
        }
        set({
          health,
          days,
          toast: nowVerified && !day?.healthVerified
            ? { id: randomId('toast'), text: `Health Connect doğruladı: bugün ${health.steps} adım.`, tone: 'success' }
            : state.toast,
        });
      },

      markSuggestionVote: (id) => {
        set((state) => ({
          suggestionVotes: state.suggestionVotes.includes(id) ? state.suggestionVotes : [...state.suggestionVotes, id].slice(-200),
        }));
      },

      exportState: () => JSON.stringify(get(), null, 2),

      importState: (data) => {
        try {
          const parsed = typeof data === 'string' ? JSON.parse(data) : data;
          if (!parsed || typeof parsed !== 'object') return { ok: false, message: 'Dosya okunamadı.' };
          const incoming = (parsed.state ?? parsed) as Partial<AppState>;
          if (!incoming.profile || !incoming.economy) return { ok: false, message: 'Bu bir Kutucuk yedeği değil.' };
          const current = get();
          const nextProfile = { ...current.profile, ...incoming.profile };
          const nextSocial = normalizeSocial(incoming.social, current.social);
          const nextName = cleanDisplayName(nextProfile.name ?? '');
          if (nextName) nextSocial.displayName = nextName;
          set({
            ...current,
            ...incoming,
            profile: nextProfile,
            focusLog: Array.isArray(incoming.focusLog) ? incoming.focusLog.slice(-500) : current.focusLog,
            paths:
              incoming.paths && Array.isArray(incoming.paths.history)
                ? incoming.paths
                : current.paths,
            reviews: Array.isArray(incoming.reviews) ? incoming.reviews.slice(0, 60) : current.reviews,
            dailyCards:
              incoming.dailyCards && typeof incoming.dailyCards === 'object'
                ? Object.fromEntries(
                    Object.entries(incoming.dailyCards).filter(([day, cardId]) => /^\d{4}-\d{2}-\d{2}$/.test(day) && typeof cardId === 'string'),
                  )
                : current.dailyCards,
            savedCards: Array.isArray(incoming.savedCards)
              ? incoming.savedCards.filter((id): id is string => typeof id === 'string' && Boolean(CARD_BY_ID[id])).slice(-52)
              : current.savedCards,
            capsules: Array.isArray(incoming.capsules)
              ? incoming.capsules
                  .filter((capsule): capsule is TimeCapsule => Boolean(capsule && typeof capsule.id === 'string' && typeof capsule.body === 'string' && typeof capsule.openAt === 'string'))
                  .slice(0, 100)
              : current.capsules,
            bingoClaims:
              incoming.bingoClaims && typeof incoming.bingoClaims === 'object'
                ? Object.fromEntries(
                    Object.entries(incoming.bingoClaims)
                      .filter(([week, claims]) => /^\d{4}-\d{2}-\d{2}$/.test(week) && Array.isArray(claims))
                      .slice(-16)
                      .map(([week, claims]) => [week, (claims as unknown[]).filter((id): id is string => typeof id === 'string')]),
                  )
                : current.bingoClaims,
            lanternNights: Array.isArray(incoming.lanternNights)
              ? [...new Set(incoming.lanternNights.filter((day): day is string => typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day)))].slice(-400)
              : current.lanternNights,
            social: nextSocial,
            story: normalizeStoryState(incoming.story ?? current.story),
            toast: { id: randomId('toast'), text: 'Yedek geri yüklendi.', tone: 'success' },
          });
          return { ok: true, message: 'Yedek geri yüklendi.' };
        } catch {
          return { ok: false, message: 'Yedek dosyası bozuk.' };
        }
      },

      resetAll: () => {
        const fresh = defaultState();
        const account = get().social;
        // Yerel ilerlemeyi sıfırla ama cihazın sosyal kimliğini ve hesap anahtarını koru;
        // aksi hâlde sunucudaki kayıtla anahtar uyuşmaz ve profil sessizce kilitlenir.
        set({
          ...fresh,
          social: {
            ...fresh.social,
            deviceId: account.deviceId,
            accountToken: account.accountToken,
            displayName: account.displayName,
            username: account.username,
            bio: account.bio,
            backdrop: account.backdrop,
            showcaseBadge: null,
            statusText: account.statusText,
            statusEmoji: account.statusEmoji,
            statusUntil: account.statusUntil,
          },
        });
      },

      deleteAccountLocal: () => {
        const fresh = defaultState();
        set({ ...fresh });
      },
    }),
    {
      name: STORAGE_KEY,
      storage: createJSONStorage(() => localStorage),
      version: 1,
      partialize: (state) => {
        const { toast, lastResult, ...rest } = state;
        return rest;
      },
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<AppState>;
        const profile = { ...current.profile, ...p.profile };
        const social = normalizeSocial(p.social, current.social);
        const profileName = cleanDisplayName(profile.name ?? '');
        if (profileName) social.displayName = profileName;
        return {
          ...current,
          ...p,
          preferences: { ...current.preferences, ...p.preferences },
          profile,
          inventory: { ...current.inventory, ...p.inventory, equipped: { ...current.inventory.equipped, ...p.inventory?.equipped } },
          social,
          economy: { ...current.economy, ...p.economy },
          streak: { ...current.streak, ...p.streak },
          favorites: Array.isArray(p.favorites) ? p.favorites : current.favorites,
          journal: Array.isArray(p.journal) ? p.journal : current.journal,
          energy: p.energy === 'nazik' || p.energy === 'cesur' || p.energy === 'denge' ? p.energy : current.energy,
          weeklyGoal: typeof p.weeklyGoal === 'number' ? Math.max(3, Math.min(14, p.weeklyGoal)) : current.weeklyGoal,
          weeklyGoalClaims: Array.isArray(p.weeklyGoalClaims) ? p.weeklyGoalClaims : current.weeklyGoalClaims,
          breaths: Array.isArray(p.breaths) ? p.breaths : current.breaths,
          focus: p.focus && typeof p.focus.minutes === 'number' ? p.focus : current.focus,
          focusLog: Array.isArray(p.focusLog)
            ? p.focusLog.filter((item): item is FocusSession => Boolean(item && typeof item.minutes === 'number' && typeof item.at === 'string')).slice(-500)
            : current.focusLog,
          paths: {
            active:
              p.paths?.active && typeof p.paths.active.pathId === 'string' && Array.isArray(p.paths.active.completed)
                ? p.paths.active
                : null,
            history: Array.isArray(p.paths?.history)
              ? p.paths.history.filter((run) => run && typeof run.pathId === 'string' && Array.isArray(run.completed)).slice(-25)
              : [],
          },
          reviews: Array.isArray(p.reviews)
            ? p.reviews.filter((review): review is WeeklyReview => Boolean(review && typeof review.weekKey === 'string')).slice(0, 60)
            : current.reviews,
          dailyCards:
            p.dailyCards && typeof p.dailyCards === 'object'
              ? Object.fromEntries(
                  Object.entries(p.dailyCards).filter(([day, cardId]) => /^\d{4}-\d{2}-\d{2}$/.test(day) && typeof cardId === 'string'),
                )
              : current.dailyCards,
          savedCards: Array.isArray(p.savedCards)
            ? p.savedCards.filter((id): id is string => typeof id === 'string' && Boolean(CARD_BY_ID[id])).slice(-52)
            : current.savedCards,
          capsules: Array.isArray(p.capsules)
            ? p.capsules
                .filter((capsule): capsule is TimeCapsule => Boolean(capsule && typeof capsule.id === 'string' && typeof capsule.body === 'string' && typeof capsule.openAt === 'string'))
                .slice(0, 100)
            : current.capsules,
          bingoClaims:
            p.bingoClaims && typeof p.bingoClaims === 'object'
              ? Object.fromEntries(
                  Object.entries(p.bingoClaims)
                    .filter(([week, claims]) => /^\d{4}-\d{2}-\d{2}$/.test(week) && Array.isArray(claims))
                    .slice(-16)
                    .map(([week, claims]) => [week, (claims as unknown[]).filter((id): id is string => typeof id === 'string')]),
                )
              : current.bingoClaims,
          lanternNights: Array.isArray(p.lanternNights)
            ? [...new Set(p.lanternNights.filter((day): day is string => typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day)))].slice(-400)
            : current.lanternNights,
          socialMeta: p.socialMeta && typeof p.socialMeta.friends === 'number' ? p.socialMeta : current.socialMeta,
          spins: p.spins && typeof p.spins === 'object' ? p.spins : current.spins,
          moodsByDay: p.moodsByDay && typeof p.moodsByDay === 'object' ? p.moodsByDay : current.moodsByDay,
          ritual:
            p.ritual && typeof p.ritual === 'object' && Array.isArray((p.ritual as RitualRun).steps) && typeof (p.ritual as RitualRun).day === 'string'
              ? (p.ritual as RitualRun)
              : current.ritual,
          ritualClaims: Array.isArray(p.ritualClaims) ? p.ritualClaims : current.ritualClaims,
          inbox: Array.isArray(p.inbox) ? p.inbox : current.inbox,
          microMode: typeof p.microMode === 'boolean' ? p.microMode : current.microMode,
          seasonClaims: Array.isArray(p.seasonClaims) ? p.seasonClaims.filter((id): id is string => typeof id === 'string') : current.seasonClaims,
          pendingSeasonal: typeof p.pendingSeasonal === 'string' ? p.pendingSeasonal : current.pendingSeasonal,
          communitySteps:
            p.communitySteps && typeof p.communitySteps === 'object' && !Array.isArray(p.communitySteps)
              ? p.communitySteps
              : current.communitySteps,
          location:
            p.location && typeof p.location === 'object'
              ? { ...current.location, ...p.location, enabled: Boolean(p.location.enabled) }
              : current.location,
          health:
            p.health && typeof p.health === 'object'
              ? { ...current.health, ...p.health, connected: Boolean(p.health.connected), sleepGranted: Boolean(p.health.sleepGranted) }
              : current.health,
          suggestionVotes: Array.isArray(p.suggestionVotes)
            ? p.suggestionVotes.filter((id): id is number => typeof id === 'number')
            : current.suggestionVotes,
          story: p.story ? normalizeStoryState(p.story) : current.story,
          toast: null,
          lastResult: null,
        };
      },
    },
  ),
);

/** "Değiştir" hakkı: günde 1 ücretsiz, premium 3; sonrası 20 kıvılcım. */
export function rerollRights(state: AppState) {
  const day = state.days[dayKey()];
  const used = day?.rerolls ?? 0;
  const limit = state.premium ? PREMIUM_REROLLS : TOTAL_FREE_REROLLS;
  return {
    limit,
    used,
    freeLeft: Math.max(0, limit - used),
    paidCost: REROLL_COST,
    canPaid: state.economy.sparks >= REROLL_COST,
    isFree: used < limit,
  };
}

/** UI yardımcıları */
export function useToday() {
  return useGame((s) => s.days[dayKey()]);
}

export function useTodayResult() {
  return useGame((s) => s.lastResult);
}

export function useTaskById(id: string | null | undefined) {
  return getTask(id);
}

export function missionState(state: AppState) {
  const progress = missionProgress(state);
  const claimed = state.meta?.date === dayKey() ? state.meta.claimed : [];
  return DAILY_MISSIONS.map((m) => ({
    ...m,
    done: progress.includes(m.id),
    claimed: claimed.includes(m.id),
  }));
}

export function weeklyChallengeState(state: AppState) {
  const challenge = weeklyChallengeFor(new Date());
  const entry = state.challenges[challenge.key];
  return {
    ...challenge,
    done: Boolean(entry?.done),
    claimed: Boolean((entry as { claimed?: boolean } | undefined)?.claimed),
    shared: Boolean(entry?.shared),
  };
}

export function weeklySparks(state: AppState): number {
  const start = weekStartKey(dayKey());
  return state.completions.filter((c) => c.day >= start).reduce((sum, c) => sum + c.sparks, 0);
}

export { THEMES, FRAMES, AVATARS, THEME_BY_ID, BOXES, BADGES, TASK_BY_ID, weekStartKey, dayKey, getTask };
