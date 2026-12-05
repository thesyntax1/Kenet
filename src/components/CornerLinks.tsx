import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, ChevronRight, Headphones, Mail, Sparkles, Sprout } from 'lucide-react';
import { CARD_BY_ID } from '../data/cards';
import { isCapsuleReady } from '../data/capsules';
import { gardenState } from '../engine/garden';
import { dayKey } from '../lib/date';
import { useGame } from '../store/useGame';

/** 0.22.0 · Ana ekranda üç küçük köşe: kart, kapsül, bahçe; 0.23.0 · altında sakin ses. */
export function CornerLinks() {
  const navigate = useNavigate();
  const state = useGame();
  const today = dayKey();
  const todayCard = state.dailyCards?.[today] ? CARD_BY_ID[state.dailyCards[today]] : null;
  const readyCapsules = (state.capsules ?? []).filter((capsule) => !capsule.openedAt && isCapsuleReady(capsule.openAt, today)).length;
  const sealedCapsules = (state.capsules ?? []).filter((capsule) => !capsule.openedAt).length;
  const garden = useMemo(() => gardenState(state.completions), [state.completions]);

  return (
    <section className="home-section">
      <div className="home-section__head">
        <h2 className="home-section__title">Küçük köşeler</h2>
        <span className="tiny">isteğe bağlı</span>
      </div>
      <div className="corner-grid">
        <button type="button" className="corner-tile" onClick={() => navigate('/kartlar')}>
          <span className="corner-tile__icon" style={{ color: 'var(--accent)' }}><Sparkles size={17} /></span>
          <ChevronRight size={13} className="corner-tile__chev" />
          <span className="corner-tile__title">Günün kartı</span>
          <span className="corner-tile__sub">{todayCard ? todayCard.title : 'çekmek için dokun'}</span>
        </button>
        <button type="button" className="corner-tile" onClick={() => navigate('/kapsul')}>
          <span className="corner-tile__icon" style={{ color: 'var(--accent-2, #9CC8B8)' }}><Mail size={17} /></span>
          <ChevronRight size={13} className="corner-tile__chev" />
          <span className="corner-tile__title">Zaman kapsülü</span>
          <span className="corner-tile__sub">
            {readyCapsules > 0 ? `${readyCapsules} mektup hazır` : sealedCapsules > 0 ? `${sealedCapsules} mühürlü` : 'kendine mektup'}
          </span>
        </button>
        <button type="button" className="corner-tile" onClick={() => navigate('/bahce')}>
          <span className="corner-tile__icon" style={{ color: 'var(--good)' }}><Sprout size={17} /></span>
          <ChevronRight size={13} className="corner-tile__chev" />
          <span className="corner-tile__title">Bahçe</span>
          <span className="corner-tile__sub">{garden.label}</span>
        </button>
      </div>
      <button type="button" className="corner-calm" onClick={() => navigate('/sakin-ses')}>
        <span className="corner-calm__icon"><Headphones size={16} /></span>
        <span className="grow">
          <span className="corner-tile__title" style={{ display: 'block' }}>Sakin ses</span>
          <span className="corner-tile__sub">yağmur, rüzgâr, ateş, gece · indirme yok</span>
        </span>
        <ArrowRight size={14} color="var(--muted-2)" />
      </button>
    </section>
  );
}
