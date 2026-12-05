import { Component, lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { BrowserRouter, HashRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { TabBar } from './components/TabBar';
import { ToastHost } from './components/ui';
import { AVATARS, THEMES, THEME_BY_ID } from './data/boxes';
import { levelInfo } from './data/levels';
import { dayKey, weekStartKey } from './lib/date';
import { getLaunchUrl, initNativeChrome, isNative, minimizeApp, onAndroidBack, onAppResume, onAppUrl, onNotificationTap, scheduleDailyReminder } from './lib/native';
import { routeForUrl } from './lib/deeplink';
import { clearFriendPayload, readFriendPayload } from './lib/share';
import { collectDiagnostics, copyText, diagnosticsText, logError } from './lib/diagnostics';
import { syncPlayer } from './lib/friends';
import { careerStats } from './engine/career';
import { activeStatus } from './lib/account';
import { dailyReminderBody } from './lib/reminders';
import { useGame } from './store/useGame';
import { useOnline } from './lib/online';
import { CLOUD_ENABLED, currentSession, loadCloudSnapshot, saveCloudSnapshot } from './lib/supabase';
import { blockCloudAutosave, cloudAutosaveAllowed, cloudSnapshot } from './lib/snapshot';
import type { AppState } from './types';
import { linkPlayerToAccount } from './lib/friends';
import { HomeScreen } from './screens/Home';
import { OnboardingScreen } from './screens/Onboarding';
import { TaskScreen } from './screens/TaskScreen';

// Ağır ekranlar tembel yüklenir: ilk açılış daha hızlı, mobil veri daha az.
const CollectionScreen = lazy(() => import('./screens/Collection').then((m) => ({ default: m.CollectionScreen })));
const MuseumScreen = lazy(() => import('./screens/Museum').then((m) => ({ default: m.MuseumScreen })));
const SocialScreen = lazy(() => import('./screens/Social').then((m) => ({ default: m.SocialScreen })));
const ProfileScreen = lazy(() => import('./screens/Profile').then((m) => ({ default: m.ProfileScreen })));
const SettingsScreen = lazy(() => import('./screens/Settings').then((m) => ({ default: m.SettingsScreen })));
const BadgesScreen = lazy(() => import('./screens/Badges').then((m) => ({ default: m.BadgesScreen })));
const ShopScreen = lazy(() => import('./screens/Shop').then((m) => ({ default: m.ShopScreen })));
const SummaryScreen = lazy(() => import('./screens/Summary').then((m) => ({ default: m.SummaryScreen })));
const PremiumScreen = lazy(() => import('./screens/Premium').then((m) => ({ default: m.PremiumScreen })));
const WrapScreen = lazy(() => import('./screens/Wrap').then((m) => ({ default: m.WrapScreen })));
const BookScreen = lazy(() => import('./screens/Book').then((m) => ({ default: m.BookScreen })));
const CalendarScreen = lazy(() => import('./screens/Calendar').then((m) => ({ default: m.CalendarScreen })));
const JournalScreen = lazy(() => import('./screens/Journal').then((m) => ({ default: m.JournalScreen })));
const MeydanScreen = lazy(() => import('./screens/Meydan').then((m) => ({ default: m.MeydanScreen })));
const BreathScreen = lazy(() => import('./screens/Breath').then((m) => ({ default: m.BreathScreen })));
const JourneyScreen = lazy(() => import('./screens/Journey').then((m) => ({ default: m.JourneyScreen })));
const InsightsScreen = lazy(() => import('./screens/Insights').then((m) => ({ default: m.InsightsScreen })));
const MemoriesScreen = lazy(() => import('./screens/Memories').then((m) => ({ default: m.MemoriesScreen })));
const FriendsScreen = lazy(() => import('./screens/Friends').then((m) => ({ default: m.FriendsScreen })));
const ClanScreen = lazy(() => import('./screens/Clan').then((m) => ({ default: m.ClanScreen })));
const ExploreScreen = lazy(() => import('./screens/Explore').then((m) => ({ default: m.ExploreScreen })));
const RitualScreen = lazy(() => import('./screens/Ritual').then((m) => ({ default: m.RitualScreen })));
const HealthScreen = lazy(() => import('./screens/Health').then((m) => ({ default: m.HealthScreen })));
const StoryScreen = lazy(() => import('./screens/Story').then((m) => ({ default: m.StoryScreen })));
const PathsScreen = lazy(() => import('./screens/Paths').then((m) => ({ default: m.PathsScreen })));
const PathDetailScreen = lazy(() => import('./screens/Paths').then((m) => ({ default: m.PathDetailScreen })));
const WeeklyScreen = lazy(() => import('./screens/Weekly').then((m) => ({ default: m.WeeklyScreen })));
const FocusHistoryScreen = lazy(() => import('./screens/FocusHistory').then((m) => ({ default: m.FocusHistoryScreen })));
const CardsScreen = lazy(() => import('./screens/Cards').then((m) => ({ default: m.CardsScreen })));
const CapsulesScreen = lazy(() => import('./screens/Capsules').then((m) => ({ default: m.CapsulesScreen })));
const GardenScreen = lazy(() => import('./screens/Garden').then((m) => ({ default: m.GardenScreen })));
const BingoScreen = lazy(() => import('./screens/Bingo').then((m) => ({ default: m.BingoScreen })));
const RadioScreen = lazy(() => import('./screens/Radio').then((m) => ({ default: m.RadioScreen })));
const LanternScreen = lazy(() => import('./screens/Lantern').then((m) => ({ default: m.LanternScreen })));
const AccountScreen = lazy(() => import('./screens/Account').then((m) => ({ default: m.AccountScreen })));
const PublicProfileScreen = lazy(() => import('./screens/PublicProfile').then((m) => ({ default: m.PublicProfileScreen })));
const ProfileCardScreen = lazy(() => import('./screens/ProfileCardScreen').then((m) => ({ default: m.ProfileCardScreen })));

function RouteFallback() {
  return (
    <div className="route-loading" role="status" aria-live="polite">
      <span className="route-loading__mark" aria-hidden>◈</span>
      <span className="route-loading__label">Kutucuk hazırlanıyor</span>
    </div>
  );
}

const TAB_PATHS = new Set(['/', '/koleksiyon', '/sosyal', '/profil']);
const NOTIFIED_KEY = 'kutucuk-last-notified';

/** Gün dönümü ve uygulamaya dönüş: gece yarısını geçen oturumlarda da doğru kutu açılır. */
function useDayRefresh() {
  const ensureToday = useGame((s) => s.ensureToday);
  useEffect(() => {
    ensureToday();
    let remove: (() => void) | undefined;
    onAppResume(() => ensureToday()).then((fn) => {
      remove = fn;
    });
    const onVisible = () => {
      if (document.visibilityState === 'visible') ensureToday();
    };
    document.addEventListener('visibilitychange', onVisible);
    const timer = window.setInterval(ensureToday, 60000);
    return () => {
      remove?.();
      document.removeEventListener('visibilitychange', onVisible);
      window.clearInterval(timer);
    };
  }, [ensureToday]);
}

function useNotificationScheduler() {
  const notifyHour = useGame((s) => s.profile.notifyHour);
  const notificationsOn = useGame((s) => s.preferences.notifications !== false);
  useEffect(() => {
    if (isNative()) {
      scheduleDailyReminder(notifyHour, notificationsOn, false).catch(() => undefined);
      return;
    }
    const check = () => {
      const state = useGame.getState();
      if (state.preferences.notifications === false) return;
      if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
      const now = new Date();
      const hour = now.getHours();
      if (state.profile.quietHours && (hour >= 23 || hour < 8)) return;
      if (hour < state.profile.notifyHour) return;
      if (localStorage.getItem(NOTIFIED_KEY) === dayKey()) return;
      const today = state.days[dayKey()];
      if (today && (today.status === 'tamamlandi' || today.status === 'kismen')) return;
      try {
        new Notification('Kutucuk', {
          body: dailyReminderBody(),
          icon: '/icon-192.png',
          tag: 'kutucuk-daily',
        });
        localStorage.setItem(NOTIFIED_KEY, dayKey());
      } catch {
        /* yoksay */
      }
    };
    check();
    const timer = setInterval(check, 60000);
    return () => clearInterval(timer);
  }, [notifyHour, notificationsOn]);
}

/** Anonim oyuncu vitrini: arkadaş/klan listelerinde ad, seviye ve haftalık ilerleme görünür. */
function usePlayerSync() {
  const deviceId = useGame((s) => s.social.deviceId);
  const displayName = useGame((s) => s.social.displayName);
  const hidden = useGame((s) => s.social.hidden);
  const avatarId = useGame((s) => s.inventory.equipped.avatar);
  const xp = useGame((s) => s.economy.xp);
  const streak = useGame((s) => s.streak.current);
  const longestStreak = useGame((s) => s.streak.longest);
  const completions = useGame((s) => s.completions);
  const social = useGame((s) => s.social);
  const badges = useGame((s) => s.badges);
  const focus = useGame((s) => s.focus);
  const focusLog = useGame((s) => s.focusLog);
  const paths = useGame((s) => s.paths);
  const dailyCards = useGame((s) => s.dailyCards);
  const joinedAt = useGame((s) => s.profile.joinedAt);
  useEffect(() => {
    if (!deviceId) return;
    const level = levelInfo(xp);
    const avatar = AVATARS.find((item) => item.id === avatarId)?.emoji ?? '🎁';
    const week = weekStartKey(dayKey());
    const weekly = completions.filter((c) => weekStartKey(c.day) === week).length;
    const career = careerStats(useGame.getState());
    const status = activeStatus(social);
    syncPlayer({
      deviceId,
      displayName: hidden ? 'Anonim Kutu' : displayName || 'Meraklı Kutu',
      avatar,
      level: level.level,
      streak,
      total: completions.length,
      weekly,
      xp,
      token: social.accountToken,
      bio: social.bio,
      backdrop: social.backdrop,
      badge: social.showcaseBadge,
      career,
      statusText: status?.text ?? '',
      statusEmoji: status?.emoji ?? '',
      statusUntil: status?.until ?? null,
    }).catch(() => undefined);
  }, [deviceId, displayName, hidden, avatarId, xp, streak, longestStreak, completions, social, badges, focus, focusLog, paths, dailyCards, joinedAt]);
}

function useFriendInvite() {
  const receiveFriendTask = useGame((s) => s.receiveFriendTask);
  const onboardingDone = useGame((s) => s.profile.onboardingDone);
  useEffect(() => {
    const payload = readFriendPayload();
    if (!payload) return;
    if (onboardingDone) {
      receiveFriendTask(payload);
      clearFriendPayload();
    }
  }, [receiveFriendTask, onboardingDone]);
}

/** Oturum açıksa, tamamlamalardan sonra sessiz bulut yedeği (5 dakikada en fazla bir kez). */
function useAutoBackup(cloudReady: boolean) {
  const completed = useGame((s) => s.completions.length);
  const lastBackup = useRef(0);
  useEffect(() => {
    if (!CLOUD_ENABLED || !cloudReady || completed === 0 || !cloudAutosaveAllowed()) return;
    const now = Date.now();
    if (now - lastBackup.current < 5 * 60 * 1000) return;
    lastBackup.current = now;
    // Günlük özel kalır: bulut yedeğine asla dahil edilmez.
    saveCloudSnapshot(cloudSnapshot()).catch(() => undefined);
  }, [completed, cloudReady]);
}

/** Oturum varsa ve bu cihaz henüz kurulmadıysa hesaptaki son durumu getir. */
function useAccountBootstrap(): boolean {
  const [ready, setReady] = useState(!CLOUD_ENABLED);
  useEffect(() => {
    if (!CLOUD_ENABLED) return;
    let active = true;
    currentSession().then(async (session) => {
      if (!active) return;
      if (!session) { setReady(true); return; }
      const local = useGame.getState();
      if (local.profile.onboardingDone) { setReady(true); return; }
      const cloud = await loadCloudSnapshot<Partial<AppState>>();
      if (!active) return;
      if (!cloud.ok) {
        // Okunamayan bulutun üzerine yerel boş durumu yazma.
        setReady(false);
        return;
      }
      if (cloud.data) {
        blockCloudAutosave(false);
        const result = useGame.getState().importState(cloud.data);
        if (result.ok) {
          const next = useGame.getState();
          void linkPlayerToAccount(next.social.deviceId, next.social.accountToken).catch(() => undefined);
          next.notify('Hesabındaki yedek bu cihaza yüklendi.', 'success');
        }
      } else {
        blockCloudAutosave(false);
      }
      setReady(true);
    }).catch(() => { if (active) setReady(false); });
    return () => { active = false; };
  }, []);
  return ready;
}

/** Oturum açıksa her anlamlı değişikliği kısa bir gecikmeyle hesaba yazar. */
function useCloudAutosave(cloudReady: boolean) {
  useEffect(() => {
    if (!CLOUD_ENABLED || !cloudReady) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const unsubscribe = useGame.subscribe(() => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        if (!cloudAutosaveAllowed()) return;
        currentSession()
          .then((session) => (session ? saveCloudSnapshot(cloudSnapshot()) : null))
          .catch(() => undefined);
      }, 1400);
    });
    return () => {
      unsubscribe();
      if (timer) clearTimeout(timer);
    };
  }, [cloudReady]);
}

function useErrorTelemetry() {
  useEffect(() => {
    const onError = (event: ErrorEvent) => logError('window', event.error ?? event.message);
    const onRejection = (event: PromiseRejectionEvent) => logError('promise', event.reason ?? 'unhandled rejection');
    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onRejection);
    return () => {
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onRejection);
    };
  }, []);
}

function Shell() {
  const location = useLocation();
  const navigate = useNavigate();
  const onboardingDone = useGame((s) => s.profile.onboardingDone);
  const themeId = useGame((s) => s.inventory.equipped.theme);
  const preferences = useGame((s) => s.preferences);
  const theme = THEME_BY_ID[themeId] ?? THEMES[0];
  const showTabs = TAB_PATHS.has(location.pathname);
  const publicView = location.pathname.startsWith('/u/');
  const online = useOnline();

  useErrorTelemetry();
  const cloudReady = useAccountBootstrap();
  useAutoBackup(cloudReady);
  useCloudAutosave(cloudReady);
  usePlayerSync();
  useDayRefresh();
  useNotificationScheduler();
  useFriendInvite();

  useEffect(() => {
    initNativeChrome();
  }, []);

  useEffect(() => {
    let remove: (() => void) | undefined;
    onAndroidBack(() => {
      // Her ekrandan tek dokunuşla ana kutuya dön; ana ekranda uygulamayı küçült.
      if (location.pathname !== '/') navigate('/');
      else minimizeApp();
    }).then((fn) => {
      remove = fn;
    });
    return () => remove?.();
  }, [location.pathname, navigate]);

  useEffect(() => {
    let remove: (() => void) | undefined;
    onNotificationTap(() => {
      useGame.getState().ensureToday();
      navigate('/');
    }).then((fn) => {
      remove = fn;
    });
    return () => remove?.();
  }, [navigate]);

  useEffect(() => {
    let remove: (() => void) | undefined;
    const open = (url: string) => {
      const path = routeForUrl(url);
      if (!path) return;
      useGame.getState().ensureToday();
      navigate(path);
    };
    getLaunchUrl().then((url) => {
      if (url) open(url);
    });
    onAppUrl(open).then((fn) => {
      remove = fn;
    });
    return () => remove?.();
  }, [navigate]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [location.pathname]);

  useEffect(() => {
    document.documentElement.style.setProperty('--scale', String(preferences.fontScale));
  }, [preferences.fontScale]);

  if (!onboardingDone && !publicView && location.pathname !== '/onboarding') {
    return <Navigate to="/onboarding" replace />;
  }
  if (onboardingDone && location.pathname === '/onboarding') {
    return <Navigate to="/" replace />;
  }

  return (
    <div
      className={`app ${preferences.highContrast ? 'app--contrast' : ''} ${preferences.reduceMotion ? 'app--calm' : ''}`}
      style={{
        ['--theme-accent' as string]: theme.accent,
        ['--theme-glow' as string]: theme.glow,
        ['--theme-paper' as string]: theme.paper,
      }}
    >
      {!online && (
        <div className="offline-banner" role="status" aria-live="polite">
          <span className="dot dot--pulse" style={{ background: 'var(--warn)' }} />
          Çevrimdışısın · Kutucuk yerel çalışmaya devam ediyor
        </div>
      )}
      <div className="app-frame">
        <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route path="/" element={<HomeScreen />} />
          <Route path="/onboarding" element={<OnboardingScreen />} />
          <Route path="/gorev" element={<TaskScreen />} />
          <Route path="/koleksiyon" element={<CollectionScreen />} />
          <Route path="/muze" element={<MuseumScreen />} />
          <Route path="/sosyal" element={<SocialScreen />} />
          <Route path="/profil" element={<ProfileScreen />} />
          <Route path="/ayarlar" element={<SettingsScreen />} />
          <Route path="/rozetler" element={<BadgesScreen />} />
          <Route path="/magaza" element={<ShopScreen />} />
          <Route path="/ozet" element={<SummaryScreen />} />
          <Route path="/premium" element={<PremiumScreen />} />
          <Route path="/yil" element={<WrapScreen />} />
          <Route path="/kitap" element={<BookScreen />} />
          <Route path="/takvim" element={<CalendarScreen />} />
          <Route path="/gunluk" element={<JournalScreen />} />
          <Route path="/meydan" element={<MeydanScreen />} />
          <Route path="/nefes" element={<BreathScreen />} />
          <Route path="/yolculuk" element={<JourneyScreen />} />
          <Route path="/analiz" element={<InsightsScreen />} />
          <Route path="/anilar" element={<MemoriesScreen />} />
          <Route path="/arkadaslar" element={<FriendsScreen />} />
          <Route path="/klan" element={<ClanScreen />} />
          <Route path="/kesfet" element={<ExploreScreen />} />
          <Route path="/ritual" element={<RitualScreen />} />
          <Route path="/saglik" element={<HealthScreen />} />
          <Route path="/hikaye" element={<StoryScreen />} />
          <Route path="/yollar" element={<PathsScreen />} />
          <Route path="/yol/:id" element={<PathDetailScreen />} />
          <Route path="/haftalik" element={<WeeklyScreen />} />
          <Route path="/odak" element={<FocusHistoryScreen />} />
          <Route path="/kartlar" element={<CardsScreen />} />
          <Route path="/kapsul" element={<CapsulesScreen />} />
          <Route path="/bahce" element={<GardenScreen />} />
          <Route path="/bingo" element={<BingoScreen />} />
          <Route path="/sakin-ses" element={<RadioScreen />} />
          <Route path="/fener" element={<LanternScreen />} />
          <Route path="/hesap" element={<AccountScreen />} />
          <Route path="/profil-karti" element={<ProfileCardScreen />} />
          <Route path="/u/:username" element={<PublicProfileScreen />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </Suspense>
        {showTabs && <div className="tab-scrim" aria-hidden />}
        {showTabs && <TabBar />}
      </div>
      <ToastHost />
    </div>
  );
}

class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidCatch(error: Error) {
    logError('render', error);
  }
  render() {
    if (this.state.error) {
      return (
        <div className="fatal">
          <span className="fatal__mark" aria-hidden>◈</span>
          <div className="eyebrow">Bir aksaklık</div>
          <h1 className="display">Küçük bir aksaklık oldu.</h1>
          <p>Kutucuk toparlanmaya çalışıyor. Sayfayı yenilemek genelde işe yarar.</p>
          <div className="fatal__actions">
            <button type="button" className="btn btn--primary" onClick={() => window.location.reload()}>
              Yenile
            </button>
            <button
              type="button"
              className="btn btn--soft"
              onClick={() => {
                const report = collectDiagnostics(useGame.getState());
                copyText(diagnosticsText(report)).then((ok) => {
                  if (ok) window.alert('Tanılama raporu kopyalandı. Destek ekibine iletebilirsin.');
                });
              }}
            >
              Raporu kopyala
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const ROUTER_FUTURE = { v7_startTransition: true, v7_relativeSplatPath: true } as const;

export default function App() {
  const Router = isNative() ? HashRouter : BrowserRouter;
  return (
    <ErrorBoundary>
      <Router future={ROUTER_FUTURE}>
        <Shell />
      </Router>
    </ErrorBoundary>
  );
}
