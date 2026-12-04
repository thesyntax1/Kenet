import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  ChevronRight,
  Clock,
  Compass,
  Flame,
  Heart,
  Lock,
  Palette,
  Sprout,
  Wind,
} from 'lucide-react';
import { Button, Card, Chip, Progress, ScreenHeader, SectionTitle } from '../components/ui';
import { PATHS, PATH_BY_ID, pathProgress, type PathDef, type PathIcon } from '../data/paths';
import { getTask, taskTimeLabel } from '../data/tasks';
import { formatDateTR } from '../lib/date';
import { useGame } from '../store/useGame';
import type { PathRun } from '../types';

const ICONS: Record<PathIcon, typeof Compass> = {
  compass: Compass,
  flame: Flame,
  wind: Wind,
  sprout: Sprout,
  palette: Palette,
  heart: Heart,
};

function PathMark({ path, size = 44 }: { path: PathDef; size?: number }) {
  const Icon = ICONS[path.icon] ?? Compass;
  return (
    <span
      className="path-mark"
      style={{ width: size, height: size, background: `${path.accent}1f`, borderColor: `${path.accent}55`, color: path.accent }}
      aria-hidden
    >
      <Icon size={Math.round(size * 0.46)} />
    </span>
  );
}

function progressLabel(run: PathRun | null, path: PathDef): string {
  if (!run) return `${path.days.length} gün`;
  return `${run.completed.length}/${path.days.length} gün`;
}

export function PathsScreen() {
  const navigate = useNavigate();
  const state = useGame();
  const active = state.paths?.active ?? null;
  const activePath = active ? PATH_BY_ID[active.pathId] : null;
  const history = state.paths?.history ?? [];

  const open = (path: PathDef) => {
    if (active && active.pathId !== path.id) {
      state.notify('Önce devam eden yolu tamamla ya da bırak.', 'soft');
      return;
    }
    if (!active) {
      const outcome = state.startPath(path.id);
      state.notify(outcome.message, outcome.ok ? 'success' : 'soft');
      if (!outcome.ok) return;
    }
    navigate(`/yol/${path.id}`);
  };

  return (
    <div className="screen screen--no-tabs paths-screen">
      <ScreenHeader
        title="Yollar"
        subtitle="Tek bir görevden fazlası"
        back={() => navigate('/')}
        right={<Chip><Compass size={11} /> {PATHS.length} yol</Chip>}
      />

      {activePath && active ? (
        <Card glow className="path-hero" style={{ borderColor: `${activePath.accent}55` }}>
          <div className="row" style={{ gap: 12, alignItems: 'flex-start' }}>
            <PathMark path={activePath} size={50} />
            <div className="grow" style={{ minWidth: 0 }}>
              <div className="eyebrow">Devam eden yol</div>
              <h2 className="h2" style={{ marginTop: 3 }}>{activePath.name}</h2>
              <div className="tiny">{activePath.tagline}</div>
            </div>
            <Chip tone="accent">{progressLabel(active, activePath)}</Chip>
          </div>
          <div style={{ marginTop: 14 }}>
            <div className="row row--between" style={{ marginBottom: 6 }}>
              <span className="tiny">Sıradaki adım</span>
              <span className="tiny">{Math.round(pathProgress(active.completed.length, activePath.days.length) * 100)}%</span>
            </div>
            <Progress value={pathProgress(active.completed.length, activePath.days.length)} />
            <div className="path-hero__next">
              <span className="path-hero__number">{String(active.completed.length + 1).padStart(2, '0')}</span>
              <div className="grow">
                <div className="small strong">{activePath.days[active.completed.length]?.title}</div>
                <div className="tiny">{activePath.days[active.completed.length]?.reflection}</div>
              </div>
              <ArrowRight size={16} color="var(--muted-2)" />
            </div>
            <Button variant="primary" block onClick={() => navigate(`/yol/${activePath.id}`)}>
              Devam et <ArrowRight size={16} />
            </Button>
          </div>
        </Card>
      ) : (
        <Card className="paths-intro">
          <div className="eyebrow">Yeni bir alışkanlık</div>
          <h2 className="h2" style={{ margin: '6px 0 6px' }}>Yedi gün, on dört gün, bir yön.</h2>
          <p className="small muted" style={{ margin: 0 }}>
            Yollar, tek tek görevlerin arasına bir sıra koyar. Her gün bir görev ve iki dakikalık bir not
            yeter. Sıra zorunlu değil; kaldığın yerden devam edersin.
          </p>
        </Card>
      )}

      <SectionTitle title="Tüm yollar" action={<span className="tiny">kendi hızında</span>} />
      <div className="path-list">
        {PATHS.map((path) => {
          const isActive = active?.pathId === path.id;
          const matches = history.filter((run) => run.pathId === path.id);
          const done = matches.length ? matches[matches.length - 1] : null;
          const blocked = Boolean(active && !isActive);
          return (
            <Card key={path.id} className={`path-card ${isActive ? 'path-card--active' : ''}`}>
              <div className="row" style={{ gap: 11, alignItems: 'flex-start' }}>
                <PathMark path={path} />
                <div className="grow" style={{ minWidth: 0 }}>
                  <div className="row row--between" style={{ gap: 8 }}>
                    <div className="path-card__title">{path.name}</div>
                    {done ? <Chip tone="soft"><Check size={10} /> bitti</Chip> : <span className="tiny">{path.days.length} gün</span>}
                  </div>
                  <div className="tiny" style={{ marginTop: 2 }}>{path.tagline}</div>
                  <p className="path-card__desc">{path.description}</p>
                  <div className="row" style={{ gap: 6, marginTop: 8 }}>
                    {isActive && <Chip tone="accent">devam ediyor</Chip>}
                    <span className="tiny">{path.days[0]?.title} ile başlar</span>
                  </div>
                </div>
              </div>
              <div className="row" style={{ marginTop: 11 }}>
                <Button
                  variant={isActive ? 'primary' : 'soft'}
                  block
                  disabled={blocked}
                  onClick={() => open(path)}
                >
                  {isActive ? 'Devam et' : done ? 'Yeniden başla' : 'Yola başla'}
                  <ArrowRight size={15} />
                </Button>
              </div>
            </Card>
          );
        })}
      </div>

      <p className="legal">
        Yollar bir terapi ya da tedavi değil; kendi ritmini tanımak için küçük bir sıra. Bir günü kaçırırsan
        seri bozulmaz, ceza yok. İstediğin zaman bırakabilirsin.
      </p>
    </div>
  );
}

export function PathDetailScreen() {
  const navigate = useNavigate();
  const { id } = useParams();
  const state = useGame();
  const path = id ? PATH_BY_ID[id] : null;
  const [note, setNote] = useState('');
  const [confirmLeave, setConfirmLeave] = useState(false);

  const active = state.paths?.active ?? null;
  const activeHere = active && path && active.pathId === path.id ? active : null;
  const history = state.paths?.history ?? [];
  const matches = path ? history.filter((run) => run.pathId === path.id) : [];
  const finished = matches.length ? matches[matches.length - 1] : null;
  const run: PathRun | null = activeHere ?? finished;
  const done = run?.completed.length ?? 0;
  const current = activeHere && path ? path.days[done] ?? null : null;
  const task = current ? getTask(current.taskId) : null;
  const progress = path ? pathProgress(done, path.days.length) : 0;

  const start = () => {
    if (!path) return;
    const outcome = state.startPath(path.id);
    state.notify(outcome.message, outcome.ok ? 'success' : 'soft');
  };

  const complete = () => {
    if (!path) return;
    const outcome = state.completePathStep(done, note);
    state.notify(outcome.message, outcome.ok ? 'success' : 'soft');
    if (outcome.ok) setNote('');
  };

  const rows = useMemo(() => (path ? path.days.map((day, index) => ({ day, index })) : []), [path]);

  if (!path) {
    return (
      <div className="screen screen--no-tabs">
        <ScreenHeader title="Yol bulunamadı" back={() => navigate('/yollar')} />
        <Card tight>
          <p className="small muted">Bu yol artık yok. Yollar ekranından yeni bir tane seçebilirsin.</p>
          <Button variant="soft" block onClick={() => navigate('/yollar')}>Yollara dön</Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="screen screen--no-tabs path-detail">
      <ScreenHeader
        title={path.name}
        subtitle={`${path.days.length} gün · kendi hızında`}
        back={() => navigate('/yollar')}
        right={<PathMark path={path} size={36} />}
      />

      <Card glow className="path-detail__hero" style={{ borderColor: `${path.accent}55` }}>
        <div className="row" style={{ gap: 11 }}>
          <PathMark path={path} size={46} />
          <div className="grow">
            <div className="eyebrow">Yol</div>
            <div className="h3" style={{ marginTop: 2 }}>{path.tagline}</div>
          </div>
          <Chip tone={activeHere ? 'accent' : 'soft'}>
            {activeHere ? 'devam' : finished ? 'bitti' : 'hazır'}
          </Chip>
        </div>
        <div style={{ marginTop: 14 }}>
          <div className="row row--between" style={{ marginBottom: 6 }}>
            <span className="tiny">{done}/{path.days.length} adım</span>
            <span className="tiny">her adım +15 kıvılcım · bitiş +100</span>
          </div>
          <Progress value={progress} tall />
        </div>
        {!active && !finished && (
          <Button variant="primary" block style={{ marginTop: 14 }} onClick={start}>
            Bu yola başla <ArrowRight size={16} />
          </Button>
        )}
        {!activeHere && active && (
          <p className="tiny" style={{ margin: '12px 0 0' }}>
            Şu an başka bir yol devam ediyor. Önce onu bitir ya da bırak.
          </p>
        )}
        {finished && !activeHere && (
          <Button variant="soft" block style={{ marginTop: 14 }} onClick={start}>
            Yolu yeniden başlat <ArrowRight size={16} />
          </Button>
        )}
      </Card>

      {current && activeHere && (
        <Card className="path-step path-step--current">
          <div className="row row--between" style={{ alignItems: 'flex-start' }}>
            <div className="row" style={{ gap: 10 }}>
              <span className="path-step__index" style={{ background: `${path.accent}1f`, color: path.accent }}>
                {String(done + 1).padStart(2, '0')}
              </span>
              <div>
                <div className="eyebrow">Bugünün adımı</div>
                <h2 className="h2" style={{ margin: '2px 0 0' }}>{current.title}</h2>
              </div>
            </div>
            <span className="path-step__time"><Clock size={12} /> {current.minutes} dk</span>
          </div>
          <p className="path-step__prompt">{current.prompt}</p>

          {task && (
            <div className="path-task">
              <div className="path-task__label">Eşlik eden görev</div>
              <div className="path-task__text">{task.text}</div>
              <div className="row row--between" style={{ marginTop: 8, gap: 8 }}>
                <span className="tiny">{taskTimeLabel(task)} · {task.difficulty <= 2 ? 'kolay' : task.difficulty === 3 ? 'dengeli' : 'cesur'}</span>
                <button
                  type="button"
                  className="btn btn--quiet"
                  onClick={() => navigate(`/kesfet?q=${encodeURIComponent(task.text)}`)}
                >
                  Keşfet'te aç <ChevronRight size={13} />
                </button>
              </div>
            </div>
          )}

          <div className="field" style={{ marginTop: 13 }}>
            <span className="label">İki dakikalık not</span>
            <textarea
              className="textarea"
              value={note}
              maxLength={500}
              placeholder={current.reflection}
              onChange={(event) => setNote(event.target.value)}
              style={{ minHeight: 76 }}
            />
          </div>
          <Button variant="primary" block style={{ marginTop: 10 }} onClick={complete}>
            <Check size={16} /> Adımı tamamla
          </Button>
          <p className="tiny" style={{ margin: '8px 0 0' }}>
            Görevi bugün yapamadıysan da adımı işaretleyebilirsin. Yol bir kontrol listesi değil.
          </p>
        </Card>
      )}

      {finished && !activeHere && (
        <Card className="path-finished">
          <Chip tone="soft"><Check size={12} /> Tamamlandı</Chip>
          <h2 className="h2" style={{ margin: '10px 0 6px' }}>Yol bitti. İz kaldı.</h2>
          <p className="small muted" style={{ margin: 0 }}>
            {finished.completed.length} adım, {finished.completed.filter((step) => step.note?.trim()).length} not.
            İstersen aynı yolu yeniden başlatabilir ya da başka bir yola geçebilirsin.
          </p>
        </Card>
      )}

      <SectionTitle
        title="Yol haritası"
        action={activeHere ? (
          <button
            type="button"
            className="btn btn--quiet"
            onClick={() => {
              if (confirmLeave) {
                state.leavePath();
                setConfirmLeave(false);
              } else {
                setConfirmLeave(true);
              }
            }}
          >
            {confirmLeave ? 'Emin misin? Bırak' : 'Yolu bırak'}
          </button>
        ) : undefined}
      />

      <div className="path-timeline">
        {rows.map(({ day, index }) => {
          const record = run?.completed.find((step) => step.step === index);
          const isDone = Boolean(record);
          const isCurrent = Boolean(activeHere && index === done);
          const locked = !isDone && !isCurrent;
          return (
            <div key={`${path.id}-${index}`} className={`path-row ${isDone ? 'path-row--done' : ''} ${isCurrent ? 'path-row--current' : ''}`}>
              <span className="path-row__dot">
                {isDone ? <Check size={12} /> : locked ? <Lock size={11} /> : index + 1}
              </span>
              <div className="grow">
                <div className="path-row__title">{day.title}</div>
                <div className="tiny">
                  {record ? `${formatDateTR(record.day)}${record.note ? ` · ${record.note}` : ''}` : isCurrent ? `${day.minutes} dk · şimdi` : `${index + 1}. gün`}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
