import { useState } from 'react';
import { ArrowUpRight, CheckCircle2, Download, RefreshCw, Smartphone, Sparkles } from 'lucide-react';
import { APP_VERSION } from '../lib/appInfo';
import { isNative, openExternal } from '../lib/native';
import {
  RELEASES_PAGE,
  dismissUpdate,
  formatBytes,
  isNewerVersion,
  isUpdateDismissed,
} from '../lib/releases';
import { useLatestRelease } from '../lib/useLatestRelease';
import { useGame } from '../store/useGame';
import { Button, Card, Chip } from './ui';

/** Web sitesinde en üstte duran Android APK indirme şeridi. */
export function ApkDownloadBar({ compact = false }: { compact?: boolean }) {
  const { release } = useLatestRelease();
  if (isNative()) return null;
  const href = release?.apkUrl ?? RELEASES_PAGE;
  const version = release?.version ?? APP_VERSION;
  const size = release?.apkSize ? formatBytes(release.apkSize) : '';
  return (
    <a
      className={`apk-bar ${compact ? 'apk-bar--compact' : ''}`}
      href={href}
      target="_blank"
      rel="noreferrer"
      aria-label={`Kutucuk ${version} Android APK indir`}
    >
      <span className="apk-bar__icon" aria-hidden><Download size={17} /></span>
      <span className="apk-bar__copy">
        <span className="apk-bar__title">Android uygulaması</span>
        <span className="apk-bar__meta">
          Kutucuk {version}{size ? ` · ${size}` : ''} · APK
        </span>
      </span>
      <span className="apk-bar__cta">İndir <ArrowUpRight size={14} /></span>
    </a>
  );
}

/** Yalnızca kurulu Android uygulamasında: yeni sürüm varsa nazik bir davet. */
export function UpdateBanner() {
  const state = useGame();
  const { release } = useLatestRelease();
  const [hidden, setHidden] = useState(false);
  if (!isNative() || !release || hidden || !isNewerVersion(release.version)) return null;
  if (isUpdateDismissed(release.version)) return null;

  const href = release.apkUrl ?? release.pageUrl ?? RELEASES_PAGE;
  const open = async () => {
    const ok = await openExternal(href);
    if (!ok) state.notify('İndirme sayfası açılamadı. Daha sonra tekrar dene.', 'soft');
  };
  const later = () => {
    dismissUpdate(release.version);
    setHidden(true);
  };

  return (
    <Card tight className="update-banner">
      <div className="update-banner__head">
        <span className="update-banner__mark" aria-hidden><Sparkles size={17} /></span>
        <div className="grow">
          <div className="small strong">Yeni kutu hazır · {release.version}</div>
          <div className="tiny">
            Şu an {APP_VERSION}. İstersen güncelle; acele yok.
            {release.apkSize ? ` · ${formatBytes(release.apkSize)}` : ''}
          </div>
        </div>
      </div>
      <div className="update-banner__actions">
        <Button variant="primary" block onClick={() => void open()}>
          <Download size={15} /> APK'yı indir
        </Button>
        <Button variant="quiet" onClick={later}>Daha sonra</Button>
      </div>
    </Card>
  );
}

/** Ayarlar içindeki sürüm kontrolü; webde yenileme, Android'de indirme önerir. */
export function UpdateSettingsCard() {
  const state = useGame();
  const { release, loading, checkedAt, refresh } = useLatestRelease();
  const update = Boolean(release && isNewerVersion(release.version));
  const href = release?.apkUrl ?? release?.pageUrl ?? RELEASES_PAGE;
  const checkedLabel = checkedAt
    ? new Date(checkedAt).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })
    : '';

  const act = async () => {
    if (!isNative() && update) {
      window.location.reload();
      return;
    }
    const ok = await openExternal(href);
    if (!ok) state.notify('İndirme sayfası açılamadı. Daha sonra tekrar dene.', 'soft');
  };

  return (
    <Card tight className="update-settings">
      <div className="row row--between" style={{ gap: 10 }}>
        <div className="row" style={{ gap: 9 }}>
          <span className="list-row__icon"><Smartphone size={17} /></span>
          <div>
            <div className="small strong">Kutucuk {APP_VERSION}</div>
            <div className="tiny">Sürüm kontrolü · APK indirme</div>
          </div>
        </div>
        <Chip tone={update ? 'accent' : 'soft'}>
          {loading ? 'kontrol ediliyor…' : update ? `${release?.version} hazır` : <><CheckCircle2 size={11} /> güncel</>}
        </Chip>
      </div>
      <p className="tiny" style={{ margin: '9px 2px 0' }}>
        {release
          ? `Son sürüm ${release.version}${release.apkSize ? ` · ${formatBytes(release.apkSize)}` : ''}${checkedLabel ? ` · ${checkedLabel}'de kontrol edildi` : ''}.`
          : loading
            ? 'Son sürüm kontrol ediliyor…'
            : 'Sürüm bilgisi alınamadı; indirme sayfasını yine de açabilirsin.'}
      </p>
      <div className="row" style={{ gap: 8, marginTop: 10 }}>
        <Button variant="soft" block onClick={refresh} disabled={loading}>
          <RefreshCw size={15} /> Kontrol et
        </Button>
        <Button variant={update ? 'primary' : 'ghost'} block onClick={() => void act()}>
          {!isNative() && update ? 'Sayfayı yenile' : update ? <><Download size={15} /> APK indir</> : <><ArrowUpRight size={15} /> İndirme sayfası</>}
        </Button>
      </div>
      <a className="update-settings__link tiny" href={RELEASES_PAGE} target="_blank" rel="noreferrer">
        Tüm sürümleri gör <ArrowUpRight size={12} />
      </a>
    </Card>
  );
}
