import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Archive,
  ArrowRight,
  Bell,
  BookOpen,
  CalendarDays,
  ChevronRight,
  Clock,
  Flame,
  Gift,
  Compass,
  BarChart3,
  Wind,
  Target,
  RefreshCw,
  Search,
  Share2,
  ShieldCheck,
  Sparkles,
  Sprout,
  Timer,
  Trash2,
  Users,
} from 'lucide-react';
import { BoxVisual } from '../components/BoxVisual';
import { Button, Card, Chip, Progress, SectionTitle, Sheet, Stat } from '../components/ui';
import { LocationCard } from '../components/LocationCard';
import { HealthCard } from '../components/HealthCard';
import { ClanHomeCard } from '../components/ClanHomeCard';
import { StoryHomeCard } from '../components/StoryHomeCard';
import { AVATARS, BOXES, FRAMES, THEMES, THEME_BY_ID } from '../data/boxes';
import { DAILY_MISSIONS, weeklyChallengeFor } from '../data/meta';
import { RITUAL_BY_ID, suggestedRitual } from '../data/rituals';
import { ritualProgress } from '../engine/rhythm';
import { CATEGORIES, difficultyLabel, getTask, taskTimeLabel } from '../data/tasks';
import { MOODS, moodById } from '../data/moods';
import { quoteForDay } from '../data/quotes';
import { levelInfo } from '../data/levels';
import { greetingFor, dayKey, formatDateTR, relativeTimeTR, weekStartKey } from '../lib/date';
import { fetchCommunityPulse, type CommunityPulse } from '../lib/community';
import { SOCIAL_ENABLED, fetchFriendBoxes, type FriendBoxRow } from '../lib/friends';
import { formatNumber } from '../engine/progression';
import { streakAtRisk } from '../engine/streak';
import { missionState, rerollRights, useGame, weeklyChallengeState } from '../store/useGame';
import { sounds, vibrate } from '../lib/feedback';
import { openingDuration, openingHapticPattern, openingLabel } from '../engine/ceremony';
import { syncHomeWidget } from '../lib/widget';
import { SEASON_BY_ID, activeSeason, seasonClaimKey, seasonDaysLeft } from '../data/seasons';
import { categorySentence, countByCategory } from '../engine/stats';

function useMidnightCountdown() {
  const [left, setLeft] = useState('');
  useEffect(() => {
    const tick = () => {
      const now = new Date();
      const next = new Date(now);
      next.setHours(24, 0, 0, 0);
      const diff = Math.max(0, next.getTime() - now.getTime());
      const h = Math.floor(diff / 3600000);
      const m = Math.floor((diff % 3600000) / 60000);
      const s = Math.floor((diff % 60000) / 1000);
      setLeft(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`);
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, []);
  return left;
}

export function HomeScreen() {
  const navigate = useNavigate();
  const state = useGame();
  const {
    profile,
    streak,
    economy,
    preferences,
    inventory,
    days,
    completions,
    badges,
    premium,
    ensureToday,
    openBox,
    openPremiumBox,
    claimMission,
    claimBonus,
    rerollTask,
    notify,
  } = state;
  const today = dayKey();
  const day = days[today];
  const task = getTask(day?.taskId);
  const theme = THEME_BY_ID[inventory.equipped.theme] ?? THEMES[0];
  const avatar = AVATARS.find((a) => a.id === inventory.equipped.avatar) ?? AVATARS[0];
  const countdown = useMidnightCountdown();
  const [pulse, setPulse] = useState<CommunityPulse | null>(null);
  const [inboxOpen, setInboxOpen] = useState(false);
  const [rerollConfirm, setRerollConfirm] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const [opening, setOpening] = useState(false);
  const [giftBoxes, setGiftBoxes] = useState<FriendBoxRow[]>([]);
  const missions = missionState(state);
  const challenge = weeklyChallengeState(state);
  const level = levelInfo(economy.xp);
  const unread = state.inbox.filter((item) => !item.read).length;
  const quote = quoteForDay(today);
  const weekKey = weekStartKey(today);
  const weekDone = useMemo(() => completions.filter((c) => weekStartKey(c.day) === weekKey).length, [completions, weekKey]);
  const goalDone = weekDone >= state.weeklyGoal;
  const goalClaimed = state.weeklyGoalClaims.includes(weekKey);

  useEffect(() => {
    ensureToday();
  }, [ensureToday]);

  useEffect(() => {
    let active = true;
    fetchCommunityPulse(task?.id).then((value) => {
      if (active) setPulse(value);
    });
    return () => {
      active = false;
    };
  }, [task?.id]);

  useEffect(() => {
    if (!SOCIAL_ENABLED) return;
    let active = true;
    fetchFriendBoxes(state.social.deviceId).then((list) => {
      if (active) setGiftBoxes(list.filter((box) => box.direction === 'gelen' && box.status === 'bekliyor'));
    });
    return () => {
      active = false;
    };
  }, [state.social.deviceId]);

  const weekCompletions = useMemo(() => {
    const start = new Date();
    start.setDate(start.getDate() - 6);
    const from = start.toISOString().slice(0, 10);
    return completions.filter((c) => c.day >= from).length;
  }, [completions]);

  const risk = streakAtRisk(streak);
  const isDone = day?.status === 'tamamlandi' || day?.status === 'kismen';
  const opened = Boolean(day?.openedAt);
  const minutes = task ? taskTimeLabel(task) : '';
  const cat = task ? CATEGORIES[task.category] : null;
  const season = activeSeason();
  const seasonClaimed = season ? state.seasonClaims.includes(seasonClaimKey(season)) : false;
  const seasonLeft = season ? seasonDaysLeft() : 0;
  const seasonTheme = season ? THEME_BY_ID[season.themeId] : null;
  const rights = rerollRights(state);
  const weekItems = useMemo(() => completions.filter((c) => weekStartKey(c.day) === weekKey), [completions, weekKey]);
  const weekSentence = useMemo(() => categorySentence(countByCategory(weekItems), 'hafta'), [weekItems]);
  const communitySentenceText = pulse
    ? `Bugün ${pulse.total.toLocaleString('tr-TR')} kişi küçük bir adım attı`
    : 'Topluluk sayacı hazırlanıyor…';
  const joinedCommunity = Boolean(task && state.communitySteps[today] === task.id);

  /** Kutu açılış töreni: güne özel dört nota + titreşim + 1,1–1,5 sn'lik animasyon. */
  const open = () => {
    if (opening) return;
    setOpening(true);
    sounds.open(preferences.sound, today);
    vibrate(preferences.haptics, openingHapticPattern(today));
    window.setTimeout(() => {
      setOpening(false);
      openBox();
      navigate('/gorev?yeni=1');
    }, openingDuration(today));
  };

  useEffect(() => {
    void syncHomeWidget({
      task: task?.text ?? 'Bugünün kutusu seni bekliyor.',
      streak: streak.current,
      sparks: economy.sparks,
      done: isDone,
    });
  }, [task?.text, streak.current, economy.sparks, isDone]);

  const primary = (() => {
    if (!day || !task) {
      return (
        <Button variant="primary" size="lg" block onClick={ensureToday}>
          Kutumu hazırla <ArrowRight size={18} />
        </Button>
      );
    }
    if (day.status === 'yeni') {
      return (
        <Button variant="primary" size="lg" block onClick={open} disabled={opening}>
          {opening ? 'Açılıyor…' : 'Kutuyu aç'} <Gift size={18} />
        </Button>
      );
    }
    if (isDone) {
      return (
        <div className="stack gap-8" style={{ width: '100%' }}>
          <div className="center" style={{ gap: 8, color: 'var(--good)', fontWeight: 700, fontSize: '0.9rem' }}>
            Bugünün görevi tamamlandı · +{completions.find((c) => c.day === today)?.sparks ?? 0} kıvılcım
          </div>
          {(() => {
            const todayCompletion = completions.find((c) => c.day === today);
            const mood = moodById(todayCompletion?.mood);
            return mood ? (
              <div className="center">
                <span className="mood-pill mood-pill--on" style={{ color: mood.color, background: mood.soft, borderColor: mood.color }}>
                  {mood.emoji} {mood.label}
                </span>
              </div>
            ) : null;
          })()}
          <Button variant="soft" block onClick={() => navigate('/koleksiyon')}>
            Kartpostalını gör <BookOpen size={17} />
          </Button>
        </div>
      );
    }
    if (day.status === 'yapilmadi') {
      return (
        <Button variant="soft" size="lg" block onClick={() => state.resumeTask()}>
          Yine de bakmak istiyorum
        </Button>
      );
    }
    if (day.status === 'ertelendi') {
      return (
        <div className="stack gap-8" style={{ width: '100%' }}>
          <div className="tiny center" style={{ color: 'var(--muted)' }}>Sonra dedin; kutu kaybolmadı.</div>
          <Button variant="primary" size="lg" block onClick={() => state.resumeTask()}>
            Bugün yine bak <ArrowRight size={18} />
          </Button>
        </div>
      );
    }
    return (
      <Button variant="primary" size="lg" block onClick={() => navigate('/gorev')}>
        Görevi gör <ArrowRight size={18} />
      </Button>
    );
  })();

  return (
    <div className="screen">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark">◈</span> Kutucuk
        </div>
        <div className="row" style={{ gap: 8 }}>
          <span className="pill pill--warm" title={`${streak.current} günlük seri`}>
            <Flame size={15} /> {streak.current}
          </span>
          <span className="pill pill--accent" title="Kıvılcım">
            <Sparkles size={15} /> {economy.sparks}
          </span>
          <button
            type="button"
            className="btn btn--icon btn--ghost notif-btn"
            onClick={() => setInboxOpen(true)}
            aria-label={unread ? `Bildirimler, ${unread} okunmamış` : 'Bildirimler'}
          >
            <Bell size={18} />
            {unread > 0 && <span className="notif-dot">{unread > 9 ? '9+' : unread}</span>}
          </button>
          <button type="button" className="avatar avatar--sm" onClick={() => navigate('/profil')} aria-label="Profil">
            {avatar.emoji}
          </button>
        </div>
      </header>

      <div className="row row--between" style={{ alignItems: 'flex-end', marginTop: 4 }}>
        <div>
          <div className="eyebrow">{formatDateTR(today, { weekday: true })}</div>
          <h1 className="h1" style={{ marginTop: 6 }}>
            {greetingFor()}
            {profile.name ? `, ${profile.name}` : ''}.
          </h1>
        </div>
        <div className="ring" style={{ ['--p' as string]: Math.round(level.progress * 100) }} title={`Seviye ${level.level}`}>
          <span className="ring__label">{level.level}</span>
        </div>
      </div>
      <p className="small muted" style={{ margin: '8px 0 16px' }}>
        Bugün küçük bir şey yeter. Kutu seni bekliyor.
      </p>

      {day?.gentle && (
        <Card tight className="gentle-card" style={{ marginBottom: 12 }}>
          <div className="row" style={{ gap: 10, alignItems: 'flex-start' }}>
            <span style={{ fontSize: 22 }} aria-hidden>🌱</span>
            <div className="grow">
              <div className="small strong">Dün olmadı. Sorun değil.</div>
              <p className="tiny" style={{ margin: '3px 0 0' }}>
                Bugün senin için daha yumuşak bir kutu seçtik. Serin olduğu yerde duruyor; ceza yok, gecikme yok.
              </p>
            </div>
          </div>
        </Card>
      )}

      {day?.boxType === 'donus' && !isDone && (
        <Card tight className="comeback-card" style={{ marginBottom: 12 }}>
          <div className="row" style={{ gap: 10, alignItems: 'flex-start' }}>
            <span style={{ fontSize: 22 }} aria-hidden>🕊️</span>
            <div className="grow">
              <div className="small strong">Seni özledik.</div>
              <p className="tiny" style={{ margin: '3px 0 0' }}>
                Aradan zaman geçti. Ceza yok, geri sayım yok: bu kutu yumuşak bir “merhaba” için burada. Açtığında küçük bir
                geri dönüş hediyesi de seni bekliyor.
              </p>
            </div>
          </div>
        </Card>
      )}

      {season && seasonTheme && (
        <Card tight className="season-card" style={{ marginBottom: 12, borderColor: `${season.accent}55` }}>
          <div className="row" style={{ gap: 11, alignItems: 'flex-start' }}>
            <span
              className="season-card__emoji"
              style={{ background: season.soft, color: season.accent, borderColor: `${season.accent}44` }}
              aria-hidden
            >
              {season.emoji}
            </span>
            <div className="grow" style={{ minWidth: 0 }}>
              <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                <span className="small strong">{season.name}</span>
                <Chip tone="accent">{seasonLeft} gün</Chip>
                {state.pendingSeasonal === season.id && <Chip>yarın</Chip>}
              </div>
              <div className="tiny" style={{ marginTop: 3 }}>{season.greeting}</div>
              <div className="tiny" style={{ marginTop: 4, opacity: 0.85 }}>
                {seasonClaimed
                  ? `${season.themeId === inventory.equipped.theme ? 'Teman takılı' : 'Tema sende'} · müzede saklı`
                  : 'Sezon kutusu: özel tema + 25 kıvılcım + sezonluk görev.'}
              </div>
            </div>
            {seasonClaimed ? (
              <Button variant="ghost" onClick={() => navigate('/muze')}>Müze</Button>
            ) : (
              <Button
                variant="soft"
                onClick={() => {
                  const result = state.claimSeasonalBox();
                  state.notify(result.message, result.ok ? 'success' : 'soft');
                }}
              >
                Kutuyu al
              </Button>
            )}
          </div>
        </Card>
      )}

      <StoryHomeCard />

      <div className="card card--glow" style={{ padding: '18px 18px 16px', textAlign: 'center' }}>
        <div className="row row--between" style={{ marginBottom: 2 }}>
          <span className="rarity" style={{ color: 'var(--accent)', background: 'color-mix(in srgb, var(--accent) 12%, transparent)' }}>
            {day?.season
              ? `${SEASON_BY_ID[day.season as keyof typeof SEASON_BY_ID]?.emoji ?? '🎁'} ${SEASON_BY_ID[day.season as keyof typeof SEASON_BY_ID]?.name ?? 'Sezon Kutusu'}`
              : day
                ? BOXES[day.boxType].name
                : 'Hediye Kutusu'}
          </span>
          <span className="tiny row" style={{ gap: 5 }}>
            <Clock size={12} /> {day?.micro ? '1 dk' : isDone ? 'Yarın yeni kutu' : opened ? 'Açıldı' : 'Hazır'}
          </span>
        </div>
        <BoxVisual
          theme={theme}
          boxType={day?.boxType ?? 'hediye'}
          opened={opened}
          opening={opening}
          onClick={day?.status === 'yeni' ? open : undefined}
          animated={!preferences.reduceMotion}
        />
        {opening && <div className="box-opening-label">{openingLabel(today)}</div>}
        {task && cat ? (
          <div style={{ marginTop: 4 }}>
            <div className="row center" style={{ gap: 6, marginBottom: 8 }}>
              <span className="dot" style={{ background: cat.color }} />
              <span className="tiny">{cat.name}</span>
              <span className="tiny">·</span>
              <span className="tiny">{minutes}</span>
              <span className="tiny">·</span>
              <span className="tiny">{difficultyLabel(task.difficulty)}</span>
            </div>
            <div className="h3" style={{ lineHeight: 1.35, marginBottom: 14, fontFamily: 'var(--font-display)', fontSize: '1.22rem' }}>
              {opened || isDone ? `“${task.text}”` : 'Bugünün görevi kutunun içinde.'}
            </div>
          </div>
        ) : (
          <div className="h3" style={{ margin: '4px 0 14px', color: 'var(--muted)' }}>
            Kutu hazırlanıyor…
          </div>
        )}
        {primary}
        <div className="row center" style={{ gap: 10, marginTop: 12 }}>
          {opened && !isDone && day?.status !== 'yeni' && (
            <button
              type="button"
              className="btn btn--quiet"
              onClick={() => {
                if (rights.isFree) {
                  const result = rerollTask();
                  notify(result.message, result.ok ? 'soft' : 'default');
                } else {
                  setRerollConfirm(true);
                }
              }}
            >
              <RefreshCw size={14} /> Değiştir · {rights.freeLeft > 0 ? `${rights.freeLeft} ücretsiz` : `${rights.paidCost} ✦`}
            </button>
          )}
          {premium && !isDone && opened && (
            <button type="button" className="btn btn--quiet" onClick={() => openPremiumBox()}>
              <Gift size={14} /> İkinci kutu
            </button>
          )}
          {isDone && (
            <span className="tiny mono">Yeni kutuya {countdown}</span>
          )}
        </div>
      </div>

      {giftBoxes.length > 0 && (
        <Card
          tight
          className="gift-inbox-card"
          style={{ marginTop: 12 }}
          onClick={() => navigate('/arkadaslar')}
          role="button"
          tabIndex={0}
        >
          <div className="row" style={{ gap: 10 }}>
            <span className="friend-row__avatar" style={{ fontSize: '1.2rem' }}>{giftBoxes[0].avatar || '🎁'}</span>
            <div className="grow">
              <div className="small strong">
                {giftBoxes[0].display_name} sana {giftBoxes.length > 1 ? `${giftBoxes.length} kutu` : 'bir kutu'} gönderdi
              </div>
              <div className="tiny">“{giftBoxes[0].note ?? 'Bugün için seçtim.'}” · açmak için dokun</div>
            </div>
            <ChevronRight size={16} color="var(--muted)" />
          </div>
        </Card>
      )}

      <Card tight style={{ marginTop: 12 }}>
        <div className="row row--between" style={{ marginBottom: 8 }}>
          <div className="row" style={{ gap: 8 }}>
            <Target size={15} color="var(--accent)" />
            <span className="small strong">Bugün enerjim</span>
          </div>
          <span className="tiny">{opened ? 'yarınki kutuya' : 'bugünkü kutuya'}</span>
        </div>
        <div className="row" style={{ gap: 6 }}>
          {([
            ['nazik', '🌙', 'Nazik'],
            ['denge', '⚖️', 'Denge'],
            ['cesur', '🔥', 'Cesur'],
          ] as const).map(([id, emoji, label]) => (
            <button
              key={id}
              type="button"
              className={`chip ${state.energy === id ? 'chip--accent' : ''}`}
              style={{ flex: 1, justifyContent: 'center', minHeight: 38 }}
              aria-pressed={state.energy === id}
              onClick={() => {
                state.setEnergy(id);
                state.notify(
                  id === 'nazik' ? 'Nazik mod: yumuşak görevler öne çıkar.' : id === 'cesur' ? 'Cesur mod: biraz daha zorlu görevler.' : 'Denge modu: alışıldık ritim.',
                  'soft',
                );
              }}
            >
              <span aria-hidden>{emoji}</span> {label}
            </button>
          ))}
        </div>
        <p className="tiny" style={{ margin: '8px 0 0' }}>
          Enerjini seç; kutu açılmadıysa görev buna göre yeniden seçilir. Zorlanmak zorunda değilsin.
        </p>
      </Card>

      <Card tight style={{ marginTop: 12 }} className={state.microMode ? 'card--glow' : ''}>
        <div className="row row--between">
          <div className="row" style={{ gap: 9 }}>
            <span style={{ fontSize: 19 }} aria-hidden>⏱️</span>
            <div>
              <div className="small strong">Mikro mod · 1 dakika</div>
              <div className="tiny">
                {state.microMode
                  ? day?.micro
                    ? 'Bugünün kutusu bir dakikalık. Sadece bu kadar vaktin varsa yeter.'
                    : 'Açık. Sıradaki kutun bir dakikalık olacak.'
                  : 'Bugün sadece bir dakikan varsa bu modu aç.'}
              </div>
            </div>
          </div>
          <Button
            variant={state.microMode ? 'soft' : 'ghost'}
            onClick={() => state.setMicroMode(!state.microMode)}
            aria-pressed={state.microMode}
          >
            {state.microMode ? 'Açık' : 'Aç'}
          </Button>
        </div>
        <p className="tiny" style={{ margin: '8px 0 0' }}>
          Mikro görevler gerçekten ~1 dakika sürer. Kutu açıldıysa mod yarına geçer; bugünkü görev değişmez.
        </p>
      </Card>

      <LocationCard />

      <HealthCard />

      <ClanHomeCard />

      <Card tight style={{ marginTop: 12 }}>
        <div className="row row--between" style={{ marginBottom: 8 }}>
          <span className="small strong">Bugün nasılsın?</span>
          <span className="tiny">isteğe bağlı</span>
        </div>
        <div className="mood-grid" role="group" aria-label="Günlük ruh hali">
          {MOODS.map((mood) => {
            const selected = state.moodsByDay[today] === mood.id;
            return (
              <button
                key={mood.id}
                type="button"
                className={`mood-chip ${selected ? 'mood-chip--on' : ''}`}
                aria-pressed={selected}
                onClick={() => {
                  state.setDayMood(selected ? null : mood.id);
                  state.notify(selected ? 'İşaret kaldırıldı.' : `${mood.emoji} ${mood.label} olarak işaretlendi.`, 'soft');
                }}
              >
                <span>{mood.emoji}</span>
                <span className="tiny">{mood.label}</span>
              </button>
            );
          })}
        </div>
      </Card>

      <Card tight style={{ marginTop: 12 }}>
        <div className="row row--between">
          <div className="row" style={{ gap: 9 }}>
            <span style={{ fontSize: 19 }} aria-hidden>{spinning ? '🎡' : '🎁'}</span>
            <div>
              <div className="small strong">Günün şansı</div>
              <div className="tiny">
                {state.spins[today] ? `Bugün +${state.spins[today]} kıvılcım kazandın.` : 'Günde bir kez çarkı çevir.'}
              </div>
            </div>
          </div>
          <Button
            variant="soft"
            disabled={Boolean(state.spins[today]) || spinning}
            onClick={() => {
              if (spinning) return;
              setSpinning(true);
              window.setTimeout(() => {
                const result = state.spinWheel();
                setSpinning(false);
                if (!result.ok) state.notify('Bugünkü şansını zaten kullandın.', 'soft');
              }, 900);
            }}
          >
            {state.spins[today] ? 'alındı' : spinning ? 'çevriliyor…' : 'Çevir'}
          </Button>
        </div>
      </Card>

      {risk && !isDone && (
        <Card tight className="card--glow" style={{ marginTop: 12, borderColor: 'rgba(252,211,77,.28)' }}>
          <div className="row" style={{ gap: 10 }}>
            <Timer size={18} color="var(--warn)" />
            <div className="grow">
              <div style={{ fontSize: '0.86rem', fontWeight: 650 }}>Serin bugün henüz güvende değil.</div>
              <div className="tiny">Küçük bir görev yeter. İstersen dondurma hakkınla serini koru.</div>
            </div>
          </div>
          <div className="row row--between" style={{ marginTop: 10, gap: 8 }}>
            <span className="tiny">Dondurma hakkın: {state.streak.freezes}</span>
            <Button
              variant="soft"
              disabled={state.streak.freezes <= 0}
              onClick={() => {
                const outcome = state.protectStreak();
                state.notify(outcome.message, outcome.ok ? 'success' : 'soft');
              }}
            >
              <ShieldCheck size={14} /> Dondurucu kullan
            </Button>
          </div>
        </Card>
      )}

      <div className="stats-row" style={{ marginTop: 14 }}>
        <Stat value={`${streak.current}`} label="günlük seri" />
        <Stat value={`${weekCompletions}`} label="bu hafta görev" />
        <Stat value={`${Object.keys(badges).length}`} label="rozet" />
      </div>

      <Card
        tight
        style={{ marginTop: 12 }}
        onClick={() => navigate('/ozet')}
        role="button"
        tabIndex={0}
      >
        <div className="row" style={{ gap: 10 }}>
          <span className="mission__icon" style={{ background: 'color-mix(in srgb, var(--good) 14%, transparent)' }}>
            <CalendarDays size={16} color="var(--good)" />
          </span>
          <div className="grow" style={{ minWidth: 0 }}>
            <div className="small strong" style={{ lineHeight: 1.4 }}>{weekSentence}</div>
            <div className="tiny" style={{ marginTop: 3 }}>Haftalık özet · aylık kart ve paylaşılabilir rapor</div>
          </div>
          <ChevronRight size={16} color="var(--muted)" />
        </div>
      </Card>

      <Card tight style={{ marginTop: 12 }}>
        <div className="row row--between" style={{ marginBottom: 8 }}>
          <div className="row" style={{ gap: 8 }}>
            <Target size={15} color="var(--good)" />
            <span className="small strong">Haftalık hedef</span>
          </div>
          <span className="tiny">{weekDone}/{state.weeklyGoal}</span>
        </div>
        <Progress value={weekDone / Math.max(1, state.weeklyGoal)} />
        <div className="row row--between" style={{ marginTop: 10 }}>
          <span className="tiny">
            {goalClaimed ? 'Bu haftanın ödülü alındı.' : goalDone ? 'Hedefe ulaştın, ödül seni bekliyor.' : `${state.weeklyGoal - weekDone} görev daha.`}
          </span>
          {goalDone && !goalClaimed ? (
            <Button
              variant="soft"
              onClick={() => {
                const result = state.claimWeeklyGoal();
                state.notify(result.ok ? `+${result.reward} kıvılcım` : 'Ödül alınamadı.', result.ok ? 'success' : 'soft');
              }}
            >
              Ödülü al
            </Button>
          ) : (
            <button
              type="button"
              className="btn btn--quiet"
              onClick={() => {
                const next = state.weeklyGoal >= 7 ? 3 : state.weeklyGoal + 1;
                state.setWeeklyGoal(next);
                state.notify(`Haftalık hedef: ${next} görev.`, 'soft');
              }}
            >
              Hedefi değiştir
            </button>
          )}
        </div>
      </Card>

      {(() => {
        const run = state.ritual && state.ritual.day === today ? state.ritual : null;
        const ritual = run ? RITUAL_BY_ID[run.id] : suggestedRitual(new Date().getHours());
        if (!ritual) return null;
        const claimed = state.ritualClaims.some((key) => key.startsWith(`${today}:`));
        const progress = run ? ritualProgress(run.steps) : null;
        return (
          <Card tight style={{ marginTop: 12 }} onClick={() => navigate('/ritual')} role="button" tabIndex={0}>
            <div className="row" style={{ gap: 10 }}>
              <span className="ritual-badge" style={{ background: `${ritual.accent}1f`, color: ritual.accent }} aria-hidden>
                {ritual.emoji}
              </span>
              <div className="grow" style={{ minWidth: 0 }}>
                <div className="row row--between">
                  <span className="small strong">{run ? 'Ritüel sürüyor' : claimed ? 'Bugünün ritüeli tamam' : 'Bugünün ritüeli'}</span>
                  <span className="tiny">{progress ? `${progress.done}/${progress.total}` : `~${ritual.minutes} dk`}</span>
                </div>
                <div className="tiny" style={{ marginTop: 2 }}>
                  {run ? ritual.name : claimed ? 'Yarın yeni bir sıra var.' : `${ritual.name} · ${ritual.desc}`}
                </div>
                {progress && <Progress value={progress.ratio} />}
              </div>
              <ChevronRight size={16} color="var(--muted)" />
            </div>
          </Card>
        );
      })()}

      <div className="row" style={{ gap: 8, marginTop: 12 }}>
        <button type="button" className="chip" style={{ flex: 1, justifyContent: 'center', minHeight: 40 }} onClick={() => navigate('/kesfet')}>
          <Search size={13} /> Keşfet
        </button>
        <button type="button" className="chip" style={{ flex: 1, justifyContent: 'center', minHeight: 40 }} onClick={() => navigate('/ritual')}>
          <Sprout size={13} /> Ritüel
        </button>
        <button type="button" className="chip" style={{ flex: 1, justifyContent: 'center', minHeight: 40 }} onClick={() => navigate('/arkadaslar')}>
          <Sparkles size={13} /> Arkadaş
        </button>
      </div>

      <Card tight style={{ marginTop: 12 }}>
        <div className="row" style={{ gap: 10, alignItems: 'flex-start' }}>
          <span style={{ fontSize: 20 }} aria-hidden>💬</span>
          <div className="grow">
            <div className="tiny" style={{ textTransform: 'uppercase', letterSpacing: '0.14em', color: 'var(--muted-2)', marginBottom: 3 }}>
              Günün cümlesi
            </div>
            <p className="small" style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: '0.98rem', lineHeight: 1.45 }}>
              “{quote.text}”
            </p>
            <div className="tiny" style={{ marginTop: 4 }}>— {quote.author}</div>
          </div>
        </div>
      </Card>

      <div className="row" style={{ gap: 8, marginTop: 12 }}>
        <button type="button" className="chip" style={{ flex: 1, justifyContent: 'center', minHeight: 40 }} onClick={() => navigate('/nefes')}>
          <Wind size={13} /> Nefes
        </button>
        <button type="button" className="chip" style={{ flex: 1, justifyContent: 'center', minHeight: 40 }} onClick={() => navigate('/yolculuk')}>
          <Compass size={13} /> Yolculuk
        </button>
        <button type="button" className="chip" style={{ flex: 1, justifyContent: 'center', minHeight: 40 }} onClick={() => navigate('/analiz')}>
          <BarChart3 size={13} /> Analiz
        </button>
      </div>

      <section style={{ marginTop: 22 }}>
        <SectionTitle title="Bugünün üç küçük adımı" action={<span className="tiny">{missions.filter((m) => m.claimed).length}/3</span>} />
        <Card tight>
          {DAILY_MISSIONS.map((mission) => {
            const m = missions.find((x) => x.id === mission.id)!;
            return (
              <button
                key={mission.id}
                type="button"
                className={`mission ${m.done ? 'mission--done' : ''} ${m.claimed ? 'mission--claimed' : ''}`}
                onClick={() => {
                  if (m.done && !m.claimed) claimMission(mission.id);
                  else if (!m.done) notify(mission.hint, 'soft');
                }}
              >
                <span className="mission__icon">{m.claimed ? '✓' : mission.icon}</span>
                <span className="grow">
                  <span style={{ display: 'block', fontSize: '0.88rem', fontWeight: 650 }}>{mission.label}</span>
                  <span className="tiny">{m.claimed ? 'Alındı' : m.done ? 'Ödülü al' : mission.hint}</span>
                </span>
                <span className="mission__reward">+{mission.reward}</span>
              </button>
            );
          })}
          <button
            type="button"
            className="btn btn--soft btn--block"
            style={{ marginTop: 10 }}
            disabled={missions.filter((m) => m.done).length < 3 || Boolean(state.meta?.bonusClaimed)}
            onClick={claimBonus}
          >
            {state.meta?.bonusClaimed ? 'Günlük bonus alındı' : '3/3 tamamla, bonus kutu kazan (+25)'}
          </button>
        </Card>
      </section>

      <section style={{ marginTop: 22 }}>
        <SectionTitle
          title="Haftanın meydan okuması"
          action={
            <button type="button" className="btn btn--quiet" onClick={() => navigate('/sosyal?sekme=meydan')}>
              Katıl <ChevronRight size={14} />
            </button>
          }
        />
        <Card tight glow>
          <div className="row row--between" style={{ marginBottom: 8 }}>
            <Chip tone="accent">{challenge.done ? 'Tamamlandı' : 'Bu hafta'}</Chip>
            <span className="tiny row" style={{ gap: 5 }}>
              <span className="dot dot--pulse" style={{ background: 'var(--good)' }} />
              {formatNumber(challenge.participants)} kişi
            </span>
          </div>
          <div className="h3" style={{ fontFamily: 'var(--font-display)', fontSize: '1.12rem' }}>{challenge.title}</div>
          <p className="tiny" style={{ margin: '4px 0 10px' }}>{challenge.description}</p>
          <Progress value={challenge.participants / challenge.target} />
        </Card>
      </section>

      <section style={{ marginTop: 22 }}>
        <Card tight>
          <div className="row" style={{ gap: 10, alignItems: 'flex-start' }}>
            <div className="mission__icon" style={{ background: 'color-mix(in srgb, var(--accent) 14%, transparent)' }}>
              <Users size={16} color="var(--accent)" />
            </div>
            <div className="grow" style={{ minWidth: 0 }}>
              <div className="small strong">{communitySentenceText}</div>
              <div className="tiny" style={{ marginTop: 3 }}>
                Anonim sayaç · isim yok, yorum yok, sıralama yok · {pulse?.live ? 'canlı' : 'örnek veri'}
              </div>
              <div className="row" style={{ gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
                {Object.entries(pulse?.byCategory ?? {})
                  .sort((a, b) => b[1] - a[1])
                  .slice(0, 3)
                  .map(([key, count]) => (
                    <span key={key} className="pill">
                      <span className="dot" style={{ background: CATEGORIES[key as keyof typeof CATEGORIES]?.color ?? 'var(--muted)' }} />
                      {CATEGORIES[key as keyof typeof CATEGORIES]?.short.toLocaleLowerCase('tr') ?? key} · {formatNumber(count)}
                    </span>
                  ))}
                {joinedCommunity && <Chip tone="live">sen de varsın</Chip>}
              </div>
            </div>
            <button type="button" className="btn btn--icon btn--ghost" onClick={() => navigate('/sosyal')} aria-label="Topluluk">
              <ArrowRight size={16} />
            </button>
          </div>
        </Card>
      </section>

      <div className="hr-glow" />
      <p className="tiny center-text" style={{ paddingBottom: 6 }}>
        En son {completions[0] ? relativeTimeTR(completions[0].at) : 'henüz'} bir görev tamamladın.
        <br />
        Fotoğrafların cihazında kalır; paylaşmak tamamen senin seçimin.
      </p>
      <div className="row center" style={{ gap: 8, flexWrap: 'wrap' }}>
        <button type="button" className="btn btn--quiet" onClick={() => navigate('/ozet')}>
          <Share2 size={14} /> Haftalık özet
        </button>
        <span className="tiny">·</span>
        <button type="button" className="btn btn--quiet" onClick={() => navigate('/ozet?donem=ay')}>
          <CalendarDays size={14} /> Aylık kart
        </button>
        <span className="tiny">·</span>
        <button type="button" className="btn btn--quiet" onClick={() => navigate('/muze')}>
          <Archive size={14} /> Müze
        </button>
      </div>
      <span className="tiny center-text" style={{ opacity: 0.5 }}>
        {FRAMES.length} çerçeve · {weeklyChallengeFor(new Date()).reward} kıvılcım ödül · {preferences.reduceMotion ? 'sakin mod açık' : 'animasyonlar açık'}
      </span>

      <Sheet open={rerollConfirm} onClose={() => setRerollConfirm(false)} title="Görevi değiştir" eyebrow="Değiştirme hakkı">
        <div className="stack gap-16">
          <p className="small muted" style={{ margin: 0 }}>
            Bugünkü ücretsiz değiştirme hakkını ({rights.limit}) kullandın. Yeni bir görev seçmek {rights.paidCost} kıvılcım.
            Değiştirmemek de tamamen sorun değil; kutu yarın da burada.
          </p>
          <div className="row" style={{ gap: 8 }}>
            <Chip>Serin: {state.streak.current} gün</Chip>
            <Chip tone="accent"><Sparkles size={12} /> {state.economy.sparks} kıvılcım</Chip>
          </div>
          <Button
            variant="primary"
            block
            disabled={!rights.canPaid}
            onClick={() => {
              const result = rerollTask();
              setRerollConfirm(false);
              notify(result.message, result.ok ? 'soft' : 'default');
            }}
          >
            {rights.canPaid ? `${rights.paidCost} kıvılcımla değiştir` : `${rights.paidCost - state.economy.sparks} kıvılcım daha gerekiyor`}
          </Button>
          <Button variant="ghost" block onClick={() => setRerollConfirm(false)}>Vazgeç</Button>
          <button type="button" className="btn btn--quiet" onClick={() => navigate('/premium')}>
            Kutucuk+ ile günde 3 ücretsiz değiştirme
          </button>
        </div>
      </Sheet>

      <Sheet
        open={inboxOpen}
        onClose={() => {
          setInboxOpen(false);
          state.markInboxRead();
        }}
        title="Bildirimler"
        eyebrow={unread ? `${unread} yeni` : 'hepsi okundu'}
      >
        {state.inbox.length === 0 ? (
          <div className="center" style={{ padding: '18px 0', flexDirection: 'column', gap: 8 }}>
            <span style={{ fontSize: 28 }}>🔔</span>
            <div className="small">Şimdilik sessiz.</div>
            <p className="tiny" style={{ margin: 0 }}>Yeni rozetler, seviyeler ve topluluk hedefleri burada görünecek.</p>
          </div>
        ) : (
          <div className="stack gap-10">
            {state.inbox.map((item) => (
              <div key={item.id} className={`inbox-item ${item.read ? '' : 'inbox-item--unread'}`}>
                <span className="inbox-item__icon" aria-hidden>
                  {item.kind === 'rozet' ? '🏅' : item.kind === 'seviye' ? '⬆️' : item.kind === 'meydan' ? '🔥' : item.kind === 'seri' ? '🕯️' : '🔔'}
                </span>
                <div className="grow">
                  <div className="inbox-item__title">{item.title}</div>
                  <div className="tiny">{item.body}</div>
                  <div className="tiny" style={{ opacity: 0.65, marginTop: 2 }}>{relativeTimeTR(item.at)}</div>
                </div>
                {!item.read && <span className="inbox-item__dot" aria-label="okunmadı" />}
              </div>
            ))}
            <div className="row" style={{ gap: 8 }}>
              <Button variant="soft" block onClick={() => state.markInboxRead()}>Tümünü okundu işaretle</Button>
              <Button
                variant="quiet"
                block
                onClick={() => {
                  state.clearInbox();
                  state.notify('Bildirimler temizlendi.', 'soft');
                }}
              >
                <Trash2 size={14} /> Temizle
              </Button>
            </div>
          </div>
        )}
      </Sheet>
    </div>
  );
}
