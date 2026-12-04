import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronRight, Clock, Crown, Image, Lock, Palette, Sparkles, Trophy } from 'lucide-react';
import { Postcard } from '../components/Postcard';
import { PostcardSheet } from '../components/PostcardSheet';
import { Button, Card, Chip, EmptyState, Progress, SectionTitle, ScreenHeader, Stat } from '../components/ui';
import { AVATARS, FRAMES, THEMES, THEME_BY_ID } from '../data/boxes';
import { BADGES } from '../data/badges';
import { MOODS } from '../data/moods';
import { SEASONS, activeSeason, seasonClaimKey } from '../data/seasons';
import { formatDateTR } from '../lib/date';
import { moodCounts } from '../engine/stats';
import { useGame } from '../store/useGame';
import type { Completion } from '../types';

/**
 * 0.15.0 · Kutucuk Müzesi.
 * Kartpostallar, rozetler, temalar ve sezonlar burada birikir; hiçbir şey
 * silinmez, hiçbir şey "kaçırılmış" sayılmaz.
 */
export function MuseumScreen() {
  const navigate = useNavigate();
  const state = useGame();
  const [activePostcard, setActivePostcard] = useState<Completion | null>(null);
  const season = activeSeason();
  const theme = THEME_BY_ID[state.inventory.equipped.theme] ?? THEMES[0];
  const frame = FRAMES.find((item) => item.id === state.inventory.equipped.frame) ?? FRAMES[0];
  const avatar = AVATARS.find((item) => item.id === state.inventory.equipped.avatar) ?? AVATARS[0];
  const earned = BADGES.filter((badge) => state.badges[badge.id]);
  const moods = useMemo(() => moodCounts(state.completions), [state.completions]);
  const mooded = Object.values(moods).reduce((sum, value) => sum + (value ?? 0), 0);
  const seasonKeys = state.seasonClaims;
  const ownedThemes = THEMES.filter((item) => state.inventory.owned.includes(item.id) || (item.price === 0 && !item.seasonal));
  const photos = state.completions.filter((item) => item.hasPhoto).length;
  const years = new Set(state.completions.map((item) => item.day.slice(0, 4))).size;

  const vitrin = useMemo(
    () =>
      [...state.completions]
        .sort((a, b) => Number(b.hasPhoto) - Number(a.hasPhoto) || (a.at < b.at ? 1 : -1))
        .slice(0, 6),
    [state.completions],
  );

  const claimSeason = () => {
    const result = state.claimSeasonalBox();
    state.notify(result.message, result.ok ? 'success' : 'soft');
  };

  return (
    <div className="screen screen--no-tabs">
      <ScreenHeader
        title="Kutucuk Müzesi"
        subtitle={`${state.completions.length} kartpostal · ${earned.length} rozet · ${ownedThemes.length} tema`}
        back={() => navigate('/profil')}
        right={<span className="pill pill--accent"><Sparkles size={14} /> {state.economy.sparks}</span>}
      />

      <Card glow style={{ padding: 20 }}>
        <div className="museum-hero">
          <div
            className="museum-vitrin"
            style={{ background: theme.boxGradient, borderColor: `${theme.accent}55` }}
            aria-hidden
          >
            <span className="museum-vitrin__ribbon" style={{ background: theme.ribbon }} />
            <span className="museum-vitrin__avatar" style={{ borderColor: theme.accent }}>{avatar.emoji}</span>
          </div>
          <div className="grow" style={{ minWidth: 0 }}>
            <div className="eyebrow">Vitrin</div>
            <div className="h3" style={{ marginTop: 2 }}>{theme.name}</div>
            <div className="tiny">{avatar.name} · {frame.name} çerçeve</div>
            <div className="row" style={{ gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
              <Chip tone="accent">{state.inventory.owned.length} eşya</Chip>
              <Chip>{photos} fotoğraflı</Chip>
              <Chip>{years || 1} yıl</Chip>
            </div>
          </div>
        </div>
        <Button variant="soft" block style={{ marginTop: 14 }} onClick={() => navigate('/magaza')}>
          <Palette size={15} /> Vitrini düzenle
        </Button>
      </Card>

      <div className="stats-row" style={{ marginTop: 12 }}>
        <Stat value={state.completions.length} label="kartpostal" />
        <Stat value={earned.length} label="rozet" />
        <Stat value={seasonKeys.length} label="sezon" />
      </div>

      <section style={{ marginTop: 20 }}>
        <SectionTitle
          title="Kartpostal vitrini"
          action={
            <button type="button" className="btn btn--quiet" onClick={() => navigate('/koleksiyon')}>
              Tümü <ChevronRight size={14} />
            </button>
          }
        />
        {vitrin.length ? (
          <div className="museum-grid">
            {vitrin.map((completion) => (
              <div key={completion.id} className="postcard-wrap">
                <Postcard completion={completion} frame={state.inventory.equipped.frame} onClick={() => setActivePostcard(completion)} />
              </div>
            ))}
          </div>
        ) : (
          <Card tight>
            <EmptyState
              icon={<Image size={22} />}
              title="Vitrin henüz boş"
              text="İlk görevini tamamladığında kartpostalın burada duracak. Acele yok."
            />
          </Card>
        )}
      </section>

      <section style={{ marginTop: 20 }}>
        <SectionTitle
          title="Rozet duvarı"
          action={
            <button type="button" className="btn btn--quiet" onClick={() => navigate('/rozetler')}>
              Tümü <ChevronRight size={14} />
            </button>
          }
        />
        <Card tight>
          <div className="museum-badges">
            {BADGES.map((badge) => {
              const has = Boolean(state.badges[badge.id]);
              return (
                <button
                  key={badge.id}
                  type="button"
                  className={`museum-badge ${has ? 'museum-badge--earned' : ''}`}
                  onClick={() => navigate('/rozetler')}
                  title={has ? `${badge.name} · ${badge.desc}` : badge.secret ? 'Gizli rozet' : `${badge.name} · ${badge.desc}`}
                  aria-label={has ? badge.name : badge.secret ? 'Gizli rozet' : `Kilitli: ${badge.name}`}
                >
                  <span aria-hidden>{badge.secret && !has ? '❔' : badge.icon}</span>
                  {!has && <span className="museum-badge__lock"><Lock size={9} /></span>}
                </button>
              );
            })}
          </div>
          <p className="tiny" style={{ margin: '10px 0 0' }}>
            {earned.length}/{BADGES.length} rozet açıldı. Kilitli rozetler bir eksiklik değil, henüz yolda olan küçük sürprizler.
          </p>
        </Card>
      </section>

      <section style={{ marginTop: 20 }}>
        <SectionTitle
          title="Tema koleksiyonu"
          action={
            <button type="button" className="btn btn--quiet" onClick={() => navigate('/magaza')}>
              Mağaza <ChevronRight size={14} />
            </button>
          }
        />
        <div className="scroll-x" style={{ gap: 8, paddingBottom: 4 }}>
          {THEMES.map((item) => {
            const owned = state.inventory.owned.includes(item.id) || (item.price === 0 && !item.seasonal);
            const equipped = state.inventory.equipped.theme === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`museum-theme ${equipped ? 'museum-theme--active' : ''}`}
                onClick={() => (owned ? state.equip('theme', item.id) : navigate('/magaza'))}
                aria-label={owned ? item.name : `${item.name}, kilitli`}
              >
                <span className="museum-theme__swatch" style={{ background: item.boxGradient }}>
                  <span style={{ background: item.ribbon }} />
                </span>
                <span className="tiny strong">{item.name}</span>
                <span className="tiny" style={{ opacity: 0.7 }}>
                  {equipped ? 'Kullanılıyor' : owned ? 'Sende' : item.seasonal ? 'Sezonluk' : `${item.price} ✦`}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section style={{ marginTop: 20 }}>
        <SectionTitle title="Sezon köşesi" action={<span className="tiny">{season ? `${season.name} açık` : 'sezonlar arası'}</span>} />
        <div className="stack gap-8">
          {SEASONS.map((item) => {
            const key = seasonClaimKey(item);
            const claimed = seasonKeys.includes(key);
            const isActive = season?.id === item.id;
            return (
              <Card key={item.id} tight className={isActive ? 'card--glow' : ''}>
                <div className="row" style={{ gap: 12 }}>
                  <span
                    className="museum-season__emoji"
                    style={{ background: item.soft, color: item.accent, borderColor: `${item.accent}44` }}
                    aria-hidden
                  >
                    {item.emoji}
                  </span>
                  <div className="grow" style={{ minWidth: 0 }}>
                    <div className="row" style={{ gap: 6 }}>
                      <span className="small strong">{item.name}</span>
                      {isActive && <Chip tone="live">şimdi</Chip>}
                      {claimed && <Chip>alındı</Chip>}
                    </div>
                    <div className="tiny" style={{ marginTop: 3 }}>{item.blurb}</div>
                  </div>
                  {isActive && !claimed ? (
                    <Button variant="soft" onClick={claimSeason}>
                      Kutuyu al
                    </Button>
                  ) : (
                    <span className="tiny" style={{ color: claimed ? 'var(--good)' : 'var(--muted-2)' }}>
                      {claimed ? '✓' : 'yakında'}
                    </span>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
        <p className="tiny" style={{ margin: '8px 0 0' }}>
          Sezon pencereleri yaklaşık takvimlere göre açılır; kaçırdığın bir sezon geri gelmese de müzede izi kalır.
        </p>
      </section>

      <section style={{ marginTop: 20 }}>
        <SectionTitle title="Duygu arşivi" action={<span className="tiny">{mooded ? `${mooded} işaret` : 'henüz boş'}</span>} />
        <Card tight>
          {mooded === 0 ? (
            <p className="tiny" style={{ margin: 0 }}>
              Görev sonrası “nasıl hissettin?” sorusunu yanıtladıkça burada gerçek bir duygu haritan birikir.
            </p>
          ) : (
            <div className="stack gap-8">
              {MOODS.map((mood) => {
                const count = moods[mood.id] ?? 0;
                if (!count) return null;
                return (
                  <div key={mood.id} className="row" style={{ gap: 8 }}>
                    <span className="tiny" style={{ width: 112 }}>{mood.emoji} {mood.label}</span>
                    <div className="grow"><Progress value={count / mooded} soft /></div>
                    <span className="tiny mono" style={{ width: 20, textAlign: 'right' }}>{count}</span>
                  </div>
                );
              })}
            </div>
          )}
          <div className="row" style={{ gap: 8, marginTop: 12 }}>
            <button type="button" className="chip" style={{ flex: 1, justifyContent: 'center', minHeight: 36 }} onClick={() => navigate('/gunluk')}>
              <Clock size={13} /> {state.journal.length} günlük
            </button>
            <button type="button" className="chip" style={{ flex: 1, justifyContent: 'center', minHeight: 36 }} onClick={() => navigate('/anilar')}>
              <Trophy size={13} /> Anılar
            </button>
            <button type="button" className="chip" style={{ flex: 1, justifyContent: 'center', minHeight: 36 }} onClick={() => navigate('/premium')}>
              <Crown size={13} /> Kutucuk+
            </button>
          </div>
        </Card>
      </section>

      <p className="tiny center-text" style={{ marginTop: 16, opacity: 0.7 }}>
        Müze yalnızca bu cihazda durur. Fotoğraflar ve notlar yüklenmez; dilediğin zaman yedekleyebilirsin.
      </p>

      <PostcardSheet
        completion={activePostcard}
        frame={state.inventory.equipped.frame}
        onClose={() => setActivePostcard(null)}
      />

      {state.completions.length > 0 && (
        <span className="tiny center-text" style={{ marginTop: 10, opacity: 0.55 }}>
          Son kartpostal: {formatDateTR(state.completions[0].day)}
        </span>
      )}
    </div>
  );
}
