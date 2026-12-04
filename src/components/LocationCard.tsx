import { useEffect, useState } from 'react';
import { Home, MapPin, Navigation, ShieldCheck, Trash2 } from 'lucide-react';
import { Button, Card, Chip } from './ui';
import { useGame } from '../store/useGame';
import { checkOutside, clearHomeAnchor, hasHomeAnchor, markHomeHere } from '../lib/location';

/**
 * 0.16.0 · Dışarı modu. İzin verilmeden hiçbir konum okunmaz; koordinatlar
 * yalnızca bu oturumun belleğinde tutulur ve sunucuya gönderilmez.
 */
export function LocationCard() {
  const state = useGame();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [anchored, setAnchored] = useState(hasHomeAnchor());
  const location = state.location;

  // Sayfa/uygulama kapanırken ev noktası bellekte kalmasın.
  useEffect(() => {
    const forget = () => {
      clearHomeAnchor();
      setAnchored(false);
    };
    window.addEventListener('pagehide', forget);
    return () => window.removeEventListener('pagehide', forget);
  }, []);

  const markHome = async () => {
    setBusy(true);
    const result = await markHomeHere();
    setBusy(false);
    setAnchored(hasHomeAnchor());
    setMessage(result.message);
  };

  const check = async () => {
    setBusy(true);
    const result = await checkOutside();
    setBusy(false);
    if (!result.ok) {
      setMessage(result.message);
      setAnchored(hasHomeAnchor());
      return;
    }
    state.setOutsideMode(result.outside, 'device');
    setMessage(
      result.outside
        ? `Dışarıda görünüyorsun (~${result.distance} m). Öneriler dışarıya göre seçildi.`
        : `Evde görünüyorsun (~${result.distance} m). Öneriler eve göre seçildi.`,
    );
  };

  const clear = () => {
    clearHomeAnchor();
    setAnchored(false);
    setMessage('Ev noktası silindi. İstersen yeniden işaretleyebilirsin.');
  };

  return (
    <Card tight style={{ marginTop: 12 }} className={location.enabled ? '' : 'card--glow'}>
      <div className="row row--between" style={{ alignItems: 'flex-start' }}>
        <div className="row" style={{ gap: 9, alignItems: 'flex-start' }}>
          <MapPin size={17} color="var(--accent)" style={{ flex: 'none', marginTop: 2 }} />
          <div>
            <div className="small strong">Dışarı modu</div>
            <div className="tiny">
              {location.enabled
                ? `Şu an: ${location.outside === true ? 'dışarıda' : location.outside === false ? 'evde' : 'belirsiz'} · ${location.method === 'device' ? 'cihazdan' : location.method === 'manual' ? 'elle' : 'seçilmedi'}`
                : 'Dışarıdaysan öneriler bulunduğun yere uyum sağlar.'}
            </div>
          </div>
        </div>
        <Chip tone={location.enabled ? 'accent' : undefined}>{location.enabled ? 'açık' : 'kapalı'}</Chip>
      </div>

      {!location.enabled ? (
        <>
          <p className="tiny" style={{ margin: '9px 0 10px', lineHeight: 1.5 }}>
            Konumun cihazında kalır. Kutucuk nerede olduğunu görmez, saklamaz, satmaz. Konum yalnızca “evde misin,
            dışarıda mısın?” sorusuna cihazında cevap vermek için kullanılır.
          </p>
          <Button variant="soft" block onClick={() => state.setLocationEnabled(true)}>
            <MapPin size={14} /> Dışarı modunu aç
          </Button>
        </>
      ) : (
        <>
          <div className="row" style={{ gap: 7, marginTop: 10 }}>
            <Button variant={location.outside === false ? 'primary' : 'ghost'} block onClick={() => state.setOutsideMode(false, 'manual')}>
              <Home size={14} /> Evdeyim
            </Button>
            <Button variant={location.outside === true ? 'primary' : 'ghost'} block onClick={() => state.setOutsideMode(true, 'manual')}>
              <Navigation size={14} /> Dışarıdayım
            </Button>
          </div>

          <div className="row" style={{ gap: 7, marginTop: 7 }}>
            {!anchored ? (
              <Button variant="ghost" block disabled={busy} onClick={markHome}>
                <Home size={14} /> {busy ? 'İşaretleniyor…' : 'Evimi işaretle'}
              </Button>
            ) : (
              <Button variant="ghost" block disabled={busy} onClick={check}>
                <MapPin size={14} /> {busy ? 'Kontrol ediliyor…' : 'Dışarıda mıyım?'}
              </Button>
            )}
            <Button variant="ghost" disabled={busy || !anchored} onClick={clear} aria-label="Ev noktasını sil">
              <Trash2 size={14} />
            </Button>
          </div>

          {message && <p className="tiny" style={{ margin: '8px 0 0', lineHeight: 1.45 }}>{message}</p>}
          {anchored && !message && (
            <p className="tiny" style={{ margin: '8px 0 0' }}>
              Ev noktası bu oturum için bellekte. Kontrol, yaklaşık 350 metreye bakar.
            </p>
          )}
          <div className="row" style={{ gap: 6, marginTop: 8, alignItems: 'flex-start' }}>
            <ShieldCheck size={13} color="var(--good)" style={{ flex: 'none', marginTop: 1 }} />
            <p className="tiny" style={{ margin: 0, lineHeight: 1.45 }}>
              Konumun cihazında kalır. Kutucuk nerede olduğunu görmez, saklamaz, satmaz. Konum yalnızca “evde misin,
              dışarıda mısın?” sorusuna cihazında cevap vermek için kullanılır.
            </p>
          </div>
          <button
            type="button"
            className="btn btn--ghost"
            style={{ fontSize: '0.68rem', padding: '5px 0', marginTop: 4, color: 'var(--muted-2)' }}
            onClick={() => {
              clearHomeAnchor();
              setAnchored(false);
              state.setLocationEnabled(false);
            }}
          >
            Dışarı modunu kapat ve konumu sil
          </button>
        </>
      )}
    </Card>
  );
}
