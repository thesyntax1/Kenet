import { describe, expect, it } from 'vitest';
import { cloudSnapshot } from '../lib/snapshot';
import { useGame } from '../store/useGame';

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
    });
    const snapshot = cloudSnapshot() as Record<string, unknown>;
    expect(snapshot.journal).toBeUndefined();
    expect(snapshot.toast).toBeUndefined();
    expect(snapshot.lastResult).toBeUndefined();
    expect(snapshot.profile).toBeTruthy();
    expect(snapshot.social).toBeTruthy();
  });
});
