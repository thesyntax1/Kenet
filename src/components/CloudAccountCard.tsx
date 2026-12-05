import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Cloud, CloudDownload, CloudUpload, KeyRound, Lock, LogOut, Mail, ShieldCheck } from 'lucide-react';
import type { Session } from '@supabase/supabase-js';
import { Button, Card, Chip, Segmented } from './ui';
import { useGame } from '../store/useGame';
import { linkPlayerToAccount } from '../lib/friends';
import { blockCloudAutosave, cloudAutosaveAllowed, cloudSnapshot } from '../lib/snapshot';
import {
  CLOUD_ENABLED,
  currentSession,
  loadCloudSnapshot,
  onAuthChange,
  saveCloudSnapshot,
  sendPasswordReset,
  signInWithPassword,
  signOutCloud,
  signUpWithPassword,
  updatePassword,
} from '../lib/supabase';
import type { AppState } from '../types';

function when(iso?: string): string {
  if (!iso) return 'henüz yok';
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return 'henüz yok';
  return date.toLocaleString('tr-TR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

/** Hesap girişi ve hesaba bağlı yedek. Yerel çalışma bozulmaz; bulut isteğe bağlıdır. */
export function CloudAccountCard({ compact = false }: { compact?: boolean }) {
  const state = useGame();
  const navigate = useNavigate();
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [mode, setMode] = useState<'giris' | 'kayit'>('giris');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [cloudAt, setCloudAt] = useState<string | null>(null);
  const [cloudExists, setCloudExists] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [autosavePaused, setAutosavePaused] = useState(!cloudAutosaveAllowed());
  const [passOpen, setPassOpen] = useState(false);
  const [newPassword, setNewPassword] = useState('');

  const refreshCloud = async (): Promise<{ ok: boolean; data?: Partial<AppState> | null; message: string; updatedAt?: string }> => {
    try {
      const res = await loadCloudSnapshot<Partial<AppState>>();
      if (res.ok) {
        setCloudExists(Boolean(res.data));
        setCloudAt(res.updatedAt ?? null);
      } else {
        setCloudExists(false);
        setCloudAt(null);
        blockCloudAutosave(true);
        setAutosavePaused(true);
      }
      return res;
    } catch {
      setCloudExists(false);
      setCloudAt(null);
      blockCloudAutosave(true);
      setAutosavePaused(true);
      return { ok: false, data: null, message: 'Bulut bağlantısı kurulamadı.' };
    }
  };

  useEffect(() => {
    let active = true;
    currentSession().then((next) => {
      if (!active) return;
      setSession(next);
      setReady(true);
      if (next) void refreshCloud();
    }).catch(() => {
      if (active) setReady(true);
    });
    const off = onAuthChange((next) => setSession(next));
    return () => {
      active = false;
      off();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const afterAuth = async (next: Session) => {
    setSession(next);
    setEmail(next.user.email ?? '');
    setPassword('');
    setError('');
    const cloud = await refreshCloud();
    const hasLocal = useGame.getState().completions.length > 0 || useGame.getState().profile.onboardingDone;
    if (!cloud.ok) {
      // Okunamayan bulutun üzerine yerel durumu yazma.
      blockCloudAutosave(true);
      setAutosavePaused(true);
      state.notify('Giriş yapıldı ama bulut yedeği okunamadı. Eski yedeğin ezilmemesi için yazma durduruldu; sayfayı yenileyip tekrar dene.', 'soft');
      return;
    }
    if (cloud.data && !hasLocal) {
      blockCloudAutosave(false);
      setAutosavePaused(false);
      const result = state.importState(cloud.data);
      await linkCurrentPlayer().catch(() => undefined);
      state.notify(result.ok ? 'Hesabındaki yedek bu cihaza yüklendi.' : result.message, result.ok ? 'success' : 'soft');
      if (result.ok) navigateHome();
      return;
    }
    if (cloud.data) {
      blockCloudAutosave(true);
      setAutosavePaused(true);
      await linkCurrentPlayer().catch(() => undefined);
      state.notify('Hesabına bağlandın. Bu cihazdaki veriler korunuyor; otomatik yazma, sen seçene kadar durduruldu.', 'success');
      return;
    }
    blockCloudAutosave(false);
    setAutosavePaused(false);
    const saved = await saveCloudSnapshot(cloudSnapshot());
    await linkCurrentPlayer().catch(() => undefined);
    state.notify(saved.ok ? 'Hesap açıldı ve bu cihazdaki ilerleme yedeklendi.' : saved.message, saved.ok ? 'success' : 'soft');
    await refreshCloud();
  };

  const linkCurrentPlayer = () => {
    const current = useGame.getState();
    return linkPlayerToAccount(current.social.deviceId, current.social.accountToken);
  };

  const navigateHome = () => navigate('/');

  const submit = async () => {
    setError('');
    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(cleanEmail)) {
      setError('Geçerli bir e-posta yaz.');
      return;
    }
    if (password.length < 6) {
      setError('Şifre en az 6 karakter olmalı.');
      return;
    }
    setBusy(true);
    try {
      const result = mode === 'kayit'
        ? await signUpWithPassword(cleanEmail, password)
        : await signInWithPassword(cleanEmail, password);
      if (!result.ok || !result.session) {
        setError(result.message);
        return;
      }
      await afterAuth(result.session);
    } catch {
      setError('Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene.');
    } finally {
      setBusy(false);
    }
  };

  const backUp = async () => {
    setBusy(true);
    try {
      const res = await saveCloudSnapshot(cloudSnapshot());
      if (res.ok) {
        blockCloudAutosave(false);
        setAutosavePaused(false);
      }
      state.notify(res.message, res.ok ? 'success' : 'soft');
      if (res.ok) await refreshCloud();
    } catch {
      state.notify('Yedek yazılamadı. Bağlantını kontrol edip tekrar dene.', 'soft');
    } finally {
      setBusy(false);
    }
  };

  const restore = async () => {
    setBusy(true);
    setRestoring(true);
    try {
      const res = await loadCloudSnapshot<Partial<AppState>>();
      if (res.ok && res.data) {
        const result = state.importState(res.data);
        if (result.ok) {
          blockCloudAutosave(false);
          setAutosavePaused(false);
          await linkCurrentPlayer().catch(() => undefined);
        }
        state.notify(result.ok ? 'Bulut yedeği bu cihaza yüklendi.' : result.message, result.ok ? 'success' : 'soft');
        if (result.ok) navigateHome();
      } else {
        state.notify(res.message, 'soft');
      }
    } catch {
      state.notify('Bulut yedeği yüklenemedi. Bağlantını kontrol edip tekrar dene.', 'soft');
    } finally {
      setBusy(false);
      setRestoring(false);
    }
  };

  const changePassword = async () => {
    setBusy(true);
    try {
      const res = await updatePassword(newPassword);
      state.notify(res.message, res.ok ? 'success' : 'soft');
      if (res.ok) { setNewPassword(''); setPassOpen(false); }
    } catch {
      state.notify('Şifre güncellenemedi. Bağlantını kontrol edip tekrar dene.', 'soft');
    } finally {
      setBusy(false);
    }
  };

  const forgotPassword = async () => {
    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(cleanEmail)) {
      setError('Önce e-posta adresini yaz.');
      return;
    }
    setBusy(true);
    try {
      const res = await sendPasswordReset(cleanEmail);
      setError(res.ok ? '' : res.message);
      if (res.ok) state.notify(res.message, 'success');
    } catch {
      setError('Şifre yenileme e-postası gönderilemedi. Tekrar dene.');
    } finally {
      setBusy(false);
    }
  };

  const signOut = async () => {
    try {
      await signOutCloud();
      setSession(null);
      setCloudExists(false);
      setCloudAt(null);
      setPassword('');
      state.notify('Çıkış yapıldı. Yerel ilerleme bu cihazda duruyor.', 'soft');
    } catch {
      state.notify('Çıkış yapılamadı. Tekrar dene.', 'soft');
    }
  };

  if (!CLOUD_ENABLED) {
    return (
      <Card className="cloud-account">
        <div className="cloud-account__top">
          <span className="cloud-account__mark" aria-hidden><Cloud size={19} /></span>
          <div className="grow">
            <div className="eyebrow">Hesap</div>
            <div className="small strong">Bulut bağlantısı yapılandırılmadı.</div>
          </div>
        </div>
        <p className="tiny" style={{ margin: '10px 0 0' }}>Yerel ilerleme çalışmaya devam ediyor. Uygulama yapılandırıldığında hesapla eşitlenir.</p>
      </Card>
    );
  }

  if (!ready) {
    return (
      <Card className="cloud-account">
        <div className="cloud-account__top">
          <span className="cloud-account__mark" aria-hidden><Cloud size={19} /></span>
          <div className="grow">
            <div className="eyebrow">Hesap</div>
            <div className="small strong">Oturum kontrol ediliyor…</div>
          </div>
        </div>
      </Card>
    );
  }

  if (session) {
    return (
      <Card className="cloud-account cloud-account--in">
        <div className="cloud-account__top">
          <span className="cloud-account__mark cloud-account__mark--live" aria-hidden><Check size={19} /></span>
          <div className="grow" style={{ minWidth: 0 }}>
            <div className="eyebrow">Hesap · bağlı</div>
            <div className="small strong ellipsis">{session.user.email}</div>
            <div className="tiny">
              {autosavePaused ? 'Otomatik yedek duraklatıldı — bu cihazı mı, bulutu mu kullanacağını seç.' : 'İlerleme hesabına yedekleniyor.'}
            </div>
          </div>
          <Chip tone="live"><ShieldCheck size={11} /> açık</Chip>
        </div>

        <div className="cloud-account__facts">
          <div>
            <span className="cloud-account__fact-label">Son yedek</span>
            <strong>{when(cloudAt ?? undefined)}</strong>
          </div>
          <div>
            <span className="cloud-account__fact-label">Kapsam</span>
            <strong>Görevler · seri · rozetler</strong>
          </div>
        </div>

        {!compact && (
          <div className="cloud-account__actions">
            <Button variant="primary" block onClick={() => void backUp()} disabled={busy}>
              <CloudUpload size={16} /> {busy ? 'Yedekleniyor…' : 'Şimdi yedekle'}
            </Button>
            <Button variant="ghost" block onClick={() => void restore()} disabled={busy || !cloudExists}>
              <CloudDownload size={16} /> {restoring ? 'Yükleniyor…' : 'Buluttan yükle'}
            </Button>
          </div>
        )}

        {passOpen && (
          <div className="cloud-account__pass">
            <label className="label" htmlFor="cloud-new-pass">Yeni şifre</label>
            <div className="cloud-account__passrow">
              <input
                id="cloud-new-pass"
                className="input"
                type="password"
                autoComplete="new-password"
                placeholder="en az 6 karakter"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                onKeyDown={(event) => { if (event.key === 'Enter') void changePassword(); }}
              />
              <Button variant="soft" onClick={() => void changePassword()} disabled={busy}>Kaydet</Button>
            </div>
          </div>
        )}

        <div className="cloud-account__foot">
          <span><KeyRound size={12} /> Günlük yazıları ve fotoğraflar yüklenmez.</span>
          <span className="cloud-account__footlinks">
            <button type="button" onClick={() => setPassOpen((open) => !open)}>
              <Lock size={12} /> {passOpen ? 'Kapat' : 'Şifre'}
            </button>
            <button type="button" onClick={() => void signOut()}>
              <LogOut size={12} /> Çıkış
            </button>
          </span>
        </div>
      </Card>
    );
  }

  return (
    <Card className="cloud-account">
      <div className="cloud-account__top">
        <span className="cloud-account__mark" aria-hidden><Cloud size={19} /></span>
        <div className="grow">
          <div className="eyebrow">Hesap · isteğe bağlı</div>
          <div className="small strong">İlerlemeni hesabına bağla.</div>
        </div>
      </div>
      <p className="cloud-account__lead">
        Kutu geçmişin, serin ve rozetlerin hesabında saklanır. Yeni bir cihazda aynı e-posta ile devam edersin.
      </p>

      <Segmented
        label="Giriş veya yeni hesap"
        value={mode}
        onChange={(next) => { setMode(next); setError(''); }}
        items={[
          { id: 'giris', label: 'Giriş yap' },
          { id: 'kayit', label: 'Hesap oluştur' },
        ]}
      />

      <div className="field" style={{ marginTop: 14 }}>
        <label className="label" htmlFor={`cloud-email-${compact ? 'c' : 'f'}`}>E-posta</label>
        <input
          id={`cloud-email-${compact ? 'c' : 'f'}`}
          className="input"
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="ornek@eposta.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
      </div>
      <div className="field" style={{ marginTop: 10 }}>
        <label className="label" htmlFor={`cloud-pass-${compact ? 'c' : 'f'}`}>Şifre</label>
        <input
          id={`cloud-pass-${compact ? 'c' : 'f'}`}
          className="input"
          type="password"
          autoComplete={mode === 'kayit' ? 'new-password' : 'current-password'}
          placeholder="en az 6 karakter"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          onKeyDown={(event) => { if (event.key === 'Enter') void submit(); }}
        />
      </div>

      {error && <p className="cloud-account__error" role="alert">{error}</p>}

      <Button variant="primary" block style={{ marginTop: 12 }} onClick={() => void submit()} disabled={busy}>
        <Mail size={16} /> {busy ? 'Bağlanıyor…' : mode === 'kayit' ? 'Hesabı oluştur' : 'Giriş yap'}
      </Button>

      {mode === 'giris' && (
        <button type="button" className="cloud-account__textlink" onClick={() => void forgotPassword()} disabled={busy}>
          Şifremi unuttum
        </button>
      )}

      <p className="cloud-account__note">
        Hesap açmak zorunlu değil. Fotoğraflar, ses kayıtları ve günlük yazıları hiçbir zaman buluta gitmez. Şifren
        yalnızca Supabase Auth tarafından saklanır.
      </p>
    </Card>
  );
}
