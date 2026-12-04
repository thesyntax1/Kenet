import { useNavigate } from 'react-router-dom';
import { CalendarDays, CheckCircle2, ChevronRight } from 'lucide-react';
import { Card, Chip, Progress } from './ui';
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
    <Card
      tight
      className="story-home"
      style={{ marginTop: 12, borderColor: `${arc.accent}44` }}
      onClick={() => navigate('/hikaye')}
      role="button"
      tabIndex={0}
      aria-label={`${arc.title} · hikâyeyi aç`}
    >
      <div className="row" style={{ gap: 11, alignItems: 'center' }}>
        <span className="story-home__emoji" style={{ background: arc.soft, borderColor: `${arc.accent}44` }} aria-hidden>
          {arc.emoji}
        </span>
        <div className="grow" style={{ minWidth: 0 }}>
          <div className="row row--wrap" style={{ gap: 6 }}>
            <span className="eyebrow">Sezon Hikâyesi</span>
            {run && <Chip tone="accent"><CalendarDays size={11} /> {done}/{arc.chapters.length}</Chip>}
          </div>
          <div className="small strong" style={{ marginTop: 3 }}>{arc.title}</div>
          <div className="tiny story-home__copy" style={{ marginTop: 3 }}>
            {finished
              ? 'Bu yılın hikâyesi tamamlandı.'
              : run && current
                ? unlocked
                  ? `${current.title} açık · bir görev seç`
                  : `${current.title} ${daysUntilChapter(run, current.number)} gün sonra`
                : `${arc.subtitle} · ${arc.windowLabel}`}
          </div>
        </div>
        {finished ? <CheckCircle2 size={17} color="var(--good)" style={{ flex: 'none' }} /> : <ChevronRight size={16} color="var(--muted)" style={{ flex: 'none' }} />}
      </div>
      {run && (
        <div style={{ marginTop: 9 }}>
          <Progress value={done / arc.chapters.length} />
        </div>
      )}
    </Card>
  );
}
