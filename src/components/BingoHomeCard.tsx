import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Grid3X3 } from 'lucide-react';
import { Card, Progress } from './ui';
import { bingoBoard } from '../engine/bingo';
import { useGame } from '../store/useGame';

/** 0.23.0 · Ana ekranda haftalık bingo özeti. */
export function BingoHomeCard() {
  const navigate = useNavigate();
  const state = useGame();
  const board = useMemo(() => bingoBoard(state), [state]);
  const claims = state.bingoClaims?.[board.weekKey] ?? [];
  const claimable = board.lines.filter((line) => line.done && !claims.includes(line.id)).length;
  const fullNew = board.full && !claims.includes('tam');

  return (
    <Card tight className="bingo-home" onClick={() => navigate('/bingo')}>
      <div className="row" style={{ gap: 11 }}>
        <span className="bingo-home__mark" aria-hidden><Grid3X3 size={18} /></span>
        <div className="grow" style={{ minWidth: 0 }}>
          <div className="row row--between" style={{ gap: 8 }}>
            <span className="small strong">Haftalık bingo</span>
            <span className="tiny">{board.doneLines}/8 çizgi</span>
          </div>
          <div className="tiny ellipsis">
            {claimable > 0 || fullNew ? `${claimable + (fullNew ? 1 : 0)} ödül hazır` : board.full ? 'tahta doldu' : 'dokuz küçük kutu, bir hafta'}
          </div>
        </div>
        <span className={`bingo-home__cta ${claimable > 0 || fullNew ? 'bingo-home__cta--ready' : ''}`}>
          {claimable > 0 || fullNew ? 'Al' : 'Aç'} <ArrowRight size={13} />
        </span>
      </div>
      <div className="bingo-home__grid" aria-hidden>
        {board.cells.map((cell) => (
          <span key={cell.id} className={`bingo-home__cell ${cell.done ? 'bingo-home__cell--done' : ''} ${cell.free ? 'bingo-home__cell--free' : ''}`}>
            {cell.done ? '·' : ''}
          </span>
        ))}
      </div>
      <Progress value={board.doneLines / 8} soft />
    </Card>
  );
}
