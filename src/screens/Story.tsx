import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronRight,
  Compass,
  Lock,
  Sparkles,
} from 'lucide-react';
import { Button, Card, Chip, Progress, ScreenHeader, SectionTitle } from '../components/ui';
import {
  STORY_ARCS,
  STORY_ARC_BY_ID,
  activeStoryArc,
  chapterUnlockAt,
  daysUntilChapter,
  isChapterUnlocked,
  isStoryArcOpen,
  isStoryCompletedThisYear,
  storyDoneCount,
  type StoryArc,
  type StoryArcId,
  type StoryChapter,
} from '../data/story';
import { CATEGORIES, taskTimeLabel } from '../data/tasks';
import { dayKey } from '../lib/date';
import { useGame } from '../store/useGame';
import '../styles/story.css';

function unlockLabel(run: Parameters<typeof chapterUnlockAt>[0], chapterNumber: number): string {
  return chapterUnlockAt(run, chapterNumber).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' });
}

export function StoryScreen() {
  const navigate = useNavigate();
  const state = useGame();
  const now = new Date();
  const story = state.story ?? { active: null, history: [] };
  const activeRun = story.active;
  const activeArc = activeRun ? STORY_ARC_BY_ID[activeRun.arcId as StoryArcId] ?? null : null;
  const calendarArc = activeStoryArc(now);
  const displayArc = activeArc ?? calendarArc;
  const doneCount = storyDoneCount(activeRun);
  const currentChapter = activeArc
    ? activeArc.chapters.find((chapter) => !activeRun?.completedChapters.includes(chapter.id)) ?? null
    : null;
  const currentUnlocked = Boolean(activeRun && currentChapter && isChapterUnlocked(activeRun, currentChapter.number, now));
  const completedThisYear = displayArc ? isStoryCompletedThisYear(story, displayArc.id, now) : false;
  const today = dayKey();
  const todayDay = state.days[today];
  const todayDone = todayDay?.status === 'tamamlandi' || todayDay?.status === 'kismen';

  const start = () => {
    if (!displayArc) return;
    const outcome = state.startStory(displayArc.id);
    state.notify(outcome.message, outcome.ok ? 'success' : 'soft');
  };

  const choose = (arc: StoryArc, chapter: StoryChapter, taskId: string) => {
    if (todayDay?.story?.chapterId === chapter.id && todayDay.taskId === taskId) {
      navigate('/gorev');
      return;
    }
    const outcome = state.chooseStoryTask(arc.id, chapter.id, taskId);
    state.notify(outcome.message, outcome.ok ? 'success' : 'soft');
    if (outcome.ok) navigate('/gorev');
  };

  return (
    <div className="screen screen--no-tabs story-screen">
      <ScreenHeader
        title="Sezon Hikâyesi"
        subtitle="Dört mevsim, dört küçük yol"
        back={() => navigate('/')}
        right={<Chip><Sparkles size={11} /> {now.getFullYear()}</Chip>}
      />

      {displayArc ? (
        <>
          <Card
            glow
            className="story-hero"
            style={{ borderColor: `${displayArc.accent}55` }}
          >
            <div className="story-hero__top">
              <span
                className="story-hero__emoji"
                style={{ background: displayArc.soft, borderColor: `${displayArc.accent}44` }}
                aria-hidden
              >
                {displayArc.emoji}
              </span>
              <div className="grow">
                <div className="eyebrow">{activeRun ? (activeRun.completedAt ? 'TAMAMLANDI' : 'DEVAM EDEN HİKÂYE') : 'ŞU AN AÇIK'}</div>
                <h2 className="story-hero__title">{displayArc.title}</h2>
                <p className="story-hero__subtitle">{displayArc.subtitle}</p>
              </div>
            </div>
            <p className="story-hero__intro">{displayArc.intro}</p>
            <div className="row row--wrap" style={{ gap: 7, marginTop: 12 }}>
              <Chip tone="accent"><CalendarDays size={12} /> {displayArc.chapters.length} bölüm</Chip>
              <Chip>{displayArc.windowLabel}</Chip>
              {activeRun && <Chip><CheckCircle2 size={12} /> {doneCount}/{displayArc.chapters.length}</Chip>}
            </div>

            {activeRun ? (
              <div className="story-hero__progress">
                <Progress value={doneCount / displayArc.chapters.length} tall />
                {activeRun.completedAt ? (
                  <p className="story-hero__closing">{displayArc.closing}</p>
                ) : currentChapter ? (
                  <p className="tiny">
                    {currentUnlocked
                      ? `Sıradaki bölüm: ${currentChapter.title}. Bir görevi seç, bugünün kutusuna al.`
                      : `Sıradaki bölüm ${daysUntilChapter(activeRun, currentChapter.number)} gün sonra açılıyor. Acele yok.`}
                  </p>
                ) : null}
              </div>
            ) : completedThisYear ? (
              <p className="story-hero__closing">{displayArc.closing}</p>
            ) : (
              <Button variant="primary" block style={{ marginTop: 14 }} onClick={start}>
                Hikâyeye başla <ArrowRight size={16} />
              </Button>
            )}
          </Card>

          {activeRun && (
            <section style={{ marginTop: 18 }}>
              <SectionTitle
                title="Bölümler"
                action={<span className="tiny">{doneCount}/{displayArc.chapters.length} tamamlandı</span>}
              />
              <div className="story-chapters">
                {displayArc.chapters.map((chapter) => {
                  const done = activeRun.completedChapters.includes(chapter.id);
                  const unlocked = isChapterUnlocked(activeRun, chapter.number, now);
                  const isCurrent = currentChapter?.id === chapter.id;
                  const chosenTaskId = activeRun.chapterTasks[chapter.id];
                  const chosenTask = chapter.tasks.find((task) => task.id === chosenTaskId);
                  const inToday = todayDay?.story?.chapterId === chapter.id;
                  return (
                    <article
                      key={chapter.id}
                      className={`story-chapter ${done ? 'story-chapter--done' : isCurrent && unlocked ? 'story-chapter--current' : 'story-chapter--locked'}`}
                    >
                      <header className="story-chapter__head">
                        <span className="story-chapter__number" aria-hidden>
                          {done ? <Check size={15} /> : String(chapter.number).padStart(2, '0')}
                        </span>
                        <div className="grow">
                          <div className="eyebrow">{chapter.kicker}</div>
                          <h3>{chapter.title}</h3>
                        </div>
                        {done ? (
                          <Chip tone="live"><Check size={11} /> tamam</Chip>
                        ) : isCurrent && unlocked ? (
                          <Chip tone="accent">bu hafta</Chip>
                        ) : (
                          <Chip><Lock size={11} /> kilitli</Chip>
                        )}
                      </header>

                      {done ? (
                        <div className="story-chapter__done">
                          <span>{chosenTask?.text ?? 'Bu bölüm tamamlandı.'}</span>
                          {chosenTask && <span className="tiny">{taskTimeLabel(chosenTask)} · {CATEGORIES[chosenTask.category].short}</span>}
                        </div>
                      ) : isCurrent && unlocked ? (
                        <>
                          <p className="story-chapter__text">{chapter.story}</p>
                          <div className="story-chapter__prompt">
                            <span className="eyebrow">Bu haftanın sorusu</span>
                            <p>“{chapter.prompt}”</p>
                          </div>
                          {todayDone && !inToday ? (
                            <div className="story-chapter__wait">
                              Bugünün görevini tamamladın. Bu bölüm yarın da burada; acele yok.
                            </div>
                          ) : (
                            <div className="story-tasks">
                              {chapter.tasks.map((task) => (
                                <button
                                  type="button"
                                  key={task.id}
                                  className={`story-task ${inToday && todayDay?.taskId === task.id ? 'is-today' : ''}`}
                                  onClick={() => choose(displayArc, chapter, task.id)}
                                >
                                  <span className="story-task__text">
                                    <strong>{task.text}</strong>
                                    <span>{taskTimeLabel(task)} · {CATEGORIES[task.category].short}</span>
                                  </span>
                                  <span className="story-task__cta">
                                    {inToday && todayDay?.taskId === task.id ? 'Aç' : 'Bugüne al'}
                                    <ArrowRight size={14} />
                                  </span>
                                </button>
                              ))}
                            </div>
                          )}
                        </>
                      ) : (
                        <>
                          <p className="story-chapter__teaser">{chapter.teaser}</p>
                          <div className="story-chapter__lock">
                            <Lock size={13} />
                            <span>
                              {unlocked
                                ? 'Önce süren bölümü tamamla.'
                                : `${daysUntilChapter(activeRun, chapter.number)} gün sonra açılır · ${unlockLabel(activeRun, chapter.number)}`}
                            </span>
                          </div>
                        </>
                      )}
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          {!activeRun && (
            <Card tight className="story-how">
              <div className="eyebrow">Nasıl işler</div>
              <div className="story-how__row">
                <span>01</span>
                <p>Hikâye başladığında ilk bölüm hemen açılır. Sonraki bölümler yedi günde bir gelir.</p>
              </div>
              <div className="story-how__row">
                <span>02</span>
                <p>Her bölümde iki küçük görev var. Birini bugünün kutusuna alıp tamamlaman yeterli.</p>
              </div>
              <div className="story-how__row">
                <span>03</span>
                <p>Bölümü kaçırmak diye bir şey yok. Hikâye, sen dönene kadar bekler; ceza ya da geri sayım yok.</p>
              </div>
            </Card>
          )}
        </>
      ) : (
        <Card tight className="story-empty">
          <Compass size={28} color="var(--accent)" />
          <h2 className="h3">Şu an açık bir hikâye yok.</h2>
          <p className="small muted">
            Yılın dört hikâyesi kendi penceresinde açılır. Biri başladığında burada seni bekliyor olacak.
          </p>
        </Card>
      )}

      <section style={{ marginTop: 20 }}>
        <SectionTitle title="Yılın hikâyeleri" action={<span className="tiny">4 yay</span>} />
        <div className="story-arcs">
          {STORY_ARCS.map((arc) => {
            const isActive = activeRun?.arcId === arc.id;
            const done = isStoryCompletedThisYear(story, arc.id, now);
            const open = isStoryArcOpen(arc, now);
            return (
              <Card
                key={arc.id}
                tight
                className={`story-arc ${isActive ? 'story-arc--active' : ''}`}
                style={isActive ? { borderColor: `${arc.accent}55` } : undefined}
              >
                <span className="story-arc__emoji" style={{ background: arc.soft }} aria-hidden>{arc.emoji}</span>
                <div className="grow">
                  <div className="row row--between" style={{ gap: 8 }}>
                    <strong>{arc.title}</strong>
                    <Chip tone={isActive ? 'accent' : done ? 'live' : undefined}>
                      {isActive && !activeRun?.completedAt ? 'sürüyor' : done ? 'tamam' : open ? 'açık' : 'yakında'}
                    </Chip>
                  </div>
                  <div className="tiny" style={{ marginTop: 3 }}>{arc.subtitle} · {arc.windowLabel}</div>
                </div>
                {isActive && <ChevronRight size={15} className="story-arc__chev" />}
              </Card>
            );
          })}
        </div>
      </section>

      <p className="legal" style={{ marginTop: 16 }}>
        Hikâye ilerlemesi cihazında saklanır. Takvim pencereleri yaklaşık aralıklardır; bayram ve sınav tarihleri
        yıla göre kayabilir. Bu ekran terapi değildir; zorlanırsan bir yakınına ya da bir uzmana danışabilirsin.
      </p>
    </div>
  );
}
