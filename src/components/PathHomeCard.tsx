import { useNavigate } from 'react-router-dom';
import { ArrowRight, Compass } from 'lucide-react';
import { Button, Card, Progress } from './ui';
import { PATH_BY_ID } from '../data/paths';
import { useGame } from '../store/useGame';

export function PathHomeCard() {
  const navigate = useNavigate();
  const state = useGame();
  const active = state.paths?.active ?? null;
  const path = active ? PATH_BY_ID[active.pathId] : null;

  if (!active || !path) {
    return (
      <Card tight className="path-home path-home--empty">
        <div className="row" style={{ gap: 11 }}>
          <span className="path-home__mark" aria-hidden><Compass size={19} /></span>
          <div className="grow">
            <div className="small strong">Bir yol seç</div>
            <div className="tiny">Yedi ya da on dört günlük küçük bir program. Bugün başlamak zorunda değilsin.</div>
          </div>
          <Button variant="quiet" onClick={() => navigate('/yollar')}>Yollar <ArrowRight size={14} /></Button>
        </div>
      </Card>
    );
  }

  const done = active.completed.length;
  const next = path.days[done];
  return (
    <Card tight className="path-home" style={{ borderColor: `${path.accent}4d` }}>
      <div className="row" style={{ gap: 10 }}>
        <span className="path-home__mark" style={{ color: path.accent, borderColor: `${path.accent}44`, background: `${path.accent}18` }} aria-hidden>
          <Compass size={19} />
        </span>
        <div className="grow" style={{ minWidth: 0 }}>
          <div className="row row--between" style={{ gap: 8 }}>
            <span className="small strong ellipsis">{path.name}</span>
            <span className="tiny">{done}/{path.days.length}</span>
          </div>
          <div className="tiny ellipsis">{next ? `Sırada: ${next.title}` : 'Son adım'}</div>
        </div>
        <Button variant="soft" onClick={() => navigate(`/yol/${path.id}`)}>Devam</Button>
      </div>
      <div style={{ marginTop: 9 }}>
        <Progress value={done / path.days.length} soft />
      </div>
    </Card>
  );
}
