import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { CalendarPlus, Clock, Compass, Search, Shuffle, Sparkles, Star } from 'lucide-react';
import { Button, Card, Chip, EmptyState, ScreenHeader, Segmented, Sheet } from '../components/ui';
import { SuggestionSpotlight } from '../components/SuggestionSpotlight';
import {
  CATEGORIES,
  CATEGORY_ORDER,
  CATEGORY_EMOJI,
  SUBCATEGORY_LABELS,
  TASKS,
  difficultyLabel,
  getTask,
  isMicroTask,
  isSecretTask,
  taskTimeLabel,
} from '../data/tasks';
import { dayKey } from '../lib/date';
import { activeSeason, seasonOfTaskFlags } from '../data/seasons';
import { useGame } from '../store/useGame';
import type { CategoryId, DurationBucket, Task } from '../types';

type DurationFilter = 'hepsi' | DurationBucket | 'mikro';

export function ExploreScreen() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const state = useGame();
  const [query, setQuery] = useState(searchParams.get('q') ?? '');
  const [category, setCategory] = useState<CategoryId | 'hepsi'>('hepsi');
  const [duration, setDuration] = useState<DurationFilter>('hepsi');
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [picked, setPicked] = useState<Task | null>(null);
  const today = dayKey();
  const day = state.days[today];
  const dayDone = day?.status === 'tamamlandi' || day?.status === 'kismen';

  const season = activeSeason();
  const results = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase('tr');
    return TASKS.filter((task) => {
      // Gizli kutu görevleri ve aktif olmayan sezon görevleri keşfette görünmez.
      if (isSecretTask(task)) return false;
      const taskSeason = seasonOfTaskFlags(task.flags);
      if (taskSeason && taskSeason !== season?.id) return false;
      if (category !== 'hepsi' && task.category !== category) return false;
      if (duration === 'mikro' && !isMicroTask(task)) return false;
      if (duration !== 'hepsi' && duration !== 'mikro' && task.duration !== duration) return false;
      if (onlyFavorites && !state.favorites.includes(task.id)) return false;
      if (!needle) return true;
      const haystack = `${task.text} ${SUBCATEGORY_LABELS[task.sub] ?? ''} ${CATEGORIES[task.category].name}`.toLocaleLowerCase('tr');
      return haystack.includes(needle);
    }).sort((a, b) => {
      const favA = state.favorites.includes(a.id) ? 0 : 1;
      const favB = state.favorites.includes(b.id) ? 0 : 1;
      if (favA !== favB) return favA - favB;
      return a.difficulty - b.difficulty;
    });
  }, [query, category, duration, onlyFavorites, state.favorites, season?.id]);

  const visible = results.slice(0, 80);

  const choose = (task: Task) => {
    const outcome = state.chooseTask(task.id);
    state.notify(outcome.message, outcome.ok ? 'success' : 'soft');
    if (outcome.ok) {
      setPicked(null);
      navigate('/gorev');
    }
  };

  const lucky = () => {
    if (!visible.length) return;
    const task = visible[Math.floor(Math.random() * visible.length)];
    setPicked(task);
  };

  return (
    <div className="screen screen--no-tabs">
      <ScreenHeader
        title="Keşfet"
        subtitle={`${TASKS.length} görev · bugünün kutusunu sen seç`}
        back={() => navigate('/profil')}
        right={
          <button type="button" className="btn btn--icon btn--ghost" onClick={lucky} aria-label="Şansıma görev seç">
            <Shuffle size={17} />
          </button>
        }
      />

      <Card tight>
        <div className="row" style={{ gap: 8 }}>
          <Search size={16} color="var(--muted)" style={{ flex: 'none' }} />
          <input
            className="input"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Ne yapmak istersin? (ör. yürüyüş, mektup)"
            aria-label="Görev ara"
            style={{ background: 'transparent', border: 'none', padding: 0 }}
          />
          {query && (
            <button type="button" className="btn btn--quiet" onClick={() => setQuery('')}>
              temizle
            </button>
          )}
        </div>
      </Card>

      <div className="explore-filters" role="group" aria-label="Kategori filtresi">
        <button
          type="button"
          className={`chip ${category === 'hepsi' ? 'chip--accent' : ''}`}
          aria-pressed={category === 'hepsi'}
          onClick={() => setCategory('hepsi')}
        >
          Tümü
        </button>
        {CATEGORY_ORDER.map((id) => {
          const meta = CATEGORIES[id];
          const active = category === id;
          return (
            <button
              key={id}
              type="button"
              className={`chip ${active ? 'chip--accent' : ''}`}
              aria-pressed={active}
              onClick={() => setCategory(active ? 'hepsi' : id)}
            >
              <span className="dot" style={{ background: meta.color }} /> {meta.name}
            </button>
          );
        })}
      </div>

      <div style={{ marginTop: 10 }}>
        <Segmented
          value={duration}
          onChange={setDuration}
          label="Süre filtresi"
          items={[
            { id: 'hepsi', label: 'Her süre' },
            { id: 'mikro', label: '1 dk' },
            { id: 'kisa', label: 'Kısa' },
            { id: 'orta', label: 'Orta' },
            { id: 'uzun', label: 'Uzun' },
          ]}
        />
      </div>

      <div className="row row--between" style={{ marginTop: 12, gap: 8 }}>
        <button
          type="button"
          className={`chip ${onlyFavorites ? 'chip--accent' : ''}`}
          aria-pressed={onlyFavorites}
          onClick={() => setOnlyFavorites((value) => !value)}
        >
          <Star size={12} /> Yalnızca favorilerim
        </button>
        <span className="tiny">{results.length} görev</span>
      </div>

      {dayDone && (
        <Card tight style={{ marginTop: 10 }}>
          <div className="row" style={{ gap: 9 }}>
            <Sparkles size={15} color="var(--good)" />
            <p className="tiny" style={{ margin: 0 }}>
              Bugünün görevini tamamladın. Yine de bakabilirsin; seçtiğin görev yarın için ilham olur.
            </p>
          </div>
        </Card>
      )}

      {visible.length === 0 ? (
        <div style={{ marginTop: 18 }}>
          <EmptyState
            icon="🔍"
            title="Bu filtreyle görev yok"
            text="Aramayı kısaltmayı ya da kategori filtresini kaldırmayı dene."
          />
        </div>
      ) : (
        <div className="stack gap-8" style={{ marginTop: 12 }}>
          {visible.map((task) => {
            const meta = CATEGORIES[task.category];
            const favorite = state.favorites.includes(task.id);
            const isToday = day?.taskId === task.id;
            return (
              <Card key={task.id} tight className="explore-card">
                <div className="explore-card__row">
                  <span
                    className="explore-dot"
                    style={{ background: meta.soft, color: meta.color }}
                    aria-hidden
                  >
                    {CATEGORY_EMOJI[task.category]}
                  </span>
                  <div className="grow" style={{ minWidth: 0 }}>
                    <div className="explore-card__title">{task.text}</div>
                    <div className="explore-card__meta">
                      <span className="explore-cat" style={{ color: meta.color }}>{meta.name}</span>
                      <span className="row" style={{ gap: 3 }}><Clock size={11} /> {taskTimeLabel(task)}</span>
                      <span>{difficultyLabel(task.difficulty)}</span>
                      {isToday && <Chip tone="live">bugün</Chip>}
                    </div>
                  </div>
                  <div className="explore-card__actions">
                    <button
                      type="button"
                      className={`explore-star ${favorite ? 'explore-star--on' : ''}`}
                      aria-label={favorite ? 'Favorilerden çıkar' : 'Favorilere ekle'}
                      aria-pressed={favorite}
                      onClick={() => {
                        const added = state.toggleFavorite(task.id);
                        state.notify(added ? 'Favorilere eklendi.' : 'Favorilerden çıkarıldı.', 'soft');
                      }}
                    >
                      <Star size={15} fill={favorite ? 'var(--accent)' : 'none'} color={favorite ? 'var(--accent)' : 'currentColor'} />
                    </button>
                    <button
                      type="button"
                      className="explore-add"
                      onClick={() => setPicked(task)}
                      disabled={dayDone && !isToday}
                    >
                      <CalendarPlus size={14} /> Bugüne al
                    </button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <SuggestionSpotlight />

      <Card tight style={{ marginTop: 18 }}>
        <div className="row" style={{ gap: 9 }}>
          <Compass size={15} color="var(--accent)" />
          <div className="tiny grow">
            Seçtiğin görev bugünün kutusuna yerleşir. Kutu zaten açıldıysa yalnızca görevi değiştirir; serin bozulmaz.
          </div>
        </div>
      </Card>

      <Sheet open={Boolean(picked)} onClose={() => setPicked(null)} title="Bugünün görevi olsun mu?" eyebrow="Keşfet">
        {picked && (
          <div className="stack gap-12">
            <div className="row" style={{ gap: 10 }}>
              <span className="explore-dot" style={{ background: CATEGORIES[picked.category].soft, color: CATEGORIES[picked.category].color }} aria-hidden>
                {CATEGORY_EMOJI[picked.category]}
              </span>
              <div className="grow">
                <div className="small strong" style={{ lineHeight: 1.4 }}>{picked.text}</div>
                <div className="tiny" style={{ marginTop: 3 }}>
                  {CATEGORIES[picked.category].name} · {taskTimeLabel(picked)} · {difficultyLabel(picked.difficulty)}
                </div>
              </div>
            </div>
            <Button variant="primary" block onClick={() => choose(picked)}>
              <CalendarPlus size={16} /> Evet, bugün bunu yapayım
            </Button>
            <Button
              variant="quiet"
              block
              onClick={() => {
                const added = state.toggleFavorite(picked.id);
                state.notify(added ? 'Favorilere eklendi.' : 'Favorilerden çıkarıldı.', 'soft');
              }}
            >
              <Star size={15} /> {state.favorites.includes(picked.id) ? 'Favorilerden çıkar' : 'Favorilere ekle'}
            </Button>
            <Button variant="ghost" block onClick={() => setPicked(null)}>Vazgeç</Button>
          </div>
        )}
      </Sheet>
    </div>
  );
}
