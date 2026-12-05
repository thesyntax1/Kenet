import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  Bell,
  Cloud,
  CloudDownload,
  CloudUpload,
  Download,
  Eye,
  FileJson,
  Flame,
  KeyRound,
  LogOut,
  Mail,
  ShieldCheck,
  Smartphone,
  Trash2,
  Type,
  UserRound,
  Vibrate,
  Volume2,
} from 'lucide-react';
import { Button, Card, Chip, SectionTitle, Segmented, Sheet, Toggle, ScreenHeader } from '../components/ui';
import { THEMES } from '../data/boxes';
import { CATEGORIES, CATEGORY_ORDER, TASKS, getTask } from '../data/tasks';
import { dayKey } from '../lib/date';
import { APP_VERSION } from '../lib/appInfo';
import { clearErrors, collectDiagnostics, copyText, diagnosticsText, readErrors } from '../lib/diagnostics';
import { clearMedia } from '../lib/media';
import { completionsToCsv } from '../lib/csv';
import { syncHomeWidget } from '../lib/widget';
import { stopFocusLive } from '../lib/focus';
import { isNative, scheduleDailyReminder } from '../lib/native';
import {
  CLOUD_ENABLED,
  currentSession,
  deleteCloudSnapshot,
  loadCloudSnapshot,
  saveCloudSnapshot,
  signInWithEmail,
  signOutCloud,
  verifyEmailCode,
} from '../lib/supabase';
import { useGame } from '../store/useGame';
import { UpdateSettingsCard } from '../components/ReleaseCards';
import type { AppState } from '../types';

function snapshotOf(): Partial<AppState> {
  const s = useGame.getState();
  // Günlük yazıları bilinçli olarak buluta taşınmaz.
  const { toast, lastResult, journal, ...rest } = s;
  void journal;
  return rest;
}

export function SettingsScreen() {
  const navigate = useNavigate();
  const state = useGame();
  const diagnostics = collectDiagnostics(state);
  const errorCount = readErrors().length;
  const [, setDiagTick] = useState(0);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sessionEmail, setSessionEmail] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [notifyState, setNotifyState] = useState<NotificationPermission | 'yok'>('default');
  const importRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    currentSession().then((session) => setSessionEmail(session?.user.email ?? null));
    if (isNative()) {
      scheduleDailyReminder(useGame.getState().profile.notifyHour, true, false)
        .then((res) => setNotifyState(res.ok ? 'granted' : 'default'))
        .catch(() => undefined);
    }
    if (typeof Notification !== 'undefined') setNotifyState(Notification.permission);
    else setNotifyState('yok');
    const hash = window.location.hash.replace('#', '');
    if (hash) setTimeout(() => document.getElementById(hash)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);
  }, []);

  const requestNotifications = async () => {
    if (isNative()) {
      const res = await scheduleDailyReminder(state.profile.notifyHour, true, true);
      setNotifyState(res.ok ? 'granted' : 'denied');
      state.notify(res.message, res.ok ? 'success' : 'soft');
      return;
    }
    if (typeof Notification === 'undefined') {
      state.notify('Bu tarayıcı bildirimleri desteklemiyor.', 'soft');
      return;
    }
    const permission = await Notification.requestPermission();
    setNotifyState(permission);
    if (permission === 'granted') state.notify('Bildirim izni verildi. Günde en fazla bir hatırlatma.', 'success');
    else state.notify('Bildirim izni verilmedi. Uygulama içi hatırlatmalar devam eder.', 'soft');
  };

  const sendMagic = async () => {
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      state.notify('Geçerli bir e-posta yaz.', 'soft');
      return;
    }
    setBusy(true);
    const res = await signInWithEmail(email.trim());
    setBusy(false);
    setSent(res.ok);
    state.notify(res.message, res.ok ? 'success' : 'soft');
  };

  const verify = async () => {
    setBusy(true);
    const res = await verifyEmailCode(email.trim(), code.trim());
    setBusy(false);
    state.notify(res.message, res.ok ? 'success' : 'soft');
    if (res.ok) {
      const session = await currentSession();
      setSessionEmail(session?.user.email ?? email);
      setSent(false);
    }
  };

  const backup = async () => {
    setBusy(true);
    const res = await saveCloudSnapshot(snapshotOf());
    setBusy(false);
    state.notify(res.message, res.ok ? 'success' : 'soft');
  };

  const restore = async () => {
    setBusy(true);
    const res = await loadCloudSnapshot<Partial<AppState>>();
    setBusy(false);
    if (res.ok && res.data) {
      const result = state.importState(res.data);
      state.notify(result.ok ? 'Bulut yedeği geri yüklendi.' : result.message, result.ok ? 'success' : 'soft');
    } else {
      state.notify(res.message, 'soft');
    }
  };

  const exportData = () => {
    const data = JSON.stringify({ exportedAt: new Date().toISOString(), version: 1, state: snapshotOf() }, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kutucuk-yedek-${dayKey()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    state.notify('Verilerin indirildi.', 'success');
  };

  const importData = async (file: File | undefined) => {
    if (!file) return;
    const text = await file.text();
    const res = state.importState(text);
    state.notify(res.message, res.ok ? 'success' : 'soft');
  };

  const removeEverything = async () => {
    await clearMedia();
    state.resetAll();
    setConfirmDelete(false);
    state.notify('Yerel ilerleme silindi; hesap kimliğin korundu.', 'soft');
    navigate('/');
  };

  return (
    <div className="screen screen--no-tabs">
      <ScreenHeader title="Ayarlar" subtitle="Kutucuk senin olsun" back={() => navigate('/profil')} />

      <div className="stack gap-14">
        <section id="profil">
          <SectionTitle title="Profil ve tercihler" />
          <Card tight>
            <Button variant="soft" block style={{ marginBottom: 14 }} onClick={() => navigate('/hesap')}>
              <UserRound size={15} /> Hesap ve topluluk profili
            </Button>
            <div className="field" style={{ marginBottom: 14 }}>
              <label className="label" htmlFor="profileName">İsmin</label>
              <input
                id="profileName"
                className="input"
                value={state.profile.name}
                maxLength={24}
                placeholder="ör. Deniz"
                onChange={(e) => state.setProfile({ name: e.target.value })}
              />
            </div>
            <div className="field" style={{ marginBottom: 14 }}>
              <span className="label">Hitap</span>
              <Segmented
                value={state.profile.pronoun}
                onChange={(v) => state.setProfile({ pronoun: v })}
                items={[
                  { id: 'sen', label: 'Sen' },
                  { id: 'siz', label: 'Siz' },
                ]}
              />
            </div>
            <div className="field" style={{ marginBottom: 14 }}>
              <span className="label">Zorluk</span>
              <Segmented
                value={String(state.profile.difficulty)}
                onChange={(v) => state.setProfile({ difficulty: Number(v) as 1 | 2 | 3 })}
                items={[
                  { id: '1', label: 'Çekingen' },
                  { id: '2', label: 'Dengeli' },
                  { id: '3', label: 'Cesur' },
                ]}
              />
            </div>
            <div className="field" style={{ marginBottom: 14 }}>
              <span className="label">Günlük süre</span>
              <Segmented
                value={String(state.profile.dailyMinutes)}
                onChange={(v) => state.setProfile({ dailyMinutes: Number(v) as 2 | 5 | 15 })}
                items={[
                  { id: '2', label: '2 dk' },
                  { id: '5', label: '5 dk' },
                  { id: '15', label: '15+ dk' },
                ]}
              />
            </div>
            <div className="field" style={{ marginBottom: 10 }}>
              <span className="label">İlgi alanları</span>
              <div className="row row--wrap" style={{ gap: 6 }}>
                {CATEGORY_ORDER.map((id) => {
                  const active = state.profile.categories.includes(id);
                  return (
                    <button
                      key={id}
                      type="button"
                      className={`chip ${active ? 'chip--accent' : ''}`}
                      style={{ minHeight: 34 }}
                      onClick={() =>
                        state.setProfile({
                          categories: active
                            ? state.profile.categories.filter((c) => c !== id)
                            : [...state.profile.categories, id],
                        })
                      }
                    >
                      {CATEGORIES[id].short}
                    </button>
                  );
                })}
              </div>
            </div>
            <Toggle
              checked={state.profile.socialEnabled}
              onChange={(v) => state.setProfile({ socialEnabled: v })}
              label="Sosyal görevler"
              hint="Kapatınca yabancıyla temas içeren görevler çıkmaz."
            />
            <Toggle
              checked={state.profile.flexibleStreak}
              onChange={(v) => state.setProfile({ flexibleStreak: v })}
              label="Esnek seri"
              hint="Haftada 1 gün izin. Serin bozulmaz, ceza yok."
            />
          </Card>
        </section>

        <section id="gorunum">
          <SectionTitle title="Görünüm ve erişilebilirlik" />
          <Card tight>
            <div className="field" style={{ marginBottom: 12 }}>
              <span className="label row" style={{ gap: 6 }}><Type size={14} /> Yazı boyutu</span>
              <Segmented
                value={String(state.preferences.fontScale)}
                onChange={(v) => state.setPrefs({ fontScale: Number(v) })}
                items={[
                  { id: '1', label: 'Normal' },
                  { id: '1.12', label: 'Büyük' },
                  { id: '1.25', label: 'En büyük' },
                ]}
              />
            </div>
            <Toggle
              checked={state.preferences.highContrast}
              onChange={(v) => state.setPrefs({ highContrast: v })}
              label="Yüksek kontrast"
              hint="Kenarlıklar ve metinler daha belirgin olur."
            />
            <Toggle
              checked={state.preferences.reduceMotion}
              onChange={(v) => state.setPrefs({ reduceMotion: v })}
              label="Sakin mod"
              hint="Animasyonları kapatır; konfeti ve hareket azalır."
            />
            <Toggle
              checked={state.preferences.haptics}
              onChange={(v) => state.setPrefs({ haptics: v })}
              label="Titreşim"
              hint="Destekleyen cihazlarda kutu açılışında hafif dokunuş."
            />
            <Toggle
              checked={state.preferences.sound}
              onChange={(v) => state.setPrefs({ sound: v })}
              label="Ses efektleri"
              hint="Kutu açılışı ve tamamlama sesleri."
            />
            <div className="divider" />
            <div className="field">
              <span className="label">Kutu teması</span>
              <div className="scroll-x" style={{ margin: '6px 0 0', padding: '2px 0 4px' }}>
                {THEMES.map((t) => {
                  const owned = state.inventory.owned.includes(t.id) || t.price === 0;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => (owned ? state.equip('theme', t.id) : navigate('/magaza'))}
                      style={{ width: 108, textAlign: 'left' }}
                      aria-label={t.name}
                    >
                      <div className="theme-swatch" style={{ height: 56, background: t.boxGradient, ['--ribbon' as string]: t.ribbon }}>
                        <span className="theme-swatch__ribbon" />
                        {!owned && <span style={{ position: 'absolute', right: 6, top: 6, fontSize: 11 }}>🔒</span>}
                      </div>
                      <div className="tiny" style={{ marginTop: 5, color: state.inventory.equipped.theme === t.id ? 'var(--accent)' : undefined }}>
                        {t.name}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </Card>
        </section>

        <section id="bildirim">
          <SectionTitle title="Bildirimler" />
          <Card tight>
            <div className="row row--between" style={{ gap: 12 }}>
              <div className="row" style={{ gap: 10 }}>
                <Bell size={18} color="var(--accent)" />
                <div>
                  <div style={{ fontWeight: 650, fontSize: '0.9rem' }}>Günlük hatırlatma</div>
                  <div className="tiny">Günde en fazla 1 bildirim, sessiz saatler korunur.</div>
                </div>
              </div>
              <Chip tone={notifyState === 'granted' ? 'live' : 'accent'}>
                {notifyState === 'granted' ? 'açık' : notifyState === 'denied' ? 'kapalı' : 'izin yok'}
              </Chip>
            </div>
            <div className="row row--between" style={{ marginTop: 14 }}>
              <span className="label">Saat</span>
              <span className="pill pill--accent">{String(state.profile.notifyHour).padStart(2, '0')}:00</span>
            </div>
            <input
              type="range"
              min={8}
              max={22}
              value={state.profile.notifyHour}
              onChange={(e) => {
                const hour = Number(e.target.value);
                state.setProfile({ notifyHour: hour });
                if (isNative()) scheduleDailyReminder(hour, state.preferences.notifications !== false, false).catch(() => undefined);
              }}
              style={{ width: '100%', accentColor: 'var(--accent)', marginTop: 8 }}
              aria-label="Bildirim saati"
            />
            <Toggle
              checked={state.preferences.notifications !== false}
              onChange={(v) => {
                state.setPrefs({ notifications: v });
                if (isNative()) scheduleDailyReminder(state.profile.notifyHour, v, v).catch(() => undefined);
                state.notify(v ? 'Günlük hatırlatma açık.' : 'Günlük hatırlatma kapalı. Hiç bildirim gelmeyecek.', 'soft');
              }}
              label="Günlük hatırlatma"
              hint="Kapatırsan Kutucuk seni hiç aramaz. Açıkken günde en fazla bir kez."
            />
            <Toggle
              checked={state.profile.quietHours}
              onChange={(v) => state.setProfile({ quietHours: v })}
              label="Sessiz saatler"
              hint="23:00–08:00 arasında bildirim gönderilmez."
            />
            {isNative() && (
              <Toggle
                checked={state.preferences.focusLive !== false}
                onChange={(v) => {
                  state.setPrefs({ focusLive: v });
                  if (!v) void stopFocusLive();
                  state.notify(v ? 'Kilit ekranı odak sayacı açık.' : 'Kilit ekranı odak sayacı kapalı.', 'soft');
                }}
                label="Kilit ekranı odak sayacı"
                hint="Odak sayacı başlatınca kilit ekranında sessiz, canlı bir süre görünür. Günlük hatırlatmadan ayrıdır; ses veya ek bildirim üretmez."
              />
            )}
            <Button variant="soft" block style={{ marginTop: 8 }} onClick={requestNotifications} disabled={notifyState === 'granted'}>
              <Bell size={15} /> {notifyState === 'granted' ? 'Bildirim izni verildi' : 'Bildirim izni ver'}
            </Button>
            <p className="tiny" style={{ marginTop: 8 }}>
              {isNative()
                ? 'Telefonda yerel bildirim kullanılır: uygulama kapalıyken de günde en fazla bir hatırlatma gelir.'
                : 'Tarayıcı kısıtı nedeniyle hatırlatma yalnızca uygulama açıkken planlanır. Android uygulamasında gerçek yerel bildirim çalışır.'}
            </p>
            <div className="divider" />
            <div className="row row--between" style={{ gap: 10 }}>
              <div className="row" style={{ gap: 10 }}>
                <span style={{ fontSize: 18 }} aria-hidden>📱</span>
                <div>
                  <div style={{ fontWeight: 650, fontSize: '0.9rem' }}>Ana ekran widget'ı</div>
                  <div className="tiny">{isNative() ? 'Kotlin widget: görev, seri, kıvılcım ve canlı odak süresi.' : 'Android uygulamasında kullanılabilir.'}</div>
                </div>
              </div>
              <Button
                variant="soft"
                onClick={() => {
                  const task = getTask(state.days[dayKey()]?.taskId);
                  syncHomeWidget({
                    task: task?.text ?? 'Bugünün kutusu seni bekliyor.',
                    streak: state.streak.current,
                    sparks: state.economy.sparks,
                    done: state.days[dayKey()]?.status === 'tamamlandi' || state.days[dayKey()]?.status === 'kismen',
                  }).then(() => state.notify(isNative() ? 'Widget güncellendi.' : 'Widget yalnızca Android uygulamasında çalışır.', isNative() ? 'success' : 'soft'));
                }}
              >
                Güncelle
              </Button>
            </div>
          </Card>
        </section>

        <section id="bulut">
          <SectionTitle title="Bulut yedeği" />
          <Card tight>
            <div className="row" style={{ gap: 10, marginBottom: 12 }}>
              <span className="list-row__icon"><Cloud size={17} /></span>
              <div className="grow">
                <div style={{ fontWeight: 650, fontSize: '0.9rem' }}>{sessionEmail ?? 'Bağlı değil'}</div>
                <div className="tiny">
                  {CLOUD_ENABLED ? 'Supabase · AB (Frankfurt) · isteğe bağlı' : 'Bulut bağlantısı yapılandırılmadı'}
                </div>
              </div>
              {sessionEmail ? <Chip tone="live">bağlı</Chip> : <Chip>kapalı</Chip>}
            </div>

            {!sessionEmail ? (
              <>
                <div className="field">
                  <label className="label" htmlFor="email">E-posta</label>
                  <input
                    id="email"
                    className="input"
                    type="email"
                    autoComplete="email"
                    placeholder="ornek@eposta.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
                {sent && (
                  <div className="field" style={{ marginTop: 10 }}>
                    <label className="label" htmlFor="code">Doğrulama kodu (e-postandaki)</label>
                    <input
                      id="code"
                      className="input"
                      inputMode="numeric"
                      placeholder="12345678"
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                    />
                  </div>
                )}
                <Button variant="primary" block style={{ marginTop: 10 }} onClick={sent ? verify : sendMagic} disabled={busy || !CLOUD_ENABLED}>
                  <Mail size={16} /> {sent ? 'Kodu doğrula' : 'Bağlantı gönder'}
                </Button>
                <p className="tiny" style={{ marginTop: 8 }}>
                  Hesap açmak zorunlu değil. Bulut yedeği yalnızca metin ve istatistikleri saklar; fotoğraf ve ses
                  kayıtların hiçbir zaman yüklenmez.
                </p>
              </>
            ) : (
              <div className="stack gap-8">
                <Button variant="soft" block onClick={backup} disabled={busy}>
                  <CloudUpload size={16} /> Şimdi yedekle
                </Button>
                <Button variant="ghost" block onClick={restore} disabled={busy}>
                  <CloudDownload size={16} /> Yedeği geri yükle
                </Button>
                <div className="row" style={{ gap: 8 }}>
                  <Button
                    variant="ghost"
                    block
                    onClick={async () => {
                      const res = await deleteCloudSnapshot();
                      state.notify(res.message, res.ok ? 'soft' : 'soft');
                    }}
                  >
                    <Trash2 size={15} /> Yedeği sil
                  </Button>
                  <Button
                    variant="ghost"
                    block
                    onClick={async () => {
                      await signOutCloud();
                      setSessionEmail(null);
                      state.notify('Çıkış yapıldı.', 'soft');
                    }}
                  >
                    <LogOut size={15} /> Çıkış
                  </Button>
                </div>
                <p className="tiny">
                  <KeyRound size={11} style={{ verticalAlign: -1 }} /> Oturum yalnızca bu cihazda saklanır.
                </p>
              </div>
            )}
          </Card>
        </section>

        <section id="gizlilik">
          <SectionTitle title="Gizlilik ve veriler" />
          <Card tight>
            <div className="checklist">
              <div className="checklist__item"><ShieldCheck size={14} /><span>Fotoğraflar ve ses kayıtları cihazda kalır (IndexedDB).</span></div>
              <div className="checklist__item"><ShieldCheck size={14} /><span>Toplulukta yalnızca görev metni ve takma ad görünür.</span></div>
              <div className="checklist__item"><ShieldCheck size={14} /><span>Yorum yok, reklam takibi yok.</span></div>
              <div className="checklist__item"><ShieldCheck size={14} /><span>Konum kapalıyken hiçbir konum okunmaz. Açarsan koordinatlar cihazında kalır; Kutucuk görmez, saklamaz, satmaz.</span></div>
              <div className="checklist__item"><ShieldCheck size={14} /><span>Health Connect verisi cihazda okunur; sunucuya gönderilmez.</span></div>
              <div className="checklist__item"><ShieldCheck size={14} /><span>KVKK: veri indirme, düzeltme ve silme hakkın var.</span></div>
              <div className="checklist__item"><Cloud size={14} /><span>Oturum açıksa tamamlamalar sessizce yedeklenir (en fazla 5 dakikada bir).</span></div>
            </div>
            <div className="divider" />
            <div className="stack gap-8">
              <Button variant="ghost" block onClick={() => navigate('/saglik')}>
                <ShieldCheck size={16} /> Sağlık ve konum izinleri
              </Button>
              <Button variant="ghost" block onClick={exportData}>
                <Download size={16} /> Verilerimi indir (JSON)
              </Button>
              <Button
                variant="ghost"
                block
                onClick={() => {
                  if (!state.completions.length) {
                    state.notify('Henüz indirilecek kartpostal yok.', 'soft');
                    return;
                  }
                  const csv = `\ufeff${completionsToCsv(state.completions)}`;
                  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
                  const url = URL.createObjectURL(blob);
                  const link = document.createElement('a');
                  link.href = url;
                  link.download = `kutucuk-kartpostallar-${dayKey()}.csv`;
                  link.click();
                  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
                  state.notify('CSV indirildi.', 'success');
                }}
              >
                <Download size={16} /> Kartpostalları indir (CSV)
              </Button>
              <input ref={importRef} type="file" accept="application/json" hidden onChange={(e) => importData(e.target.files?.[0])} />
              <Button variant="ghost" block onClick={() => importRef.current?.click()}>
                <FileJson size={16} /> Yedekten geri yükle
              </Button>
              <Button variant="danger" block onClick={() => setConfirmDelete(true)}>
                <Trash2 size={16} /> Bu cihazdaki verileri sil
              </Button>
            </div>
          </Card>
        </section>

        <section id="tanilama">
          <SectionTitle title="Tanılama" />
          <Card tight>
            <div className="row" style={{ gap: 10 }}>
              <span className="list-row__icon"><Activity size={17} /></span>
              <div className="grow">
                <div style={{ fontWeight: 650, fontSize: '0.9rem' }}>Cihaz raporu</div>
                <div className="tiny">Kişisel içerik yok: yalnızca sürüm, platform ve sayaçlar.</div>
              </div>
              <Chip tone={errorCount ? 'accent' : 'live'}>{errorCount ? `${errorCount} hata` : 'temiz'}</Chip>
            </div>
            <div className="row" style={{ gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
              <Chip>v{diagnostics.version}</Chip>
              <Chip>{diagnostics.platform}{diagnostics.native ? ' · yerel' : ' · web'}</Chip>
              <Chip>{diagnostics.storageKB} KB</Chip>
              <Chip>{diagnostics.cloud ? 'bulut açık' : 'bulut kapalı'}</Chip>
            </div>
            <div className="stack gap-8" style={{ marginTop: 12 }}>
              <Button
                variant="ghost"
                block
                onClick={async () => {
                  const ok = await copyText(diagnosticsText(diagnostics));
                  state.notify(ok ? 'Tanılama raporu kopyalandı.' : 'Kopyalanamadı; metni seçip kopyalayabilirsin.', ok ? 'success' : 'soft');
                }}
              >
                Raporu kopyala
              </Button>
              {errorCount > 0 && (
                <Button
                  variant="quiet"
                  block
                  onClick={() => {
                    clearErrors();
                    setDiagTick((tick) => tick + 1);
                    state.notify('Hata kayıtları temizlendi.', 'soft');
                  }}
                >
                  Hata kayıtlarını temizle
                </Button>
              )}
            </div>
            <p className="legal" style={{ marginTop: 10 }}>
              Bir sorun yaşarsan bu raporu destek ekibine iletebilirsin. Rapor cihazından çıkmaz; sen kopyalamadıkça
              hiçbir yere gönderilmez.
            </p>
          </Card>
        </section>

        <section id="premium">
          <SectionTitle title="Kutucuk+" />
          <Card tight>
            <div className="row" style={{ gap: 10 }}>
              <span className="list-row__icon">👑</span>
              <div className="grow">
                <div style={{ fontWeight: 650, fontSize: '0.9rem' }}>{state.premium ? 'Premium etkin (prototip)' : 'Premium değil'}</div>
                <div className="tiny">İkinci kutu, 3 değiştirme, seri dondurma ×3, tüm temalar.</div>
              </div>
              <Button variant="soft" onClick={() => navigate('/premium')}>İncele</Button>
            </div>
            <div className="divider" />
            <Toggle
              checked={state.premium}
              onChange={(v) => {
                state.setPremium(v);
                state.notify(v ? 'Premium prototip modu açıldı.' : 'Premium kapatıldı.', 'soft');
              }}
              label="Prototip: Premium'u dene"
              hint="Ödeme entegrasyonu olmadan tüm premium özelliklerini denemek için."
            />
          </Card>
        </section>

        <section id="guncelleme">
          <SectionTitle title="Sürüm ve güncelleme" />
          <UpdateSettingsCard />
        </section>

        <section id="hakkinda">
          <SectionTitle title="Hakkında" />
          <Card tight>
            <div className="row row--between">
              <span className="small">Sürüm</span>
              <span className="tiny">{APP_VERSION} · MVP+</span>
            </div>
            <div className="row row--between" style={{ marginTop: 8 }}>
              <span className="small">Görev havuzu</span>
              <span className="tiny">{TASKS.length} görev · 6 kategori</span>
            </div>
            <div className="row row--between" style={{ marginTop: 8 }}>
              <span className="small">Altyapı</span>
              <span className="tiny">React + Supabase + Vercel</span>
            </div>
            <div className="row row--between" style={{ marginTop: 8 }}>
              <span className="small">Cihaz kimliği</span>
              <span className="tiny mono">{state.social.deviceId.slice(0, 14)}…</span>
            </div>
            <div className="divider" />
            <p className="legal">
              Kutucuk; küçük günlük eylemleri teşvik eden bir alışkanlık uygulamasıdır. Terapi, teşhis veya tedavi
              aracı değildir. İçerik editör ve psikolog danışman gözetiminde hazırlanır. Acil durumlarda 112’yi ara.
            </p>
            <div className="row center" style={{ gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
              <Chip><Smartphone size={12} /> PWA</Chip>
              <Chip><Eye size={12} /> KVKK</Chip>
              <Chip><Flame size={12} /> Esnek seri</Chip>
              <Chip><Vibrate size={12} /> Haptik</Chip>
              <Chip><Volume2 size={12} /> Ses</Chip>
            </div>
            <Button variant="danger" block style={{ marginTop: 14 }} onClick={() => setConfirmReset(true)}>
              <Trash2 size={15} /> İlerlemeyi sıfırla (yeniden başla)
            </Button>
          </Card>
        </section>
      </div>

      <Sheet open={confirmDelete} onClose={() => setConfirmDelete(false)} title="Bu cihazdaki ilerleme silinsin mi?" eyebrow="Geri alınamaz">
        <div className="stack gap-14">
          <p className="small muted" style={{ margin: 0 }}>
            Tüm görevlerin, kartpostalların, fotoğrafların ve rozetlerin bu cihazdan silinir. Sosyal hesabın,
            arkadaşlıkların ve bulut yedeğin silinmez; onlar için Hesap ekranındaki “Hesabı sil” akışını kullan.
          </p>
          <Button variant="danger" block onClick={removeEverything}>Evet, ilerlemeyi sil</Button>
          <Button variant="quiet" block onClick={() => setConfirmDelete(false)}>Vazgeç</Button>
        </div>
      </Sheet>

      <Sheet open={confirmReset} onClose={() => setConfirmReset(false)} title="Yeniden başla" eyebrow="Sıfırla">
        <div className="stack gap-14">
          <p className="small muted" style={{ margin: 0 }}>İlerlemen sıfırlanır ve tanışma ekranı yeniden açılır. Fotoğrafların cihazda kalır.</p>
          <Button
            variant="primary"
            block
            onClick={() => {
              state.resetAll();
              setConfirmReset(false);
              navigate('/onboarding', { replace: true });
            }}
          >
            Sıfırla ve baştan başla
          </Button>
          <Button variant="quiet" block onClick={() => setConfirmReset(false)}>Vazgeç</Button>
        </div>
      </Sheet>
    </div>
  );
}
