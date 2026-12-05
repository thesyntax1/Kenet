import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { useNavigate } from 'react-router-dom';
import { Timer, Volume2 } from 'lucide-react';
import { Card, Chip, SectionTitle, ScreenHeader } from '../components/ui';
import { RADIO_BY_ID, RADIO_PRESETS, RADIO_TIMERS, type RadioPreset } from '../data/radio';
import { RadioEngine } from '../lib/radio';
import { useGame } from '../store/useGame';

function clock(seconds: number): string {
  const safe = Math.max(0, seconds);
  const mm = Math.floor(safe / 60);
  const ss = safe % 60;
  return `${mm}:${ss.toString().padStart(2, '0')}`;
}

export function RadioScreen() {
  const navigate = useNavigate();
  const notify = useGame((state) => state.notify);
  const [playing, setPlaying] = useState<string | null>(null);
  const [volume, setVolume] = useState(0.55);
  const [sleeper, setSleeper] = useState<number | null>(null);
  const [left, setLeft] = useState(0);
  const engineRef = useRef<RadioEngine | null>(null);

  const stop = useCallback(() => {
    engineRef.current?.stop();
    setPlaying(null);
    setLeft(0);
  }, []);

  useEffect(() => () => engineRef.current?.stop(), []);

  useEffect(() => {
    if (!playing || !sleeper) return;
    const id = window.setInterval(() => setLeft((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(id);
  }, [playing, sleeper]);

  useEffect(() => {
    if (!playing || !sleeper || left > 0) return;
    engineRef.current?.stop();
    setPlaying(null);
    notify('Zamanlayıcı sessizce kapattı. İyi dinlenmeler.', 'soft');
  }, [left, playing, sleeper, notify]);

  useEffect(() => {
    engineRef.current?.setVolume(volume);
  }, [volume]);

  const choose = async (preset: RadioPreset) => {
    if (playing === preset.id) {
      stop();
      return;
    }
    const engine = engineRef.current ?? new RadioEngine();
    engineRef.current = engine;
    try {
      await engine.start(preset.id, volume);
      setPlaying(preset.id);
      setLeft(sleeper ? sleeper * 60 : 0);
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Ses başlatılamadı.', 'soft');
    }
  };

  const current = playing ? RADIO_BY_ID[playing] : null;

  return (
    <div className="screen screen--no-tabs radio-screen">
      <ScreenHeader
        title="Sakin Ses"
        subtitle={current ? `${current.name} çalıyor · cihazda üretiliyor` : 'Dört küçük ses · indirme yok'}
        back={() => navigate('/')}
        right={<Chip tone={playing ? 'accent' : 'soft'}>{playing ? 'açık' : 'kapalı'}</Chip>}
      />

      <Card glow className="radio-hero">
        <div
          className={`radio-orb ${playing ? 'radio-orb--on' : ''}`}
          style={{ '--radio-color': current?.color ?? 'var(--accent)' } as CSSProperties}
          aria-hidden
        >
          <span className="radio-orb__ring" />
          <span className="radio-orb__ring radio-orb__ring--two" />
          <span className="radio-orb__mark">{current?.mark ?? '☾'}</span>
        </div>
        <div className="radio-hero__copy">
          <div className="eyebrow">{playing ? 'şimdi çalıyor' : 'hazır olduğunda'}</div>
          <h2 className="h2" style={{ margin: '3px 0 5px' }}>{current ? current.name : 'Sessizlik de bir ses.'}</h2>
          <p className="small muted" style={{ margin: 0 }}>
            {current ? current.desc : 'Bir seç, kulaklığını tak. Ses dosyası yok; her şey bu cihazda üretiliyor.'}
          </p>
          {playing && sleeper ? (
            <div className="radio-hero__time">
              <Chip tone="soft"><Timer size={12} /> {clock(left)}</Chip>
              <span className="tiny">sonra kapanır</span>
            </div>
          ) : null}
        </div>
      </Card>

      <SectionTitle title="Bir ses seç" action={<span className="tiny">kayıt yok · dosya yok</span>} />
      <div className="radio-grid">
        {RADIO_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            className={`radio-preset ${playing === preset.id ? 'is-active' : ''}`}
            style={{ '--radio-color': preset.color, '--radio-soft': preset.soft } as CSSProperties}
            aria-pressed={playing === preset.id}
            onClick={() => void choose(preset)}
          >
            <span className="radio-preset__mark" aria-hidden>{preset.mark}</span>
            <span className="radio-preset__name">{preset.name}</span>
            <span className="radio-preset__desc">{preset.desc}</span>
            <span className="radio-preset__state" aria-hidden>{playing === preset.id ? 'çalıyor' : 'başlat'}</span>
          </button>
        ))}
      </div>

      <Card className="radio-controls">
        <div className="radio-control">
          <span className="radio-control__label"><Volume2 size={15} /> Ses</span>
          <input
            className="radio-range"
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={volume}
            aria-label="Ses seviyesi"
            onChange={(event) => setVolume(Number(event.target.value))}
          />
          <span className="tiny">{Math.round(volume * 100)}</span>
        </div>
        <div className="radio-control radio-control--stack">
          <span className="radio-control__label"><Timer size={15} /> Zamanlayıcı</span>
          <div className="radio-times">
            <button
              type="button"
              className={`radio-time ${sleeper === null ? 'is-active' : ''}`}
              onClick={() => { setSleeper(null); setLeft(0); }}
            >
              kapalı
            </button>
            {RADIO_TIMERS.map((minutes) => (
              <button
                key={minutes}
                type="button"
                className={`radio-time ${sleeper === minutes ? 'is-active' : ''}`}
                onClick={() => { setSleeper(minutes); if (playing) setLeft(minutes * 60); }}
              >
                {minutes} dk
              </button>
            ))}
          </div>
        </div>
      </Card>

      <p className="radio-note">
        Sesler cihazında üretiliyor; hiçbir yere gönderilmiyor. Ekran kapanınca Android sesi duraklatabilir.
      </p>
    </div>
  );
}
