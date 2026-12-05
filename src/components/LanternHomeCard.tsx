import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Flame } from 'lucide-react';
import { Card } from './ui';
import { lanternMemory } from '../engine/lantern';
import { dayKey } from '../lib/date';
import { useGame } from '../store/useGame';

/** 0.24.0 · Ana ekranda anı feneri: bu gece bir anı bekliyor mu? */
export function LanternHomeCard() {
  const navigate = useNavigate();
  const state = useGame();
  const memory = useMemo(() => lanternMemory(state), [state]);
  const litToday = (state.lanternNights ?? []).includes(dayKey());

  return (
    <Card tight className="lantern-home" onClick={() => navigate('/fener')}>
      <span className={`lantern-home__mark ${litToday ? 'is-lit' : ''}`} aria-hidden><Flame size={17} /></span>
      <span className="grow" style={{ minWidth: 0 }}>
        <span className="row row--between" style={{ gap: 8 }}>
          <span className="small strong">Anı feneri</span>
          <span className="tiny">{memory ? memory.relative : 'henüz boş'}</span>
        </span>
        <span className="tiny ellipsis" style={{ display: 'block' }}>
          {litToday ? 'bu gece yandı · yeniden bak' : memory ? 'fenerde bir anı bekliyor' : 'bir hafta sonra burada parlar'}
        </span>
      </span>
      <span className={`lantern-home__cta ${litToday ? 'is-lit' : ''}`}>
        {litToday ? 'Bak' : memory ? 'Yak' : 'Aç'} <ArrowRight size={13} />
      </span>
    </Card>
  );
}
