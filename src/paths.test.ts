import { describe, expect, it } from 'vitest';
import { PATHS } from './data/paths';
import { getTask, TASK_STATS } from './data/tasks';
import { BADGES } from './data/badges';
import { THEMES, FRAMES, AVATARS } from './data/boxes';
import { JOURNAL_PROMPTS } from './data/journal';

describe('yollar', () => {
  it('tanımlı her yol yedi ya da on dört gün sürer', () => {
    expect(PATHS.length).toBeGreaterThanOrEqual(6);
    for (const path of PATHS) {
      expect([7, 14]).toContain(path.days.length);
    }
  });

  it('yol kimlikleri ve gün başlıkları benzersiz', () => {
    const ids = new Set(PATHS.map((path) => path.id));
    expect(ids.size).toBe(PATHS.length);
    for (const path of PATHS) {
      const titles = new Set(path.days.map((day) => day.title));
      expect(titles.size).toBe(path.days.length);
    }
  });

  it('her günün görevi gerçek görev kataloğunda var', () => {
    for (const path of PATHS) {
      for (const day of path.days) {
        const task = getTask(day.taskId);
        expect(task, `${path.id} · ${day.taskId}`).toBeTruthy();
        expect(task?.text.length).toBeGreaterThan(3);
      }
    }
  });
});

describe('yol akışı', () => {
  it('başlatır, sıradaki adımı kaydeder ve bırakır', async () => {
    const { useGame } = await import('./store/useGame');
    useGame.getState().resetAll();
    const before = useGame.getState().economy.sparks;
    expect(useGame.getState().startPath('ilk-yedi-gun').ok).toBe(true);
    const active = useGame.getState().paths.active;
    expect(active?.pathId).toBe('ilk-yedi-gun');
    expect(useGame.getState().completePathStep(0, 'ilk not').ok).toBe(true);
    const after = useGame.getState();
    expect(after.paths.active?.completed).toHaveLength(1);
    expect(after.economy.sparks).toBe(before + 15);
    expect(after.completePathStep(4).ok).toBe(false);
    after.leavePath();
    expect(useGame.getState().paths.active).toBeNull();
  });

  it('haftalık değerlendirmeyi bir kez ödüllendirir', async () => {
    const { useGame } = await import('./store/useGame');
    useGame.getState().resetAll();
    const before = useGame.getState().economy.sparks;
    const first = useGame.getState().saveWeeklyReview({ wins: 'yürüdüm', friction: '', intention: 'iki kez yürü' });
    expect(first.ok).toBe(true);
    expect(first.reward).toBe(25);
    expect(useGame.getState().economy.sparks).toBe(before + 25);
    const second = useGame.getState().saveWeeklyReview({ wins: 'yürüdüm ve okudum', friction: 'yorgunluk', intention: 'iki kez yürü' });
    expect(second.reward).toBe(0);
    expect(useGame.getState().reviews).toHaveLength(1);
  });
});


describe('içerik hacmi', () => {
  it('görev, rozet ve kozmetik koleksiyonları iki katına çıktı', () => {
    expect(TASK_STATS.total).toBeGreaterThanOrEqual(780);
    expect(BADGES.length).toBeGreaterThanOrEqual(90);
    expect(THEMES.length).toBeGreaterThanOrEqual(40);
    expect(FRAMES.length).toBeGreaterThanOrEqual(20);
    expect(AVATARS.length).toBeGreaterThanOrEqual(40);
    expect(JOURNAL_PROMPTS.length).toBeGreaterThanOrEqual(48);
  });

  it('rozet, tema, çerçeve ve avatar kimlikleri benzersiz', () => {
    expect(new Set(BADGES.map((badge) => badge.id)).size).toBe(BADGES.length);
    expect(new Set(THEMES.map((theme) => theme.id)).size).toBe(THEMES.length);
    expect(new Set(FRAMES.map((frame) => frame.id)).size).toBe(FRAMES.length);
    expect(new Set(AVATARS.map((avatar) => avatar.id)).size).toBe(AVATARS.length);
    expect(new Set(JOURNAL_PROMPTS.map((prompt) => prompt.id)).size).toBe(JOURNAL_PROMPTS.length);
  });
});
