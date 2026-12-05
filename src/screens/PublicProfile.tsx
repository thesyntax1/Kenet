import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowRight, Share2, Sparkles } from 'lucide-react';
import { Button, Card, Chip, ScreenHeader, SectionTitle, Stat } from '../components/ui';
import { CareerGrid } from '../components/CareerGrid';
import { ProfileBackdrop } from '../components/ProfileBackdrop';
import { ProfileStatus } from '../components/ProfileStatus';
import { BADGE_BY_ID } from '../data/badges';
import { levelInfo } from '../data/levels';
import { careerFromUnknown } from '../engine/career';
import { cleanDisplayName, normalizeUsername, usernameProblem } from '../lib/account';
import { fetchPublicProfile, SOCIAL_ENABLED, type PublicProfileRow } from '../lib/friends';
import { localPublicProfile } from '../lib/publicProfile';
import { profileLink, shareOrCopy } from '../lib/share';
import { useGame } from '../store/useGame';

export function PublicProfileScreen() {
  const navigate = useNavigate();
  const { username } = useParams();
  const state = useGame();
  const handle = normalizeUsername(username ?? '');
  const invalid = !handle || Boolean(usernameProblem(handle));
  const own = state.social.username === handle ? localPublicProfile(state) : null;
  const [remote, setRemote] = useState<PublicProfileRow | null>(null);
  const [loading, setLoading] = useState(!own && !invalid);
  const [message, setMessage] = useState(invalid ? 'Bu kullanıcı adı geçerli değil.' : '');

  useEffect(() => {
    if (!handle || invalid) return;
    const local = localPublicProfile(useGame.getState());
    if (local?.username === handle) {
      setLoading(false);
      return;
    }
    if (!SOCIAL_ENABLED) {
      setLoading(false);
      setMessage('Bu profil için bulut bağlantısı gerek. Kutucuk senin cihazında çalışmaya devam ediyor.');
      return;
    }
    let alive = true;
    setLoading(true);
    fetchPublicProfile(handle).then((result) => {
      if (!alive) return;
      if (result.ok && result.profile) setRemote(result.profile);
      else setMessage(result.message);
      setLoading(false);
    });
    return () => {
      alive = false;
    };
  }, [handle, invalid]);

  const profile = own ?? remote;
  const career = profile ? careerFromUnknown(profile.career) : null;
  const level = levelInfo(profile?.xp ?? 0);

  const share = async () => {
    const result = await shareOrCopy({
      title: `@${handle} · Kutucuk`,
      text: `${profile ? cleanDisplayName(profile.display_name) : `@${handle}`} · Kutucuk'ta küçük bir kutu.`,
      url: profileLink(handle),
    });
    if (result === 'copied') state.notify('Profil bağlantısı kopyalandı.', 'success');
    else if (result === 'failed') state.notify('Bağlantı paylaşılamadı.', 'soft');
  };

  const isOwn = Boolean(own);
  const destination = isOwn ? '/hesap' : state.profile.onboardingDone ? '/' : '/onboarding';
  const destinationLabel = isOwn ? 'Hesabımı düzenle' : state.profile.onboardingDone ? 'Kendi kutuma dön' : 'Kendi kutunu aç';

  return (
    <div className="screen screen--no-tabs public-profile">
      <ScreenHeader
        title={`@${handle}`}
        subtitle={isOwn ? 'Profilin böyle görünüyor' : 'Kutucuk profili'}
        back={() => navigate('/')}
        right={
          <button type="button" className="btn btn--icon btn--ghost" onClick={() => void share()} aria-label="Profili paylaş">
            <Share2 size={18} />
          </button>
        }
      />

      {loading ? (
        <Card className="public-profile__state">
          <span className="tiny">Profil getiriliyor…</span>
        </Card>
      ) : profile && career ? (
        <div className="stack gap-14">
          <Card glow className="profile-hero">
            <ProfileBackdrop id={profile.backdrop} />
            <div className="profile-hero__content">
              <div className="row" style={{ gap: 14 }}>
                <span className="avatar avatar--lg" aria-hidden>{profile.avatar || '🎁'}</span>
                <div className="grow" style={{ minWidth: 0 }}>
                  <div className="eyebrow">{isOwn ? 'Sen' : 'Kutucuk'} · {level.tier}</div>
                  <h2 className="h2" style={{ fontSize: '1.35rem', margin: '2px 0' }}>
                    {cleanDisplayName(profile.display_name) || 'Anonim Kutu'}
                  </h2>
                  <div className="small muted profile-handle">
                    @{profile.username} · {level.title} · Seviye {level.level}
                  </div>
                </div>
              </div>
              {profile.bio ? <p className="profile-bio">{profile.bio}</p> : null}
              <ProfileStatus text={profile.status_text} emoji={profile.status_emoji} until={profile.status_until} />
              {profile.badge_id && BADGE_BY_ID[profile.badge_id] ? (
                <span className="profile-showcase">
                  <span aria-hidden>{BADGE_BY_ID[profile.badge_id].icon}</span> {BADGE_BY_ID[profile.badge_id].name}
                </span>
              ) : null}
            </div>
          </Card>

          <div className="stats-row">
            <Stat value={profile.total} label="görev" />
            <Stat value={profile.streak} label="günlük seri" />
            <Stat value={profile.weekly} label="bu hafta" />
          </div>

          <section>
            <SectionTitle title="Kariyer" action={<Chip tone="soft">{career.badges}/{career.badgesTotal} rozet</Chip>} />
            <Card tight>
              <CareerGrid career={career} />
              <p className="tiny" style={{ margin: '9px 2px 0' }}>
                {career.activeDays} aktif gün · {career.distinct} farklı görev · {career.joinedDays} gündür Kutucuk'ta.
              </p>
            </Card>
          </section>

          <Card className="public-profile__note">
            <div className="row" style={{ gap: 10, alignItems: 'flex-start' }}>
              <Sparkles size={16} color="var(--accent)" style={{ flex: 'none', marginTop: 2 }} />
              <div className="grow">
                <div className="small strong">Bu profil yalnızca görünenleri paylaşır.</div>
                <p className="tiny" style={{ margin: '4px 0 0' }}>
                  Görev metinleri, günlük notları, fotoğraflar ve sesler asla görünmez. Durumun yedi gün sonra kendiliğinden kaybolur.
                </p>
              </div>
            </div>
            <Button variant="primary" block style={{ marginTop: 12 }} onClick={() => navigate(destination)}>
              {destinationLabel} <ArrowRight size={15} />
            </Button>
          </Card>
        </div>
      ) : (
        <Card className="public-profile__state">
          <div className="eyebrow">Profil bulunamadı</div>
          <p className="small" style={{ margin: '6px 0 0' }}>{message || 'Bu adla bir profil yok. Belki adını değiştirmiştir.'}</p>
          <Button variant="soft" block style={{ marginTop: 12 }} onClick={() => navigate('/')}>
            Ana sayfaya dön
          </Button>
        </Card>
      )}
    </div>
  );
}
