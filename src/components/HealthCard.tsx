import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronRight, Footprints, HeartPulse, Moon, RefreshCw, ShieldCheck } from 'lucide-react';
import { Button, Card, Chip } from './ui';
import { useGame } from '../store/useGame';
import { connectHealth, healthAvailable, healthPlatformSupported, readHealthToday } from '../lib/health';
import { sleepLabel } from '../engine/health';

/** 0.16.0 · Health Connect köprüsü. Web'de gerçek veri okunmaz; sahte veri de üretilmez. */
export function HealthCard() {
  const state = useGame();
  const navigate = useNavigate();
  const supported = healthPlatformSupported();
  const [available, setAvailable] = useState<{ available: boolean; reason?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    let active = true;
    if (!supported) return;
    healthAvailable().then((result) => {
      if (active) setAvailable(result);
    });
    return () => {
      active = false;
    };
  }, [supported]);

  const sync = async () => {
    setBusy(true);
    const result = await readHealthToday();
    setBusy(false);
    if (!result.ok) {
      setMessage(result.message);
      return;
    }
    state.setHealth({
      connected: true,
      steps: result.reading.steps,
      sleepMinutes: result.reading.sleepMinutes,
      sleepGranted: result.reading.sleepGranted ?? state.health.sleepGranted,
      syncedAt: result.reading.syncedAt,
    });
    setMessage('Adım ve uyku verisi cihazında okundu.');
  };

  const connect = async () => {
    setBusy(true);
    const result = await connectHealth();
    setBusy(false);
    setMessage(result.message);
    if (!result.ok) return;
    state.setHealth({ connected: true, sleepGranted: Boolean(result.sleepGranted) });
    await sync();
  };

  const health = state.health;

  return (
    <Card tight style={{ marginTop: 12 }} className={health.connected ? '' : 'card--glow'}>
      <div className="row row--between" style={{ alignItems: 'flex-start' }}>
        <div className="row" style={{ gap: 9, alignItems: 'flex-start' }}>
          <HeartPulse size={17} color="var(--good)" style={{ flex: 'none', marginTop: 2 }} />
          <div>
            <div className="small strong">Health Connect</div>
            <div className="tiny">
              {health.connected
                ? 'Adım ve uyku bugünkü kutuya bağlanabilir.'
                : supported
                  ? 'Yürüyüş görevlerini adımınla doğrula.'
                  : 'Gerçek sağlık verisi Android uygulamasında okunur.'}
            </div>
          </div>
        </div>
        <Chip tone={health.connected ? 'accent' : undefined}>
          {health.connected ? 'bağlı' : supported ? 'kapalı' : 'Android'}
        </Chip>
      </div>

      {health.connected ? (
        <div className="row" style={{ gap: 8, marginTop: 10 }}>
          <div className="grow" style={{ padding: '9px 11px', borderRadius: 14, background: 'var(--card-2, rgba(255,255,255,.04))' }}>
            <div className="row" style={{ gap: 5 }}>
              <Footprints size={12} color="var(--accent)" />
              <span className="tiny">adım</span>
            </div>
            <div className="h3" style={{ margin: '2px 0 0', fontSize: '1.15rem' }}>
              {health.steps === null ? '—' : health.steps.toLocaleString('tr-TR')}
            </div>
          </div>
          <div className="grow" style={{ padding: '9px 11px', borderRadius: 14, background: 'var(--card-2, rgba(255,255,255,.04))' }}>
            <div className="row" style={{ gap: 5 }}>
              <Moon size={12} color="var(--accent)" />
              <span className="tiny">uyku</span>
            </div>
            <div className="h3" style={{ margin: '2px 0 0', fontSize: '1.15rem' }}>{health.sleepGranted ? sleepLabel(health.sleepMinutes) : 'izin yok'}</div>
          </div>
        </div>
      ) : null}

      {message && <p className="tiny" style={{ margin: '8px 0 0', lineHeight: 1.45 }}>{message}</p>}

      <div className="row" style={{ gap: 7, marginTop: 10 }}>
        {health.connected ? (
          <Button variant="soft" block disabled={busy} onClick={sync}>
            <RefreshCw size={14} /> {busy ? 'Okunuyor…' : 'Yenile'}
          </Button>
        ) : (
          <Button
            variant="soft"
            block
            disabled={busy || !supported || available?.available === false}
            onClick={connect}
          >
            <HeartPulse size={14} /> {busy ? 'Bağlanıyor…' : supported ? 'Bağlan' : 'Android uygulaması'}
          </Button>
        )}
        <Button variant="ghost" onClick={() => navigate('/saglik')} aria-label="Sağlık ayrıntıları">
          <ChevronRight size={15} />
        </Button>
      </div>

      {supported && available && !available.available && (
        <p className="tiny" style={{ margin: '8px 0 0', color: 'var(--warn)' }}>{available.reason}</p>
      )}
      <div className="row" style={{ gap: 6, marginTop: 8, alignItems: 'flex-start' }}>
        <ShieldCheck size={13} color="var(--good)" style={{ flex: 'none', marginTop: 1 }} />
        <p className="tiny" style={{ margin: 0, lineHeight: 1.45 }}>
          Adım ve uyku verisi cihazında okunur; Kutucuk sunucusuna gönderilmez, satılmaz. İzni istediğin zaman
          Health Connect ayarlarından kaldırabilirsin.
        </p>
      </div>
    </Card>
  );
}
