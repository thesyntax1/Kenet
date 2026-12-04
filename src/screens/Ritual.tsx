import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Flame, Hourglass, Play, Sparkles, X } from 'lucide-react';
import { Button, Card, Chip, Progress, ScreenHeader, SectionTitle, Stat } from '../components/ui';
import { RITUALS, RITUAL_BY_ID, ritualSteps, suggestedRitual } from '../data/rituals';
import { CATEGORIES, getTask } from '../data/tasks';
import { dayKey } from '../lib/date';
import { ritualProgress } from '../engine/rhythm';
import { useGame } from '../store/useGame';
import type { RitualDef } from '../data/rituals';

function minutesSince(iso: string): number {
  return Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
}

export function RitualScreen() {
  const navigate = useNavigate();
  const state = useGame();
  const today = dayKey();
  const run = state.ritual && state.ritual.day === today ? state.ritual : null;
  const active = run ? RITUAL_BY_ID[run.id] : null;
  const progress = run ? ritualProgress(run.steps) : null;
  const claimedToday = state.ritualClaims.some((key) => key.startsWith(`${today}:`));
  const suggested = useMemo(() => suggestedRitual(new Date().getHours()), []);

  const recentIds = useMemo(() => {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - 3);
    const from = cutoff.toISOString().slice(0, 10);
    return state.completions.filter((c) => c.day >= from).map((c) => c.taskId);
  }, [state.completions]);

  const stepsFor = (ritual: RitualDef) => ritualSteps(ritual, today, recentIds);
  const completedRuns = state.ritualClaims.length;

  const start = (ritual: RitualDef) => {
    const steps = stepsFor(ritual);
    const outcome = state.startRitual(ritual.id, steps.map((task) => task.id));
    state.notify(outcome.message, outcome.ok ? 'success' : 'soft');
  };

  const renderSteps = (ritual: RitualDef) => (
    <div className="ritual-steps">
      {stepsFor(ritual).map((task, index) => (
        <div key={task.id} className="ritual-step ritual-step--preview">
          <span className="ritual-step__index">{index + 1}</span>
          <span className="grow small">{task.text}</span>
          <span className="tiny">{CATEGORIES[task.category].short}</span>
        </div>
      ))}
    </div>
  );

  return (
    <div className="screen screen--no-tabs">
      <ScreenHeader
        title="Ritüel"
        subtitle="Üç küçük adım, tek bir sıra"
        back={() => navigate('/profil')}
        right={<Chip tone={claimedToday ? 'live' : 'accent'}><Sparkles size={11} /> {completedRuns}</Chip>}
      />

      <div className="stats-row" style={{ marginBottom: 14 }}>
        <Stat value={completedRuns} label="tamamlanan ritüel" />
        <Stat value={RITUALS.length} label="hazır ritüel" />
        <Stat value={claimedToday ? 'alındı' : 'hazır'} label="bugünkü ödül" />
      </div>

      {run && active && progress ? (
        <Card glow style={{ padding: 18 }}>
          <div className="row row--between" style={{ marginBottom: 6 }}>
            <div className="row" style={{ gap: 10 }}>
              <span style={{ fontSize: 26 }} aria-hidden>{active.emoji}</span>
              <div>
                <div className="eyebrow">sürüyor</div>
                <div className="h3" style={{ marginTop: 2 }}>{active.name}</div>
              </div>
            </div>
            <Chip tone="accent">
              <Hourglass size={11} /> {minutesSince(run.startedAt)} dk
            </Chip>
          </div>
          <div className="row row--between" style={{ marginBottom: 6 }}>
            <span className="tiny">{progress.done}/{progress.total} adım</span>
            <span className="tiny">+{active.reward} kıvılcım</span>
          </div>
          <Progress value={progress.ratio} tall />

          <div className="ritual-steps" style={{ marginTop: 14 }}>
            {run.steps.map((step, index) => {
              const task = getTask(step.taskId);
              if (!task) return null;
              return (
                <button
                  key={step.taskId}
                  type="button"
                  className={`ritual-step ${step.done ? 'ritual-step--done' : ''}`}
                  aria-pressed={step.done}
                  onClick={() => state.toggleRitualStep(step.taskId)}
                >
                  <span className="ritual-step__index">{step.done ? <Check size={13} /> : index + 1}</span>
                  <span className="grow small" style={{ textAlign: 'left' }}>{task.text}</span>
                  <span className="tiny">{CATEGORIES[task.category].short}</span>
                </button>
              );
            })}
          </div>

          <div className="row" style={{ gap: 8, marginTop: 14 }}>
            <Button
              variant={progress.complete ? 'primary' : 'soft'}
              block
              disabled={!progress.complete || claimedToday}
              onClick={() => {
                const outcome = state.finishRitual();
                state.notify(outcome.message, outcome.ok ? 'success' : 'soft');
              }}
            >
              <Sparkles size={15} /> {claimedToday ? 'Bugünkü ödül alındı' : progress.complete ? `Ritüeli bitir (+${active.reward})` : 'Adımları işaretle'}
            </Button>
            <Button
              variant="quiet"
              onClick={() => {
                state.cancelRitual();
                state.notify('Ritüel bırakıldı.', 'soft');
              }}
              aria-label="Ritüeli bırak"
            >
              <X size={15} />
            </Button>
          </div>
          <p className="tiny" style={{ margin: '10px 0 0' }}>
            Adımlar bugünün görevinden bağımsız. İstersen bugünkü kutunu da ayrıca açabilirsin.
          </p>
        </Card>
      ) : claimedToday ? (
        <Card glow style={{ padding: 18 }}>
          <div className="row" style={{ gap: 10 }}>
            <span style={{ fontSize: 26 }} aria-hidden>🌱</span>
            <div className="grow">
              <div className="h3" style={{ margin: 0 }}>Bugünün ritüeli tamam</div>
              <p className="tiny" style={{ margin: '4px 0 0' }}>
                Yarın yeni bir sıra seni bekliyor. İstersen başka bir ritüele göz atabilirsin.
              </p>
            </div>
          </div>
        </Card>
      ) : (
        <Card glow style={{ padding: 18 }}>
          <div className="row row--between" style={{ marginBottom: 4 }}>
            <div className="eyebrow">bugün için öneri</div>
            <span className="tiny">{suggested.timeHint}</span>
          </div>
          <div className="row" style={{ gap: 10, marginTop: 4 }}>
            <span style={{ fontSize: 30 }} aria-hidden>{suggested.emoji}</span>
            <div className="grow">
              <div className="h3" style={{ margin: 0, fontSize: '1.16rem' }}>{suggested.name}</div>
              <p className="tiny" style={{ margin: '3px 0 0' }}>{suggested.desc}</p>
            </div>
          </div>
          {renderSteps(suggested)}
          <Button variant="primary" block style={{ marginTop: 12 }} onClick={() => start(suggested)}>
            <Play size={15} /> Ritüeli başlat
          </Button>
        </Card>
      )}

      <section style={{ marginTop: 22 }}>
        <SectionTitle title="Diğer ritüeller" action={<span className="tiny">üçer adım</span>} />
        <div className="stack gap-8">
          {RITUALS.filter((ritual) => ritual.id !== suggested.id).map((ritual) => {
            const done = state.ritualClaims.filter((key) => key.endsWith(`:${ritual.id}`)).length;
            return (
              <Card key={ritual.id} tight>
                <div className="row" style={{ gap: 10, alignItems: 'flex-start' }}>
                  <span className="ritual-badge" style={{ background: `${ritual.accent}1f`, color: ritual.accent }} aria-hidden>
                    {ritual.emoji}
                  </span>
                  <div className="grow">
                    <div className="small strong">{ritual.name}</div>
                    <div className="tiny">{ritual.desc}</div>
                    <div className="row" style={{ gap: 6, marginTop: 5, flexWrap: 'wrap' }}>
                      <Chip tone="soft">~{ritual.minutes} dk</Chip>
                      <Chip tone="soft">+{ritual.reward} kıvılcım</Chip>
                      {done > 0 && <Chip tone="live">{done} kez</Chip>}
                    </div>
                  </div>
                  <Button variant="soft" onClick={() => start(ritual)} disabled={Boolean(run)}>
                    <Play size={14} /> Başlat
                  </Button>
                </div>
                {renderSteps(ritual)}
              </Card>
            );
          })}
        </div>
      </section>

      <section style={{ marginTop: 22 }}>
        <SectionTitle title="Ritüel nedir?" />
        <Card tight>
          <div className="row" style={{ gap: 10 }}>
            <Flame size={18} color="var(--accent)" />
            <p className="tiny" style={{ margin: 0 }}>
              Ritüel, tek seferlik büyük bir hedef değil; aynı yöne bakan üç küçük adım. Bir günde bir ritüel
              tamamlayabilirsin. Adımlar bitmeden ödül yok, ama yarıda bırakmak da ayıp değil.
            </p>
          </div>
        </Card>
      </section>
    </div>
  );
}
