import { describe, expect, it } from 'vitest';
import { BADGES } from './data/badges';
import {
  BINGO_FULL_REWARD,
  BINGO_LINE_REWARD,
  BINGO_LINES,
  bingoBoard,
  bingoClaimable,
  bingoReward,
} from './engine/bingo';
import { dayKey, weekStartKey } from './lib/date';
import { useGame } from './store/useGame';
import type { CategoryId, Completion } from './types';

function completion(id: string, category: CategoryId, day = dayKey()): Completion {
  return {
    id,
    taskId: `task-${id}`,
    text: 'test görevi',
    category,
    sub: 'test',
    rarity: 'yaygin',
    at: new Date().toISOString(),
    day,
    hasPhoto: false,
    hasAudio: false,
    partial: false,
    sparks: 0,
    xp: 0,
    shared: false,
  };
}

describe('haftalık bingo', () => {
  it('tahta aynı hafta içinde deterministik, merkez hediye', () => {
    const state = useGame.getInitialState();
    const a = bingoBoard(state, new Date('2026-12-03T10:00:00'));
    const b = bingoBoard(state, new Date('2026-12-06T20:00:00'));
    expect(a.weekKey).toBe('2026-11-30');
    expect(b.weekKey).toBe(a.weekKey);
    expect(a.cells.map((cell) => cell.id)).toEqual(b.cells.map((cell) => cell.id));
    expect(a.cells).toHaveLength(9);
    expect(a.cells[4].free).toBe(true);
    expect(a.cells[4].done).toBe(true);
    expect(BINGO_LINES).toHaveLength(8);
    expect(a.lines.every((line) => line.cells.length === 3)).toBe(true);
    const next = bingoBoard(state, new Date('2026-12-10T10:00:00'));
    expect(next.weekKey).toBe('2026-12-07');
    expect(next.weekKey).not.toBe(a.weekKey);
  });

  it('tamamlanan çizgi bir kez alınır ve kıvılcım yazar', () => {
    useGame.getState().resetAll();
    const empty = bingoBoard(useGame.getState());
    const first = useGame.getState().claimBingo();
    expect(first.ok).toBe(false);
    expect(first.reward).toBe(0);

    const categoryA = empty.cells[1].category;
    const categoryB = empty.cells[2].category;
    expect(categoryA && categoryB && categoryA !== categoryB).toBe(true);
    if (!categoryA || !categoryB) return;
    useGame.setState({
      completions: [completion('a', categoryA), completion('b', categoryB), completion('c', categoryA)],
    });
    const board = bingoBoard(useGame.getState());
    const top = board.lines.find((line) => line.id === 'ust');
    expect(top?.done).toBe(true);
    expect(bingoClaimable(board, []).map((line) => line.id)).toContain('ust');
    const before = useGame.getState().economy.sparks;
    const claimable = bingoClaimable(board, []);
    expect(claimable.length).toBeGreaterThanOrEqual(1);
    const claimed = useGame.getState().claimBingo();
    expect(claimed.ok).toBe(true);
    expect(claimed.reward).toBe(claimable.length * BINGO_LINE_REWARD);
    expect(useGame.getState().economy.sparks).toBe(before + claimed.reward);
    expect(useGame.getState().bingoClaims[board.weekKey]).toContain('ust');

    const again = useGame.getState().claimBingo();
    expect(again.ok).toBe(false);
    expect(useGame.getState().economy.sparks).toBe(before + claimed.reward);
    expect(bingoClaimable(board, useGame.getState().bingoClaims[board.weekKey])).toHaveLength(0);
  });

  it('ödül hesabı ve bingo rozetleri doğru', () => {
    expect(bingoReward(0, false)).toBe(0);
    expect(bingoReward(2, false)).toBe(2 * BINGO_LINE_REWARD);
    expect(bingoReward(0, true)).toBe(BINGO_FULL_REWARD);
    expect(bingoReward(3, true)).toBe(3 * BINGO_LINE_REWARD + BINGO_FULL_REWARD);
    expect(BADGES.filter((badge) => badge.id.startsWith('bingo-'))).toHaveLength(2);

    useGame.getState().resetAll();
    const week = weekStartKey(dayKey());
    useGame.setState({ bingoClaims: { [week]: ['ust'] } });
    expect(useGame.getState().syncBadges()).toContain('bingo-ilk');
    useGame.setState({ bingoClaims: { [week]: ['ust', 'tam'] } });
    expect(useGame.getState().syncBadges()).toContain('bingo-tam');
  });

  it('yedek geri yüklerken bozuk bingo kayıtlarını ayıklar', () => {
    useGame.getState().resetAll();
    const state = useGame.getState();
    const outcome = useGame.getState().importState({
      profile: state.profile,
      economy: state.economy,
      bingoClaims: {
        '2026-11-30': ['ust', 3, 'tam'],
        bozuk: ['ust'],
        '2026-12-07': 'tam',
      },
    });
    expect(outcome.ok).toBe(true);
    expect(useGame.getState().bingoClaims).toEqual({ '2026-11-30': ['ust', 'tam'] });
  });
});
