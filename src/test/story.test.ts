import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  STORY_ARCS,
  STORY_ARC_BY_ID,
  STORY_TASK_BY_ID,
  STORY_TASKS,
  activeStoryArc,
  advanceStory,
  chapterUnlockAt,
  daysUntilChapter,
  isChapterUnlocked,
  isStoryArcOpen,
  isStoryCompletedThisYear,
  normalizeStoryState,
  startStoryRun,
} from '../data/story';
import { TASK_BY_ID, TASKS } from '../data/tasks';
import { dayKey } from '../lib/date';
import type { StoryState } from '../types';
import { useGame } from '../store/useGame';

function resetStore() {
  useGame.setState(useGame.getInitialState(), true);
  useGame.setState((state) => ({
    profile: { ...state.profile, onboardingDone: true, name: 'Deniz', categories: [] },
  }));
}

function seedStory(arcId: 'cesaret' | 'sinav' | 'bayram' | 'kis') {
  const arc = STORY_ARC_BY_ID[arcId];
  useGame.setState({ story: { active: startStoryRun(arc, new Date()), history: [] } });
  return arc;
}

describe('sezon hikâye verisi', () => {
  it('dört yay, her yayda 4–6 bölüm ve bölüm başına iki görev var', () => {
    expect(STORY_ARCS).toHaveLength(4);
    const ids = new Set<string>();
    for (const arc of STORY_ARCS) {
      expect(arc.chapters.length).toBeGreaterThanOrEqual(4);
      expect(arc.chapters.length).toBeLessThanOrEqual(6);
      for (const chapter of arc.chapters) {
        expect(chapter.tasks).toHaveLength(2);
        expect(chapter.arcId).toBe(arc.id);
        expect(chapter.number).toBeGreaterThan(0);
        for (const task of chapter.tasks) {
          expect(ids.has(task.id)).toBe(false);
          ids.add(task.id);
          expect(task.text.trim().length).toBeGreaterThan(12);
          expect(task.flags).toContain('hikaye');
          expect(task.flags).toContain(`hikaye:${arc.id}:${chapter.number}`);
          expect(STORY_TASK_BY_ID[task.id]).toBe(task);
          expect(TASK_BY_ID[task.id]).toBe(task);
        }
      }
    }
    expect(STORY_TASKS.length).toBe(36);
    expect(TASKS.some((task) => task.flags.includes('hikaye'))).toBe(false);
  });

  it('takvim pencereleri mevsime göre yay seçer', () => {
    expect(activeStoryArc(new Date(2026, 11, 3))?.id).toBe('kis');
    expect(activeStoryArc(new Date(2026, 0, 10))?.id).toBe('kis');
    expect(activeStoryArc(new Date(2026, 0, 20))?.id).toBe('sinav');
    expect(activeStoryArc(new Date(2026, 2, 2))?.id).toBe('cesaret');
    expect(activeStoryArc(new Date(2026, 4, 1))?.id).toBe('bayram');
    expect(activeStoryArc(new Date(2026, 4, 20))?.id).toBe('sinav');
    expect(activeStoryArc(new Date(2026, 6, 20))).toBeNull();
    expect(isStoryArcOpen(STORY_ARC_BY_ID.kis, new Date(2026, 11, 3))).toBe(true);
    expect(isStoryArcOpen(STORY_ARC_BY_ID.cesaret, new Date(2026, 11, 3))).toBe(false);
  });

  it('bölümler başlangıç gününden yedi günde bir açılır', () => {
    const run = startStoryRun(STORY_ARC_BY_ID.kis, new Date(2026, 11, 1, 14, 30));
    expect(chapterUnlockAt(run, 1).getDate()).toBe(1);
    expect(isChapterUnlocked(run, 1, new Date(2026, 11, 1, 23, 59))).toBe(true);
    expect(isChapterUnlocked(run, 2, new Date(2026, 11, 7, 23, 59))).toBe(false);
    expect(isChapterUnlocked(run, 2, new Date(2026, 11, 8, 0, 1))).toBe(true);
    expect(daysUntilChapter(run, 2, new Date(2026, 11, 7, 10))).toBe(1);
    expect(daysUntilChapter(run, 3, new Date(2026, 11, 8, 10))).toBe(7);
  });

  it('bir bölüm tamamlanınca kaydeder, yay tamamlanınca geçmişe yazar', () => {
    const arc = STORY_ARC_BY_ID.cesaret;
    let story: StoryState = { active: startStoryRun(arc, new Date(2026, 2, 1)), history: [] };
    const firstTask = arc.chapters[0].tasks[0];
    const first = advanceStory(story, { arcId: arc.id, chapterId: 'cesaret-1' }, firstTask.id, '2026-03-01T10:00:00.000Z');
    expect(first.arcCompleted).toBe(false);
    expect(first.story.active?.completedChapters).toEqual(['cesaret-1']);
    expect(first.story.active?.chapterTasks['cesaret-1']).toBe(firstTask.id);
    story = first.story;

    for (const chapter of arc.chapters.slice(1)) {
      const task = chapter.tasks[0];
      const result = advanceStory(story, { arcId: arc.id, chapterId: chapter.id }, task.id, `2026-03-0${chapter.number}T10:00:00.000Z`);
      story = result.story;
      expect(result.chapter?.id).toBe(chapter.id);
      expect(result.arcCompleted).toBe(chapter.number === arc.chapters.length);
    }
    expect(story.active?.completedChapters).toHaveLength(arc.chapters.length);
    expect(story.active?.completedAt).toBeTruthy();
    expect(story.history).toHaveLength(1);
    expect(story.history[0].arcId).toBe(arc.id);
    expect(isStoryCompletedThisYear(story, arc.id, new Date(2026, 2, 1))).toBe(true);
    expect(isStoryCompletedThisYear(story, arc.id, new Date(2027, 2, 1))).toBe(false);

    const again = advanceStory(story, { arcId: arc.id, chapterId: 'cesaret-1' }, firstTask.id, '2026-03-10T10:00:00.000Z');
    expect(again.arcCompleted).toBe(false);
    expect(again.story.history).toHaveLength(1);
  });

  it('yanlış görev ya da gün kaydı hikâyeyi ilerletmez', () => {
    const arc = STORY_ARC_BY_ID.kis;
    const run = startStoryRun(arc, new Date(2026, 11, 1));
    const story: StoryState = { active: run, history: [] };
    const wrongTask = arc.chapters[1].tasks[0];
    const result = advanceStory(story, { arcId: arc.id, chapterId: 'kis-1' }, wrongTask.id, '2026-12-01T10:00:00.000Z');
    expect(result.story).toBe(story);
    expect(result.arcCompleted).toBe(false);
    expect(advanceStory(story, undefined, wrongTask.id, '2026-12-01T10:00:00.000Z').story).toBe(story);
    expect(advanceStory(story, { arcId: 'bayram', chapterId: 'bayram-1' }, wrongTask.id, '2026-12-01T10:00:00.000Z').story).toBe(story);
  });

  it('bozuk yedekleri temizler', () => {
    const fallback = normalizeStoryState(null);
    expect(fallback).toEqual({ active: null, history: [] });
    const normalized = normalizeStoryState({
      active: {
        arcId: 'kis',
        startedAt: '2026-12-01T00:00:00.000Z',
        completedChapters: ['kis-1', 'kis-2', 'bilinmeyen'],
        chapterTasks: { 'kis-1': 'hikaye-kis-1-1', 'kis-2': 'yanlis-gorev' },
      },
      history: [
        { arcId: 'cesaret', completedAt: '2026-04-01T00:00:00.000Z' },
        { arcId: 'uydurma', completedAt: '2026-04-01T00:00:00.000Z' },
        { arcId: 'kis' },
      ],
    });
    expect(normalized.active?.arcId).toBe('kis');
    expect(normalized.active?.completedChapters).toEqual(['kis-1', 'kis-2']);
    expect(normalized.active?.chapterTasks).toEqual({ 'kis-1': 'hikaye-kis-1-1' });
    expect(normalized.history).toHaveLength(1);
    expect(normalized.history[0].arcId).toBe('cesaret');
    expect(normalizeStoryState({ active: { arcId: 'yok' } }).active).toBeNull();
  });
});

describe('hikâye mağaza akışı', () => {
  beforeEach(resetStore);

  afterEach(() => {
    vi.useRealTimers();
  });

  it('açık penceredeki hikâye başlatılır; kapalı pencere reddedilir', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 3, 12));
    const started = useGame.getState().startStory('kis');
    expect(started.ok).toBe(true);
    expect(useGame.getState().story.active?.arcId).toBe('kis');
    expect(useGame.getState().startStory('cesaret').ok).toBe(false);
    expect(useGame.getState().startStory('kis').message).toContain('zaten');
  });

  it('bölüm görevi bugünün kutusuna alınır ve tamamlanınca ilerler', () => {
    const arc = seedStory('kis');
    const task = arc.chapters[0].tasks[0];
    const chosen = useGame.getState().chooseStoryTask(arc.id, 'kis-1', task.id);
    expect(chosen.ok).toBe(true);
    const day = useGame.getState().days[dayKey()];
    expect(day.taskId).toBe(task.id);
    expect(day.story).toEqual({ arcId: 'kis', chapterId: 'kis-1' });

    const before = useGame.getState().economy.sparks;
    const result = useGame.getState().completeTask({ hasPhoto: false, hasAudio: false, partial: false, shareToFeed: false });
    expect(result?.completion.taskId).toBe(task.id);
    const state = useGame.getState();
    expect(state.economy.sparks).toBeGreaterThan(before);
    expect(state.story.active?.completedChapters).toEqual(['kis-1']);
    expect(state.story.active?.chapterTasks['kis-1']).toBe(task.id);
    expect(state.inbox.some((item) => item.title === 'İlk kar tamamlandı')).toBe(true);
    expect(state.toast?.text).toContain('Sıradaki bölüm 7 gün sonra');

    expect(useGame.getState().chooseStoryTask(arc.id, 'kis-2', arc.chapters[1].tasks[0].id).ok).toBe(false);
  });

  it('süren bölümdeki diğer görev değiştirilebilir, hikâye bağı kopmaz', () => {
    const arc = seedStory('bayram');
    const [first, second] = arc.chapters[0].tasks;
    expect(useGame.getState().chooseStoryTask(arc.id, 'bayram-1', first.id).ok).toBe(true);
    expect(useGame.getState().rerollTask().ok).toBe(true);
    const day = useGame.getState().days[dayKey()];
    expect(day.taskId).toBe(second.id);
    expect(day.story).toEqual({ arcId: 'bayram', chapterId: 'bayram-1' });
    expect(day.rerolls).toBe(1);
  });

  it('normal görev seçimi hikâye görevini kabul etmez', () => {
    seedStory('kis');
    const storyTask = STORY_ARC_BY_ID.kis.chapters[0].tasks[0];
    expect(useGame.getState().chooseTask(storyTask.id).ok).toBe(false);
  });

  it('tamamlanmış gün hikâye görevi seçimini reddeder', () => {
    const arc = seedStory('kis');
    useGame.getState().chooseStoryTask(arc.id, 'kis-1', arc.chapters[0].tasks[0].id);
    useGame.getState().completeTask({ hasPhoto: false, hasAudio: false, partial: false, shareToFeed: false });
    const next = useGame.getState().chooseStoryTask(arc.id, 'kis-1', arc.chapters[0].tasks[1].id);
    expect(next.ok).toBe(false);
  });
});
