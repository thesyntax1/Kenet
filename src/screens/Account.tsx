import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AtSign, BadgeCheck, Check, Cloud, ShieldAlert, Trash2, UserRound } from 'lucide-react';
import { Button, Card, Chip, ScreenHeader, SectionTitle, Sheet } from '../components/ui';
import { CareerGrid } from '../components/CareerGrid';
import { ProfileBackdrop } from '../components/ProfileBackdrop';
import { AVATARS } from '../data/boxes';
import { BADGES, BADGE_BY_ID } from '../data/badges';
import { PROFILE_BACKDROPS } from '../data/profileLooks';
import { careerStats } from '../engine/career';
import { BIO_MAX, cleanBio, cleanDisplayName, normalizeUsername, usernameProblem } from '../lib/account';
import { clearMedia } from '../lib/media';
import { claimUsername, deleteRemoteAccount, SOCIAL_ENABLED } from '../lib/friends';
import { CLOUD_ENABLED, deleteCloudSnapshot, signOutCloud } from '../lib/supabase';
import { levelInfo } from '../data/levels';
import { useGame } from '../store/useGame';

export function AccountScreen() {
  const navigate = useNavigate();
  const state = useGame();
  const [name, setName] = useState(state.social.displayName);
  const [username, setUsername] = useState(state.social.username);
  const [bio, setBio] = useState(state.social.bio);
  const [busy, setBusy] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteWord, setDeleteWord] = useState('');
  const avatar = AVATARS.find((item) => item.id === state.inventory.equipped.avatar) ?? AVATARS[0];
  const level = levelInfo(state.economy.xp);
  const badge = state.social.showcaseBadge ? BADGE_BY_ID[state.social.showcaseBadge] : null;
  const career = careerStats(state);
  const earned = BADGES.filter((item) => state.badges[item.id]);
  const normalizedUsername = normalizeUsername(username);
  const usernameIssue = usernameProblem(normalizedUsername);
  const deleteReady = deleteWord.trim().toLocaleUpperCase('tr-TR') === 'SİL';

  const saveIdentity = () => {
    const displayName = cleanDisplayName(name);
    if (!displayName) {
      state.notify('Görünen ad boş olamaz.', 'soft');
      return;
    }
    state.updateAccount({ displayName, bio: cleanBio(bio) });
    setName(displayName);
    setBio(cleanBio(bio));
    state.notify('Profilin güncellendi.', 'success');
  };

  const saveUsername = async () => {
    if (normalizedUsername === state.social.username && !SOCIAL_ENABLED) {
      state.notify('Kullanıcı adı zaten bu.', 'soft');
      return;
    }
    if (usernameIssue) {
      state.notify(usernameIssue, 'soft');
      return;
    }
    if (!SOCIAL_ENABLED) {
      state.updateAccount({ username: normalizedUsername });
      state.notify('Kullanıcı adı bu cihazda kaydedildi. Paylaşılan profillerde görünmesi için bulut bağlantısı gerekir.', 'soft');
      return;
    }
    setBusy(true);
    const result = await claimUsername(state.social.deviceId, state.social.accountToken, normalizedUsername);
    setBusy(false);
    if (result.ok) {
      const accepted = normalizeUsername(result.username ?? normalizedUsername);
      state.updateAccount({ username: accepted });
      setUsername(accepted);
      state.notify('Kullanıcı adı güncellendi.', 'success');
    } else {
      state.notify(result.message, 'soft');
    }
  };

  const removeAccount = async () => {
    if (!deleteReady || busy) return;
    setBusy(true);
    if (SOCIAL_ENABLED) {
      const remote = await deleteRemoteAccount(state.social.deviceId, state.social.accountToken);
      if (!remote.ok) {
        setBusy(false);
        state.notify(remote.message, 'soft');
        return;
      }
    }
    if (CLOUD_ENABLED) {
      await deleteCloudSnapshot().catch(() => undefined);
      await signOutCloud().catch(() => undefined);
    }
    await clearMedia().catch(() => undefined);
    state.deleteAccountLocal();
    setBusy(false);
    setDeleteOpen(false);
    navigate('/onboarding', { replace: true });
  };

  return (
    <div className="screen screen--no-tabs account-screen">
      <ScreenHeader
        title="Hesap"
        subtitle="Topluluk kimliğin · cihazında kalır"
        back={() => navigate('/profil')}
        right={<Chip tone={SOCIAL_ENABLED ? 'accent' : 'soft'}><UserRound size={11} /> {SOCIAL_ENABLED ? 'bağlı' : 'yerel'}</Chip>}
      />

      <Card glow className="profile-hero account-preview">
        <ProfileBackdrop id={state.social.backdrop} />
        <div className="profile-hero__content">
          <div className="row" style={{ gap: 13 }}>
            <span className="avatar avatar--lg" aria-hidden>{avatar.emoji}</span>
            <div className="grow" style={{ minWidth: 0 }}>
              <div className="eyebrow">{level.tier} · arkadaşların böyle görür</div>
              <h2 className="h2" style={{ margin: '2px 0 2px', fontSize: '1.34rem' }}>{cleanDisplayName(name) || state.social.displayName}</h2>
              <div className="tiny account-handle">
                {normalizedUsername ? `@${normalizedUsername}` : 'henüz kullanıcı adı yok'} · {level.title}
              </div>
            </div>
          </div>
          {bio.trim() ? <p className="profile-bio">{cleanBio(bio)}</p> : null}
          {badge ? (
            <span className="profile-showcase">
              <span aria-hidden>{badge.icon}</span> {badge.name}
            </span>
          ) : null}
        </div>
      </Card>

      <SectionTitle title="Kimlik" action={<span className="tiny">arkadaşlarına görünür</span>} />
      <Card className="account-form">
        <div className="field">
          <label className="label" htmlFor="account-name">Görünen ad</label>
          <input
            id="account-name"
            className="input"
            value={name}
            maxLength={24}
            onChange={(event) => setName(event.target.value)}
            placeholder="ör. Gece Yolcusu"
          />
          <span className="tiny">En fazla 24 karakter. Gerçek adını kullanmak zorunda değilsin.</span>
        </div>

        <div className="field">
          <span className="label">Avatar</span>
          <div className="row row--wrap account-avatars" style={{ gap: 7 }}>
            {AVATARS.map((item) => {
              const owned = state.inventory.owned.includes(item.id) || item.price === 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  className="avatar"
                  style={{
                    opacity: owned ? 1 : 0.35,
                    borderColor: state.inventory.equipped.avatar === item.id ? 'var(--accent)' : undefined,
                  }}
                  onClick={() => (owned ? state.equip('avatar', item.id) : navigate('/magaza'))}
                  aria-label={owned ? item.name : `${item.name} (kilitli, mağazada açılır)`}
                >
                  {item.emoji}
                </button>
              );
            })}
          </div>
          <span className="tiny">Kilitli avatarlar mağazada açılır.</span>
        </div>

        <div className="field">
          <label className="label" htmlFor="account-username">Kullanıcı adı</label>
          <div className="account-inline">
            <span className="account-at" aria-hidden><AtSign size={15} /></span>
            <input
              id="account-username"
              className="input"
              value={username}
              maxLength={20}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              onChange={(event) => setUsername(event.target.value)}
              placeholder="kucuk_kutu"
            />
            <Button variant="soft" onClick={() => void saveUsername()} disabled={busy || Boolean(usernameIssue)}>
              Kaydet
            </Button>
          </div>
          <span className="tiny">
            {usernameIssue ?? '3–20 karakter; küçük harf, sayı ve alt çizgi. Herkese açık profilde görünür.'}
          </span>
        </div>

        <div className="field">
          <label className="label" htmlFor="account-bio">Kısa biyografi</label>
          <textarea
            id="account-bio"
            className="input account-bio"
            value={bio}
            maxLength={BIO_MAX}
            rows={3}
            onChange={(event) => setBio(event.target.value)}
            placeholder="Kendini bir cümleyle anlat. İstemezsen boş bırak."
          />
          <span className="tiny">{BIO_MAX - bio.length} karakter kaldı · yalnızca arkadaşların görür</span>
        </div>

        <Button variant="primary" block onClick={saveIdentity}>
          <Check size={15} /> Kimliği kaydet
        </Button>
      </Card>

      <SectionTitle title="Canlı fon" action={<span className="tiny">cihazda üretilir</span>} />
      <Card className="account-backdrops">
        <div className="backdrop-grid">
          {PROFILE_BACKDROPS.map((look) => (
            <button
              key={look.id}
              type="button"
              className={`backdrop-choice ${state.social.backdrop === look.id ? 'is-active' : ''}`}
              onClick={() => state.updateAccount({ backdrop: look.id })}
              aria-pressed={state.social.backdrop === look.id}
            >
              <ProfileBackdrop id={look.id} />
              <span className="backdrop-choice__name">{look.name}</span>
              <span className="backdrop-choice__hint">{look.hint}</span>
            </button>
          ))}
        </div>
        <p className="tiny" style={{ margin: '10px 2px 0' }}>
          Fotoğraf yüklemez; renkler cihazında yavaşça kayar. Arkadaşların yalnızca seçtiğin fonun adını ve rengini görür.
        </p>
      </Card>

      <SectionTitle title="Profil rozeti" action={<span className="tiny">{earned.length} kazanıldı</span>} />
      <Card className="account-badges">
        {earned.length ? (
          <div className="account-badge-grid">
            <button
              type="button"
              className={`account-badge ${!state.social.showcaseBadge ? 'is-active' : ''}`}
              onClick={() => state.updateAccount({ showcaseBadge: null })}
            >
              <span className="account-badge__icon" aria-hidden>·</span>
              <span className="tiny">Rozet yok</span>
            </button>
            {earned.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`account-badge ${state.social.showcaseBadge === item.id ? 'is-active' : ''}`}
                onClick={() => state.updateAccount({ showcaseBadge: item.id })}
                aria-pressed={state.social.showcaseBadge === item.id}
              >
                <span className="account-badge__icon" aria-hidden>{item.icon}</span>
                <span className="tiny">{item.name}</span>
              </button>
            ))}
          </div>
        ) : (
          <div className="center" style={{ flexDirection: 'column', gap: 6, padding: 12 }}>
            <span className="small">İlk rozetin ilk görevle gelir.</span>
            <Button variant="soft" onClick={() => navigate('/')}>Kutunu aç</Button>
          </div>
        )}
        <p className="tiny" style={{ margin: '10px 2px 0' }}>
          Seçtiğin rozet adının yanında görünür; yalnızca gerçekten kazandığın rozetler seçilebilir.
        </p>
      </Card>

      <SectionTitle title="Kariyer" action={<Chip tone="soft"><BadgeCheck size={11} /> {career.badges}/{BADGES.length}</Chip>} />
      <Card className="account-career">
        <CareerGrid career={career} />
        <p className="tiny" style={{ margin: '10px 2px 0' }}>
          {career.activeDays} aktif gün · {career.joinedDays} gündür Kutucuk'ta. Arkadaşların bu özeti profilinde görür.
        </p>
      </Card>

      <SectionTitle title="Hesap" action={<span className="tiny">dikkatli ol</span>} />
      <Card className="account-danger">
        <div className="row" style={{ gap: 10, alignItems: 'flex-start' }}>
          <span className="account-danger__mark" aria-hidden><ShieldAlert size={17} /></span>
          <div className="grow">
            <div className="small strong">Hesabı ve tüm verileri sil</div>
            <div className="tiny">
              Görevler, anılar, fotoğraflar, rozetler ve sosyal oyuncu kaydı silinir. Arkadaşlıklar ve kulüp üyeliğin
              kaldırılır. Bu işlem geri alınamaz.
            </div>
          </div>
        </div>
        <Button variant="danger" block style={{ marginTop: 12 }} onClick={() => { setDeleteWord(''); setDeleteOpen(true); }}>
          <Trash2 size={15} /> Hesabı sil
        </Button>
        <div className="row" style={{ gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
          <Chip tone="soft"><Cloud size={11} /> {CLOUD_ENABLED ? 'bulut yedeği de silinir' : 'bulut kapalı'}</Chip>
          <Chip tone="soft">yeniden başlarsın</Chip>
        </div>
      </Card>

      <Sheet open={deleteOpen} onClose={() => setDeleteOpen(false)} title="Hesabı sil" eyebrow="Geri alınamaz">
        <div className="stack gap-14">
          <p className="small muted" style={{ margin: 0 }}>
            Bu cihazdaki tüm görevler, kartpostallar, fotoğraflar, günlük notları ve rozetler silinecek. Sosyal
            hesabın, arkadaşlıkların ve kulüp üyeliğin de kaldırılacak. Kulüp sahibiysen kulüp en eski üyeye devredilir.
            Onaylamak için aşağıya <strong>SİL</strong> yaz.
          </p>
          <input
            className="input"
            value={deleteWord}
            onChange={(event) => setDeleteWord(event.target.value)}
            placeholder="SİL"
            aria-label="Silmeyi onaylamak için SİL yaz"
          />
          <Button variant="danger" block disabled={!deleteReady || busy} onClick={() => void removeAccount()}>
            <Trash2 size={15} /> {busy ? 'siliniyor…' : 'Evet, hesabımı sil'}
          </Button>
          <Button variant="quiet" block onClick={() => setDeleteOpen(false)}>Vazgeç</Button>
        </div>
      </Sheet>
    </div>
  );
}
