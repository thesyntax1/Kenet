import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Pause, Play, RotateCcw, Wind } from 'lucide-react';
import { Button, Card, Chip, ScreenHeader, SectionTitle, Stat } from '../components/ui';
import { vibrate } from '../lib/feedback';
import { useGame } from '../store/useGame';

type Phase = 'nefes-al' | 'tut' | 'ver';
const CYCLE = 14;

const PHASE_LABEL: Record<Phase, string> = {
  'nefes-al': 'Nefes al',
  tut: 'Tut',
  ver: 'Ver',
};

const PHASE_HINT: Record<Phase, string> = {
  'nefes-al': '4 saniye boyunca burnundan, yavaşça.',
  tut: '4 saniye bekle. Omuzların gevşesin.',
  ver: '6 saniye boyunca ağzından, uzun uzun.',
};

function phaseAt(elapsed: number): { phase: Phase; left: number } {
  const step = elapsed % CYCLE;
  if (step < 4) return { phase: 'nefes-al', left: 4 - step };
  if (step < 8) return { phase: 'tut', left: 8 - step };
  return { phase: 'ver', left: CYCLE - step };
}

export function BreathScreen() {
  const navigate = useNavigate();
  const state = useGame();
  const [duration, setDuration] = useState(180);
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const completed = useRef(false);

  const { phase, left } = useMemo(() => phaseAt(elapsed), [elapsed]);
  const remaining = Math.max(0, duration - elapsed);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => setElapsed((value) => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, [running]);

  useEffect(() => {
    if (!running || elapsed < duration || completed.current) return;
    completed.current = true;
    setRunning(false);
    state.logBreath(duration);
    vibrate(state.preferences.haptics, [12, 40, 12, 40, 20]);
    state.notify('Nefes molası tamam. Omuzların biraz daha aşağıda.', 'success');
  }, [duration, elapsed, running, state]);

  const start = () => {
    completed.current = false;
    if (elapsed >= duration) setElapsed(0);
    setRunning(true);
  };

  const reset = () => {
    completed.current = false;
    setRunning(false);
    setElapsed(0);
  };

  const totalMinutes = Math.round(((state.breaths ?? []).reduce((sum, item) => sum + item.seconds, 0)) / 60);

  return (
    <div className="screen screen--no-tabs">
      <ScreenHeader
        title="Nefes molası"
        subtitle="Bir dakika bile yeter"
        back={() => navigate('/')}
        right={<Chip tone="accent"><Wind size={11} /> {state.breaths.length}</Chip>}
      />

      <div className="stats-row" style={{ marginBottom: 14 }}>
        <Stat value={state.breaths.length} label="mola" />
        <Stat value={totalMinutes} label="dakika" />
        <Stat value={`${Math.round(duration / 60)} dk`} label="bu tur" />
      </div>

      <Card glow style={{ padding: 22, textAlign: 'center' }}>
        <div className="breath-wrap" aria-live="polite">
          <span className={`breath-halo breath-halo--${phase}`} aria-hidden />
          <span className={`breath-circle breath-circle--${phase}`} aria-hidden />
          <div className="breath-core">
            <div className="eyebrow">{running ? PHASE_LABEL[phase] : elapsed >= duration ? 'tamam' : 'hazır'}</div>
            <div className="breath-count">{running ? String(left) : elapsed >= duration ? '✓' : String(Math.round(duration / 60))}</div>
            <div className="tiny">{running ? PHASE_HINT[phase] : elapsed >= duration ? 'İstediğin zaman yeniden başla.' : 'dakika'}</div>
          </div>
        </div>

        <div className="row" style={{ justifyContent: 'center', gap: 8, marginTop: 18 }}>
          {[60, 180, 300].map((value) => (
            <button
              key={value}
              type="button"
              className={`chip ${duration === value ? 'chip--accent' : ''}`}
              onClick={() => {
                setDuration(value);
                reset();
              }}
            >
              {value / 60} dk
            </button>
          ))}
        </div>

        <div className="row" style={{ gap: 8, marginTop: 14 }}>
          <Button variant="primary" block onClick={running ? () => setRunning(false) : start}>
            {running ? <><Pause size={16} /> Duraklat</> : <><Play size={16} /> {elapsed > 0 && elapsed < duration ? 'Devam et' : 'Başla'}</>}
          </Button>
          <Button variant="soft" onClick={reset} aria-label="Sıfırla">
            <RotateCcw size={16} />
          </Button>
        </div>

        <div className="row row--between" style={{ marginTop: 12 }}>
          <span className="tiny">{running ? `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')} kaldı` : '4 al · 4 tut · 6 ver'}</span>
          <span className="tiny">{state.breaths.length} mola kayıtlı</span>
        </div>
      </Card>

      <section style={{ marginTop: 22 }}>
        <SectionTitle title="Nasıl işe yarar?" />
        <Card tight>
          <p className="small muted" style={{ marginTop: 0 }}>
            Nefes molası, sinir sistemine “şu an güvendesin” mesajı verir. Uzun nefes vermek kalp atışını yavaşlatır;
            bu yüzden 4 saniye alıp 6 saniye vermek rahatlatıcıdır.
          </p>
          <p className="tiny" style={{ marginBottom: 0 }}>
            Zorlanırsan süreyi kısalt. Baş dönmesi olursa dur ve normal nefesine dön. Bu bir tıbbi tedavi değildir.
          </p>
        </Card>
      </section>
    </div>
  );
}
