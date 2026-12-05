import { describe, expect, it } from 'vitest';
import { cloudSnapshot } from '../lib/snapshot';
import { useGame } from '../store/useGame';
import type { Completion } from '../types';

describe('bulut yedeği', () => {
  it('günlük yazılarını ve geçici arayüz durumunu dışarıda bırakır', () => {
    useGame.setState({
      journal: [{
        id: 'j1',
        day: '2026-12-03',
        at: '2026-12-03T10:00:00.000Z',
        promptId: 'p1',
        text: 'yalnızca cihazda kalmalı',
      }],
      toast: { id: 't1', text: 'geçici', tone: 'success' },
      completions: [{
        id: 'c1',
        taskId: 't1',
        text: 'küçük görev',
        category: 'beden',
        sub: 'test',
        rarity: 'yaygin',
        at: '2026-12-03T10:00:00.000Z',
        day: '2026-12-03',
        hasPhoto: true,
        hasAudio: true,
        partial: false,
        sparks: 1,
        xp: 1,
        shared: false,
      } satisfies Completion],
    });
    const snapshot = cloudSnapshot() as Record<string, unknown>;
    expect(snapshot.journal).toBeUndefined();
    expect(snapshot.toast).toBeUndefined();
    expect(snapshot.lastResult).toBeUndefined();
    expect(snapshot.profile).toBeTruthy();
    expect(snapshot.social).toBeTruthy();
    const restored = snapshot.completions as Completion[];
    expect(restored[0].hasPhoto).toBe(false);
    expect(restored[0].hasAudio).toBe(false);
  });
});
