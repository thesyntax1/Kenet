import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Gift, Sparkles } from 'lucide-react';
import { Button, Card, Chip, Progress, ScreenHeader, SectionTitle } from '../components/ui';
import { BINGO_FULL_REWARD, BINGO_LINE_REWARD, bingoBoard, bingoClaimable, bingoReward } from '../engine/bingo';
import { useGame } from '../store/useGame';

export function BingoScreen() {
  const navigate = useNavigate();
  const state = useGame();
  const board = useMemo(() => bingoBoard(state), [state]);
  const claims = state.bingoClaims?.[board.weekKey] ?? [];
  const claimable = bingoClaimable(board, claims);
  const fullNew = board.full && !claims.includes('tam');
  const reward = bingoReward(claimable.length, fullNew);

  const claim = () => {
    const outcome = state.claimBingo();
    state.notify(outcome.message, outcome.ok ? 'success' : 'soft');
  };

  return (
    <div className="screen screen--no-tabs bingo-screen">
      <ScreenHeader
        title="Haftalık Bingo"
        subtitle={board.range}
        back={() => navigate('/')}
        right={<Chip tone="soft">{board.doneLines}/8</Chip>}
      />

      <Card glow className="bingo-hero">
        <div className="row row--between" style={{ alignItems: 'flex-start', marginBottom: 12 }}>
          <div>
            <div className="eyebrow">Bu haftanın tahtası</div>
            <h2 className="h2" style={{ margin: '3px 0 0' }}>Dokuz küçük kutu.</h2>
          </div>
          <Chip tone={board.full ? 'accent' : 'soft'}>{board.full ? 'tam' : `${board.doneLines} çizgi`}</Chip>
        </div>
        <div className="bingo-grid" role="grid" aria-label="Haftalık bingo tahtası">
          {board.cells.map((cell) => (
            <div
              key={cell.id}
              role="gridcell"
              aria-label={`${cell.title}: ${cell.free ? 'hediye' : `${cell.value}/${cell.target}`}${cell.done ? ', tamamlandı' : ''}`}
              className={`bingo-cell ${cell.done ? 'bingo-cell--done' : ''} ${cell.free ? 'bingo-cell--free' : ''}`}
            >
              <span className="bingo-cell__status" aria-hidden>
                {cell.free ? '·' : cell.done ? <Check size={12} /> : `${Math.min(cell.value, cell.target)}/${cell.target}`}
              </span>
              <span className="bingo-cell__title">{cell.title}</span>
              {!cell.free && <span className="bingo-cell__hint">{cell.hint}</span>}
            </div>
          ))}
        </div>
        <div style={{ marginTop: 12 }}>
          <div className="row row--between" style={{ marginBottom: 6 }}>
            <span className="tiny">Haftanın çizgileri</span>
            <span className="tiny">{board.doneLines}/8</span>
          </div>
          <Progress value={board.doneLines / 8} tall />
        </div>
      </Card>

      <Card className="bingo-claim">
        <div className="row" style={{ gap: 11, alignItems: 'flex-start' }}>
          <span className="bingo-claim__mark" aria-hidden><Gift size={19} /></span>
          <div className="grow">
            <div className="small strong">
              {reward > 0 ? `${claimable.length + (fullNew ? 1 : 0)} ödül hazır` : 'Şimdilik beklemede'}
            </div>
            <div className="tiny">
              {reward > 0
                ? `Tamamlanan çizgiler +${reward} kıvılcım.`
                : board.full
                  ? 'Tahta doldu; ödüller alındı.'
                  : 'Bir çizgi tamamlandığında burada bir ödül belirir.'}
            </div>
          </div>
          {reward > 0 && <Chip tone="accent">+{reward}</Chip>}
        </div>
        <Button variant="primary" block style={{ marginTop: 12 }} disabled={reward === 0} onClick={claim}>
          <Sparkles size={15} /> {reward > 0 ? 'Tamamlanan çizgileri al' : 'Henüz çizgi yok'}
        </Button>
        <p className="tiny" style={{ margin: '8px 0 0', textAlign: 'center' }}>
          Her çizgi +{BINGO_LINE_REWARD}; tahta tamamlanınca ek +{BINGO_FULL_REWARD}. Pazartesi yeni tahta gelir.
        </p>
      </Card>

      <SectionTitle title="Çizgiler" action={<span className="tiny">{claims.length} alındı</span>} />
      <div className="bingo-lines">
        {board.lines.map((line) => {
          const isClaimed = claims.includes(line.id);
          return (
            <div key={line.id} className={`bingo-line ${line.done ? 'bingo-line--done' : ''} ${isClaimed ? 'bingo-line--claimed' : ''}`}>
              <span className="bingo-line__dot" aria-hidden>{line.done ? <Check size={11} /> : '·'}</span>
              <span className="grow">{line.name}</span>
              <span className="tiny">{isClaimed ? 'alındı' : line.done ? `+${BINGO_LINE_REWARD}` : '—'}</span>
            </div>
          );
        })}
      </div>

      <Card className="bingo-note">
        <p className="tiny" style={{ margin: 0 }}>
          Bingo bir görev değil, haftanın küçük bir haritası. Hücreler mevcut görevlerinden, günlüğünden, odak
          oturumlarından ve kartlarından beslenir; ayrı bir görev yapman gerekmez. Kaçırdığın çizgi ceza değil,
          sadece gelecek haftaya kalan bir kutu.
        </p>
      </Card>
    </div>
  );
}
