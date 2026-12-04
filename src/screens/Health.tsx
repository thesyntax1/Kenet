import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Footprints, HeartPulse, Moon, RefreshCw, ShieldCheck, Smartphone } from 'lucide-react';
import { Button, Card, Chip, Progress, ScreenHeader, Stat } from '../components/ui';
import { useGame } from '../store/useGame';
import { connectHealth, healthAvailable, healthPlatformSupported, openHealthSettings, readHealthToday } from '../lib/health';
import { HEALTH_STEP_TARGET, healthVerifiesTask, isHealthVerifiableTask, sleepLabel, stepProgress } from '../engine/health';
import { TASK_BY_ID } from '../data/tasks';
import { dayKey } from '../lib/date';

export function HealthScreen() {
  const navigate = useNavigate();
  const state = useGame();
  const supported = healthPlatformSupported();
  const [available, setAvailable] = useState<{ available: boolean; reason?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const health = state.health;
  const day = state.days[dayKey()];
  const task = day?.taskId ? TASK_BY_ID[day.taskId] : null;
  const verifiable = isHealthVerifiableTask(task);
  const verified = healthVerifiesTask(task, health.steps) || Boolean(day?.healthVerified);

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
    setMessage('Okundu. Veri cihazında kaldı.');
  };

  const connect = async () => {
    setBusy(true);
    const result = await connectHealth();
    setBusy(false);
    setMessage(result.message);
    if (result.ok) {
      state.setHealth({ connected: true, sleepGranted: Boolean(result.sleepGranted) });
      await sync();
    }
  };

  return (
    <div className="screen screen--no-tabs">
      <ScreenHeader
        title="Sağlık"
        subtitle="Health Connect · yalnızca cihazda"
        back={() => navigate(-1)}
        right={<Chip tone={health.connected ? 'accent' : undefined}>{health.connected ? 'bağlı' : 'kapalı'}</Chip>}
      />

      <Card glow style={{ padding: 18 }}>
        <div className="row row--between" style={{ alignItems: 'flex-start' }}>
          <div className="row" style={{ gap: 10, alignItems: 'flex-start' }}>
            <HeartPulse size={22} color="var(--good)" style={{ flex: 'none', marginTop: 2 }} />
            <div>
              <div className="eyebrow">Bugünün bedeni</div>
              <div className="h1" style={{ fontSize: '1.65rem', margin: '3px 0 2px' }}>
                {health.steps === null ? 'Henüz okunmadı' : `${health.steps.toLocaleString('tr-TR')} adım`}
              </div>
              <div className="tiny">
                {health.connected
                  ? health.sleepGranted
                    ? `Uyku: ${sleepLabel(health.sleepMinutes)}`
                    : 'Uyku izni verilmedi; yalnızca adım okunuyor.'
                  : 'Adım ve uyku, izin verirsen okunur.'}
              </div>
            </div>
          </div>
        </div>

        {!supported && (
          <div className="row" style={{ gap: 8, marginTop: 12, alignItems: 'flex-start' }}>
            <Smartphone size={15} color="var(--warn)" style={{ flex: 'none', marginTop: 2 }} />
            <p className="tiny" style={{ margin: 0, lineHeight: 1.45 }}>
              Bu ekran tarayıcıda gerçek sağlık verisi okumaz. Adım ve uyku için Kutucuk’un Android uygulamasını
              kullanman gerekir; burada sahte adım üretilmez.
            </p>
          </div>
        )}
        {supported && available && !available.available && (
          <p className="tiny" style={{ margin: '10px 0 0', color: 'var(--warn)' }}>{available.reason}</p>
        )}

        {message && <p className="tiny" style={{ margin: '10px 0 0', lineHeight: 1.45 }}>{message}</p>}

        <div className="row" style={{ gap: 8, marginTop: 12 }}>
          {health.connected ? (
            <Button variant="soft" block disabled={busy} onClick={sync}>
              <RefreshCw size={15} /> {busy ? 'Okunuyor…' : 'Bugünü yenile'}
            </Button>
          ) : (
            <Button variant="primary" block disabled={busy || !supported || available?.available === false} onClick={connect}>
              <HeartPulse size={15} /> {busy ? 'Bağlanıyor…' : 'Health Connect’e bağlan'}
            </Button>
          )}
        </div>
      </Card>

      <div className="stats-row" style={{ marginTop: 12 }}>
        <Stat value={health.steps === null ? '—' : health.steps.toLocaleString('tr-TR')} label="adım" />
        <Stat value={health.sleepGranted ? sleepLabel(health.sleepMinutes) : 'izin yok'} label="uyku" />
        <Stat value={verified ? 'evet' : verifiable ? 'bekliyor' : '—'} label="doğrulama" />
      </div>

      <Card tight style={{ marginTop: 12 }}>
        <div className="row row--between" style={{ marginBottom: 6 }}>
          <div className="row" style={{ gap: 7 }}>
            <Footprints size={15} color="var(--accent)" />
            <span className="small strong">Hareket görevi doğrulaması</span>
          </div>
          <span className="tiny">{Math.min(health.steps ?? 0, HEALTH_STEP_TARGET)}/{HEALTH_STEP_TARGET}</span>
        </div>
        <Progress value={stepProgress(health.steps)} />
        <p className="tiny" style={{ margin: '7px 0 0', lineHeight: 1.45 }}>
          {verifiable
            ? verified
              ? 'Bugünkü hareket görevi adımınla doğrulandı. Görevi yine de kendi ritminde tamamlıyorsun.'
              : `Bugünkü görev hareket içeriyor. ${HEALTH_STEP_TARGET} adımda doğrulanır; şu an ${health.steps ?? 0}.`
            : 'Bugünkü görev hareket değilse doğrulama beklenmez. Sağlık verisi yalnızca uygun görevlerde kullanılır.'}
        </p>
      </Card>

      <Card tight style={{ marginTop: 12 }}>
        <div className="row row--between" style={{ marginBottom: 4 }}>
          <div className="row" style={{ gap: 7 }}>
            <Moon size={15} color="var(--accent)" />
            <span className="small strong">Uykuya saygı</span>
          </div>
          {health.connected && !health.sleepGranted && <Chip>izin yok</Chip>}
        </div>
        <p className="small" style={{ margin: 0, lineHeight: 1.5 }}>
          {health.sleepMinutes !== null && health.sleepMinutes < 360
            ? 'Dün az uyumuşsun. Bugün nazik mod daha iyi olabilir; kutu seni zorlamaz.'
            : 'Uyku verisi yalnızca günün temposunu anlamak için. Daha iyi uyumadığın gün “daha az” yapman da tamam.'}
        </p>
      </Card>

      <Card tight style={{ marginTop: 12 }}>
        <div className="row" style={{ gap: 7, marginBottom: 6 }}>
          <ShieldCheck size={15} color="var(--good)" />
          <span className="small strong">Veri senin cihazında</span>
        </div>
        <p className="tiny" style={{ margin: 0, lineHeight: 1.55 }}>
          Health Connect’ten yalnızca bugünkü adım sayısı ve son uyku süresi okunur. Bu değerler sunucuya
          gönderilmez, satılmaz, reklam için kullanılmaz. İzni Health Connect ayarlarından kaldırdığında Kutucuk
          bir daha okuyamaz.
        </p>
        <ul className="tiny" style={{ margin: '9px 0 0', paddingLeft: 16, lineHeight: 1.6 }}>
          <li>Adım: yalnızca bugünün toplamı.</li>
          <li>Uyku: yalnızca son oturumun süresi.</li>
          <li>Doğrulama: 10 dakikalık yürüyüş ≈ {HEALTH_STEP_TARGET} adım.</li>
        </ul>
        {supported && (
          <Button
            variant="ghost"
            block
            style={{ marginTop: 10 }}
            onClick={async () => {
              const result = await openHealthSettings();
              state.notify(result.message, result.ok ? 'success' : 'soft');
            }}
          >
            Health Connect ayarlarını aç
          </Button>
        )}
        {health.connected && (
          <Button
            variant="ghost"
            block
            style={{ marginTop: 10 }}
            onClick={() => {
              state.setHealth({ connected: false, steps: null, sleepMinutes: null, syncedAt: null });
              state.notify('Kutucuk bu cihazda sağlık verisini artık okumaz.', 'soft');
            }}
          >
            Kutucuk tarafında bağlantıyı kes
          </Button>
        )}
      </Card>
    </div>
  );
}
