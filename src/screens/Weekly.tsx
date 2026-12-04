import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, ChevronRight, Quote, Sparkles } from 'lucide-react';
import { Button, Card, Chip, Progress, ScreenHeader, SectionTitle, Stat } from '../components/ui';
import { CATEGORIES } from '../data/tasks';
import { MOODS } from '../data/moods';
import { weeklyReport } from '../engine/stats';
import { addDays, dayKey, formatDateTR, weekStartKey } from '../lib/date';
import { useGame } from '../store/useGame';
import type { MoodId } from '../types';

const PROMPTS = [
  {
    key: 'wins' as const,
    label: 'Bu hafta seni en çok ne iyi getirdi?',
    hint: 'Bir görev, bir kişi, bir an… tek bir şey yeter.',
    placeholder: 'Bu hafta beni iyi eden şey…',
  },
  {
    key: 'friction' as const,
    label: 'Neyi zorlaştırdı?',
    hint: 'Suçlama yok; sadece fark et.',
    placeholder: 'Zorlayan şey şuydu…',
  },
  {
    key: 'intention' as const,
    label: 'Gelecek hafta için tek bir niyet',
    hint: 'Küçük ve yapılabilir olsun. “Daha iyi olacağım” değil, “üç kez yürüyeceğim”.',
    placeholder: 'Gelecek hafta…',
  },
];

export function WeeklyScreen() {
  const navigate = useNavigate();
  const state = useGame();
  const report = useMemo(() => weeklyReport(state.completions, new Date()), [state.completions]);
  const weekKey = weekStartKey(dayKey());
  const existing = (state.reviews ?? []).find((review) => review.weekKey === weekKey);
  const history = (state.reviews ?? []).filter((review) => review.weekKey !== weekKey);

  const [wins, setWins] = useState(existing?.wins ?? '');
  const [friction, setFriction] = useState(existing?.friction ?? '');
  const [intention, setIntention] = useState(existing?.intention ?? '');
  const [mood, setMood] = useState<MoodId | null>(existing?.mood ?? null);

  const max = Math.max(1, ...report.days.map((day) => day.count));
  const top = report.topCategory ? CATEGORIES[report.topCategory] : null;
  const range = `${formatDateTR(report.weekKey)} – ${formatDateTR(addDays(report.weekKey, 6))}`;

  const save = () => {
    const outcome = state.saveWeeklyReview({ wins, friction, intention, mood });
    state.notify(outcome.message, outcome.ok ? 'success' : 'soft');
  };

  return (
    <div className="screen screen--no-tabs weekly-screen">
      <ScreenHeader
        title="Hafta Kapanışı"
        subtitle={range}
        back={() => navigate('/')}
        right={<Chip tone={existing ? 'accent' : 'soft'}>{existing ? 'kaydedildi' : 'yeni'}</Chip>}
      />

      <div className="stats-row">
        <Stat value={report.total} label="görev" />
        <Stat value={report.activeDays} label="aktif gün" />
        <Stat value={`+${report.sparks}`} label="kıvılcım" />
      </div>

      <Card tight className="weekly-chart">
        <div className="row row--between" style={{ marginBottom: 12 }}>
          <div>
            <div className="eyebrow">Bu haftanın izi</div>
            <div className="h3">Yedi günün ritmi</div>
          </div>
          <Chip tone="soft">{top ? top.name : 'henüz sakin'}</Chip>
        </div>
        <div className="weekly-bars" role="img" aria-label={`Bu hafta ${report.total} görev, ${report.activeDays} aktif gün.`}>
          {report.days.map((day) => (
            <div key={day.key} className="weekly-bar">
              <span className="weekly-bar__track">
                <span className="weekly-bar__fill" style={{ height: `${Math.max(4, (day.count / max) * 100)}%` }} />
              </span>
              <span className="weekly-bar__label">{formatDateTR(day.key).split(' ')[0]}</span>
            </div>
          ))}
        </div>
        <div className="row row--between" style={{ marginTop: 11 }}>
          <span className="tiny">{report.bestDay ? `En dolu gün: ${formatDateTR(report.bestDay, { weekday: true })}` : 'Bu hafta henüz bir görev yok.'}</span>
          <Progress value={report.activeDays / 7} />
        </div>
      </Card>

      <Card className="weekly-prompts">
        <div className="row row--between">
          <div>
            <div className="eyebrow">Kendine sor</div>
            <div className="h3">Haftayı kapat</div>
          </div>
          <Sparkles size={18} color="var(--accent)" />
        </div>
        <p className="tiny" style={{ margin: '6px 0 12px' }}>
          Üç cümle yeter. Yazdıkların cihazında kalır; kimseyle paylaşılmaz.
        </p>
        {PROMPTS.map((prompt) => (
          <div key={prompt.key} className="field" style={{ marginTop: 11 }}>
            <label className="label" htmlFor={`weekly-${prompt.key}`}>{prompt.label}</label>
            <textarea
              id={`weekly-${prompt.key}`}
              className="textarea"
              maxLength={prompt.key === 'intention' ? 300 : 900}
              placeholder={prompt.placeholder}
              value={prompt.key === 'wins' ? wins : prompt.key === 'friction' ? friction : intention}
              onChange={(event) => {
                const value = event.target.value;
                if (prompt.key === 'wins') setWins(value);
                else if (prompt.key === 'friction') setFriction(value);
                else setIntention(value);
              }}
              style={{ minHeight: prompt.key === 'intention' ? 62 : 78 }}
            />
            <span className="tiny">{prompt.hint}</span>
          </div>
        ))}

        <div className="field" style={{ marginTop: 14 }}>
          <span className="label">Bu haftanın hissi</span>
          <div className="mood-scroll" role="group" aria-label="Haftanın hissi">
            {MOODS.map((item) => {
              const selected = mood === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`mood-chip mood-chip--compact ${selected ? 'mood-chip--on' : ''}`}
                  aria-pressed={selected}
                  style={selected ? { borderColor: item.color, background: item.soft } : undefined}
                  onClick={() => setMood(selected ? null : item.id)}
                >
                  <span>{item.emoji}</span>
                  <span className="tiny">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <Button variant="primary" block style={{ marginTop: 14 }} onClick={save}>
          <Check size={16} /> {existing ? 'Değerlendirmeyi güncelle' : 'Haftayı kaydet'}
        </Button>
        <p className="tiny" style={{ margin: '8px 0 0', textAlign: 'center' }}>
          {existing ? 'Bu hafta zaten kaydedildi; değiştirebilirsin.' : 'İlk kayıtta +25 kıvılcım.'}
        </p>
      </Card>

      <SectionTitle title="Geçmiş haftalar" action={<span className="tiny">{history.length} kayıt</span>} />
      {history.length === 0 ? (
        <Card tight>
          <Quote size={17} color="var(--muted-2)" />
          <p className="small muted" style={{ margin: '8px 0 0' }}>
            İlk hafta kapanışın burada duracak. Her hafta bir cümle, bir yılın hikâyesi olur.
          </p>
        </Card>
      ) : (
        <div className="stack gap-10">
          {history.slice(0, 12).map((review) => {
            const reviewRange = `${formatDateTR(review.weekKey)} – ${formatDateTR(addDays(review.weekKey, 6))}`;
            const reviewMood = MOODS.find((item) => item.id === review.mood);
            return (
              <Card key={review.id} tight>
                <div className="row row--between" style={{ gap: 8 }}>
                  <div className="row" style={{ gap: 7 }}>
                    <span className="tiny">{reviewRange}</span>
                    {reviewMood && <Chip tone="soft">{reviewMood.emoji} {reviewMood.label}</Chip>}
                  </div>
                  <ChevronRight size={15} color="var(--muted-2)" />
                </div>
                {review.wins && <p className="small" style={{ margin: '8px 0 0' }}>{review.wins}</p>}
                {review.intention && <p className="tiny" style={{ margin: '6px 0 0' }}>Niyet: {review.intention}</p>}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
