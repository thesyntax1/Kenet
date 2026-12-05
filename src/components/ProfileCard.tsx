import { SITE_HOST } from '../lib/appInfo';
import type { ProfileCardData } from '../engine/profileCard';
import { ProfileBackdrop } from './ProfileBackdrop';

/**
 * Profil kartı: 4:5 oranında, cihazda üretilen ve PNG olarak paylaşılabilen
 * sade bir vitrin. Yalnızca profilde zaten görünen alanları taşır.
 */
export function ProfileCard({ data }: { data: ProfileCardData }) {
  const link = data.handle ? `${SITE_HOST}/u/${data.handle}` : SITE_HOST;
  return (
    <div className="profile-card">
      <ProfileBackdrop id={data.backdrop} />
      <div className="profile-card__content">
        <div className="profile-card__top">
          <span className="profile-card__brand">◈ KUTUCUK</span>
          <span>profil kartı</span>
        </div>

        <div className="profile-card__identity">
          <span className="profile-card__avatar" aria-hidden>{data.avatar}</span>
          <div className="profile-card__who">
            <span className="profile-card__tier">{data.tier} · seviye {data.level}</span>
            <h2 className="profile-card__name">{data.displayName}</h2>
            <span className="profile-card__handle">
              {data.handle ? `@${data.handle}` : data.anonymous ? 'anonim' : 'kullanıcı adı yok'}
            </span>
          </div>
        </div>

        {data.status ? (
          <div className="profile-card__status">
            <span aria-hidden>{data.status.emoji || '·'}</span>
            <span>{data.status.text}</span>
          </div>
        ) : (
          <div className="profile-card__status profile-card__status--quiet">{data.title}</div>
        )}

        {data.bio ? <p className="profile-card__bio">{data.bio}</p> : null}

        {data.badge ? (
          <span className="profile-card__badge">
            <span aria-hidden>{data.badge.icon}</span> {data.badge.name}
          </span>
        ) : null}

        <div className="profile-card__stats">
          <div className="profile-card__stat">
            <strong>{data.stats.total}</strong>
            <span>görev</span>
          </div>
          <div className="profile-card__stat">
            <strong>{data.stats.longestStreak}</strong>
            <span>en uzun seri</span>
          </div>
          <div className="profile-card__stat">
            <strong>{data.stats.badges}/{data.stats.badgesTotal}</strong>
            <span>rozet</span>
          </div>
        </div>

        <div className="profile-card__foot">
          <span className="profile-card__link">{link}</span>
          <span>{data.stats.bestWeek ? `en iyi hafta ${data.stats.bestWeek}` : 'küçük bir kutu'}</span>
        </div>
      </div>
    </div>
  );
}
