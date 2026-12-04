import { useNavigate } from 'react-router-dom';
import { ArrowRight, CalendarDays, CheckCircle2 } from 'lucide-react';
import { Button, Card, Chip, Progress } from './ui';
import {
  STORY_ARC_BY_ID,
  activeStoryArc,
  daysUntilChapter,
  isChapterUnlocked,
  storyDoneCount,
  type StoryArcId,
} from '../data/story';
import { useGame } from '../store/useGame';

export function StoryHomeCard() {
  const navigate = useNavigate();
  const state = useGame();
  const now = new Date();
  const run = state.story?.active ?? null;
  const arc = run ? STORY_ARC_BY_ID[run.arcId as StoryArcId] ?? null : activeStoryArc(now);
  if (!arc) return null;

  const done = storyDoneCount(run);
  const current = run ? arc.chapters.find((chapter) => !run.completedChapters.includes(chapter.id)) ?? null : null;
  const unlocked = Boolean(run && current && isChapterUnlocked(run, current.number, now));
  const finished = Boolean(run?.completedAt);

  return (
    <Card tight className="story-home" style={{ marginBottom: 12, borderColor: `${arc.accent}55` }}>
      <div className="row" style={{ gap: 11, alignItems: 'flex-start' }}>
        <span className="story-home__emoji" style={{ background: arc.soft, borderColor: `${arc.accent}44` }} aria-hidden>
          {arc.emoji}
        </span>
        <div className="grow" style={{ minWidth: 0 }}>
          <div className="row row--wrap" style={{ gap: 6 }}>
            <span className="eyebrow">Sezon Hikâyesi</span>
            {run && <Chip tone="accent"><CalendarDays size={11} /> {done}/{arc.chapters.length} bölüm</Chip>}
          </div>
          <div className="small strong" style={{ marginTop: 3 }}>{arc.title}</div>
          <div className="tiny" style={{ marginTop: 3 }}>
            {finished
              ? 'Bu yılın hikâyesi tamamlandı.'
              : run && current
                ? unlocked
                  ? `${current.title} açık · bir görev seç`
                  : `${current.title} ${daysUntilChapter(run, current.number)} gün sonra`
                : `${arc.subtitle} · ${arc.windowLabel}`}
          </div>
        </div>
        {finished ? <CheckCircle2 size={18} color="var(--good)" style={{ flex: 'none', marginTop: 4 }} /> : null}
      </div>
      {run && (
        <div style={{ marginTop: 10 }}>
          <Progress value={done / arc.chapters.length} />
        </div>
      )}
      <Button variant="soft" block style={{ marginTop: 10 }} onClick={() => navigate('/hikaye')}>
        {run && !finished ? 'Hikâyeye devam et' : run ? 'Hikâyeyi gör' : 'Hikâyeyi aç'} <ArrowRight size={15} />
      </Button>
    </Card>
  );
}
