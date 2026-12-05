import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ImageDown, Link2, Share2, ShieldCheck } from 'lucide-react';
import { Button, Card, Chip, ScreenHeader } from '../components/ui';
import { ProfileCard } from '../components/ProfileCard';
import { profileCardData, profileCardShareText } from '../engine/profileCard';
import { copyText, profileLink, shareNodeImage, shareOrCopy } from '../lib/share';
import { useGame } from '../store/useGame';

export function ProfileCardScreen() {
  const navigate = useNavigate();
  const state = useGame();
  const data = profileCardData(state);
  const link = data.handle ? profileLink(data.handle) : null;
  const captureRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);

  const sharePng = async () => {
    if (busy) return;
    setBusy(true);
    const outcome = await shareNodeImage(captureRef.current, {
      filename: `kutucuk-profil-${data.handle ?? 'kart'}.png`,
      title: 'Kutucuk profil kartı',
      text: profileCardShareText(data),
      url: link ?? undefined,
    });
    state.notify(
      outcome === 'shared'
        ? 'Profil kartı paylaşıma hazır.'
        : outcome === 'downloaded'
          ? 'Profil kartı PNG olarak indirildi.'
          : outcome === 'copied'
            ? 'Görsel üretilemedi; metin kopyalandı.'
            : 'Paylaşım açılamadı.',
      outcome === 'failed' ? 'soft' : 'success',
    );
    setBusy(false);
  };

  const copyLink = async () => {
    if (!link) return;
    const ok = await copyText(link);
    state.notify(ok ? 'Profil bağlantısı kopyalandı.' : 'Bağlantı kopyalanamadı.', ok ? 'success' : 'soft');
  };

  const shareText = async () => {
    const outcome = await shareOrCopy({
      title: 'Kutucuk profili',
      text: profileCardShareText(data),
      url: link ?? undefined,
    });
    state.notify(
      outcome === 'share' ? 'Paylaşım açıldı.' : outcome === 'copied' ? 'Metin kopyalandı.' : 'Paylaşılamadı.',
      outcome === 'failed' ? 'soft' : 'success',
    );
  };

  return (
    <div className="screen screen--no-tabs profile-card-screen">
      <ScreenHeader
        title="Profil kartı"
        subtitle="Yalnızca görünenler · cihazında üretilir"
        back={() => navigate('/profil')}
        right={<Chip tone="soft">PNG</Chip>}
      />

      <div className="profile-card-stage">
        <ProfileCard data={data} />
      </div>

      <div className="stack gap-8" style={{ marginTop: 14 }}>
        <Button variant="primary" block onClick={() => void sharePng()} disabled={busy}>
          <ImageDown size={15} /> {busy ? 'hazırlanıyor…' : 'PNG olarak paylaş'}
        </Button>
        <div className="row" style={{ gap: 8 }}>
          <Button variant="soft" block onClick={() => void copyLink()} disabled={!link}>
            <Link2 size={15} /> Bağlantıyı kopyala
          </Button>
          <Button variant="ghost" block onClick={() => void shareText()}>
            <Share2 size={15} /> Metin
          </Button>
        </div>
      </div>

      {!data.handle ? (
        <Card tight style={{ marginTop: 10 }}>
          <div className="row row--between" style={{ gap: 10 }}>
            <div className="grow">
              <div className="small strong">Kartta bağlantı yok.</div>
              <div className="tiny">
                {data.anonymous
                  ? 'Anonim görünüm açık. Yalnızca takma adın yerine “Anonim Kutu” yazıyor.'
                  : 'Bir kullanıcı adı eklersen kartta kutucuk.app/u/... bağlantın da görünür.'}
              </div>
            </div>
            <Button variant="quiet" onClick={() => navigate('/hesap')}>Hesap</Button>
          </div>
        </Card>
      ) : null}

      <Card className="profile-card-note">
        <div className="row" style={{ gap: 10, alignItems: 'flex-start' }}>
          <ShieldCheck size={16} color="var(--good)" style={{ flex: 'none', marginTop: 2 }} />
          <div className="grow">
            <div className="small strong">Kart yalnızca seçtiğin vitrini taşır.</div>
            <p className="tiny" style={{ margin: '4px 0 0' }}>
              Görünen ad, kullanıcı adı, durum, biyografi, rozet ve sayılar var. Görev metinleri, notlar,
              fotoğraflar, sesler ve cihaz kimliği yok. Kart cihazında üretilir; sunucuya yüklenmez.
            </p>
          </div>
        </div>
      </Card>

      <div className="capture-stage" aria-hidden>
        <div ref={captureRef}>
          <ProfileCard data={data} />
        </div>
      </div>
    </div>
  );
}
