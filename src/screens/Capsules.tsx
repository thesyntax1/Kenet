import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Feather, Lock, Mail, Trash2, Unlock } from 'lucide-react';
import { Button, Card, Chip, ScreenHeader, SectionTitle } from '../components/ui';
import { CAPSULE_DAY_OPTIONS, capsuleCountdown, isCapsuleReady } from '../data/capsules';
import { dayKey, formatDateTR } from '../lib/date';
import { useGame } from '../store/useGame';

const DAY_LABELS: Record<number, string> = { 7: '1 hafta', 30: '1 ay', 90: '3 ay', 365: '1 yıl' };

export function CapsulesScreen() {
  const navigate = useNavigate();
  const state = useGame();
  const today = dayKey();
  const capsules = state.capsules ?? [];
  const [writing, setWriting] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [days, setDays] = useState<number>(30);

  const ready = useMemo(
    () => capsules.filter((capsule) => !capsule.openedAt && isCapsuleReady(capsule.openAt, today)).sort((a, b) => (a.openAt < b.openAt ? -1 : 1)),
    [capsules, today],
  );
  const sealed = useMemo(
    () => capsules.filter((capsule) => !capsule.openedAt && !isCapsuleReady(capsule.openAt, today)).sort((a, b) => (a.openAt < b.openAt ? -1 : 1)),
    [capsules, today],
  );
  const opened = useMemo(
    () => capsules.filter((capsule) => capsule.openedAt).sort((a, b) => ((a.openedAt ?? '') < (b.openedAt ?? '') ? 1 : -1)),
    [capsules],
  );

  const seal = () => {
    const outcome = state.sealCapsule({ title, body, days });
    state.notify(outcome.message, outcome.ok ? 'success' : 'soft');
    if (outcome.ok) {
      setWriting(false);
      setTitle('');
      setBody('');
      setDays(30);
    }
  };

  const open = (id: string) => {
    const outcome = state.openCapsule(id);
    state.notify(outcome.message, outcome.ok ? 'success' : 'soft');
  };

  return (
    <div className="screen screen--no-tabs capsules-screen">
      <ScreenHeader
        title="Zaman Kapsülü"
        subtitle="Bugünden geleceğe küçük bir mektup"
        back={() => navigate('/')}
        right={<Chip><Mail size={11} /> {sealed.length + ready.length}</Chip>}
      />

      <Card className="capsule-intro">
        <div className="row" style={{ gap: 12, alignItems: 'flex-start' }}>
          <span className="capsule-intro__mark" aria-hidden><Feather size={22} /></span>
          <div className="grow">
            <div className="eyebrow">Kendine yaz</div>
            <h2 className="h2" style={{ margin: '4px 0 6px' }}>Şimdiki sen, sonraki sana.</h2>
            <p className="small muted" style={{ margin: 0 }}>
              Bir hafta, bir ay, üç ay ya da bir yıl sonrasına mektup bırak. Kapsül o güne kadar kapalı kalır;
              açıldığında yalnızca sen okursun.
            </p>
          </div>
        </div>
        <Button variant="primary" block style={{ marginTop: 14 }} onClick={() => setWriting((value) => !value)}>
          <Feather size={16} /> {writing ? 'Yazmayı kapat' : 'Yeni kapsül yaz'}
        </Button>
      </Card>

      {writing && (
        <Card className="capsule-form" style={{ marginTop: 12 }}>
          <div className="field">
            <label className="label" htmlFor="capsule-title">Başlık</label>
            <input
              id="capsule-title"
              className="input"
              value={title}
              maxLength={80}
              placeholder="Kendime mektup"
              onChange={(event) => setTitle(event.target.value)}
            />
          </div>
          <div className="field" style={{ marginTop: 11 }}>
            <label className="label" htmlFor="capsule-body">Mektup</label>
            <textarea
              id="capsule-body"
              className="textarea"
              value={body}
              maxLength={2400}
              placeholder="Bugünün nasıl geçtiğini, neyi merak ettiğini ya da sonraki sana ne söylemek istediğini yaz…"
              onChange={(event) => setBody(event.target.value)}
              style={{ minHeight: 130 }}
            />
            <span className="tiny">{body.trim().length}/2400 · en az 10 karakter</span>
          </div>
          <div className="field" style={{ marginTop: 12 }}>
            <span className="label">Ne zaman açılsın?</span>
            <div className="capsule-days">
              {CAPSULE_DAY_OPTIONS.map((option) => (
                <button
                  key={option}
                  type="button"
                  className={`chip ${days === option ? 'chip--accent' : ''}`}
                  aria-pressed={days === option}
                  onClick={() => setDays(option)}
                >
                  {DAY_LABELS[option]}
                </button>
              ))}
            </div>
            <span className="tiny">
              {formatDateTR(addDaysLabel(days), { year: true })} tarihinden itibaren açılabilir.
            </span>
          </div>
          <Button variant="primary" block style={{ marginTop: 13 }} onClick={seal} disabled={body.trim().length < 10}>
            <Lock size={15} /> Kapsülü mühürle
          </Button>
          <Button variant="quiet" block style={{ marginTop: 6 }} onClick={() => setWriting(false)}>Vazgeç</Button>
        </Card>
      )}

      {ready.length > 0 && (
        <>
          <SectionTitle title="Açılmayı bekleyen" action={<Chip tone="accent">{ready.length} hazır</Chip>} />
          <div className="stack gap-10">
            {ready.map((capsule) => (
              <Card key={capsule.id} className="capsule-ready">
                <div className="row" style={{ gap: 11 }}>
                  <span className="capsule-ready__mark" aria-hidden><Mail size={19} /></span>
                  <div className="grow" style={{ minWidth: 0 }}>
                    <div className="eyebrow">Bugün açılabilir</div>
                    <div className="h3 ellipsis">{capsule.title}</div>
                    <div className="tiny">{formatDateTR(capsule.openAt, { year: true })} · {capsuleCountdown(capsule.openAt, today)}</div>
                  </div>
                </div>
                <Button variant="primary" block style={{ marginTop: 12 }} onClick={() => open(capsule.id)}>
                  <Unlock size={15} /> Kapsülü aç
                </Button>
              </Card>
            ))}
          </div>
        </>
      )}

      <SectionTitle title="Mühürlü kapsüller" action={<span className="tiny">{sealed.length} kapalı</span>} />
      {sealed.length === 0 ? (
        <Card tight className="capsule-empty">
          <Lock size={19} color="var(--muted-2)" />
          <div className="small strong" style={{ marginTop: 8 }}>Henüz mühürlü bir kapsül yok.</div>
          <p className="tiny" style={{ margin: '4px 0 0' }}>
            Bugün yazdığın birkaç cümle, bir ay sonra sana iyi gelebilir.
          </p>
        </Card>
      ) : (
        <div className="stack gap-8">
          {sealed.map((capsule) => (
            <Card key={capsule.id} tight className="capsule-sealed">
              <span className="capsule-sealed__mark" aria-hidden><Lock size={16} /></span>
              <div className="grow" style={{ minWidth: 0 }}>
                <div className="small strong ellipsis">{capsule.title}</div>
                <div className="tiny">{formatDateTR(capsule.openAt, { year: true })} · {capsuleCountdown(capsule.openAt, today)}</div>
              </div>
              <span className="capsule-sealed__days">{capsuleCountdown(capsule.openAt, today).replace(' gün kaldı', 'g')}</span>
            </Card>
          ))}
        </div>
      )}

      {opened.length > 0 && (
        <>
          <SectionTitle title="Açılmış mektuplar" action={<span className="tiny">{opened.length} mektup</span>} />
          <div className="stack gap-10">
            {opened.map((capsule) => (
              <Card key={capsule.id} className="capsule-opened">
                <div className="row row--between" style={{ gap: 8 }}>
                  <div>
                    <div className="eyebrow">Açıldı · {capsule.openedAt ? formatDateTR(capsule.openedAt.slice(0, 10)) : ''}</div>
                    <div className="h3">{capsule.title}</div>
                  </div>
                  <button
                    type="button"
                    className="btn btn--icon btn--ghost"
                    aria-label="Kapsülü sil"
                    onClick={() => {
                      if (window.confirm('Bu kapsül kalıcı olarak silinsin mi?')) state.deleteCapsule(capsule.id);
                    }}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
                <p className="capsule-opened__body">{capsule.body}</p>
                <div className="tiny">
                  Yazıldı: {formatDateTR(capsule.createdAt.slice(0, 10), { year: true })} · Açıldı: {formatDateTR(capsule.openAt, { year: true })}
                </div>
              </Card>
            ))}
          </div>
        </>
      )}

      <p className="legal">
        Kapsüller cihazında kalır; sunucuya yüklenmez, kimseye gönderilmez. Uygulamayı silersen kapsüller de
        silinir. Bir kopyasını tutmak istiyorsan Ayarlar’dan yedek alabilirsin.
      </p>
    </div>
  );
}

function addDaysLabel(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
