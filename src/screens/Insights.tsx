import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Activity, BarChart3, Compass, Share2, TrendingDown, TrendingUp } from 'lucide-react';
import { Button, Card, Chip, Progress, ScreenHeader, SectionTitle, Stat } from '../components/ui';
import { CATEGORIES, CATEGORY_ORDER } from '../data/tasks';
import { MOOD_BY_ID } from '../data/moods';
import { formatNumber } from '../engine/progression';
import {
  bestDayPart,
  categoryRadar,
  insightLines,
  momentum,
  weekdayProfile,
  weeklySeries,
} from '../engine/insights';
import { completionRate, moodAverage, moodCounts } from '../engine/stats';
import { moodStrip, moodStripSummary } from '../engine/rhythm';
import { formatDateTR } from '../lib/date';
import { useGame } from '../store/useGame';
import { shareOrCopy } from '../lib/share';
import type { MoodId } from '../types';

const SIZE = 260;
const CENTER = SIZE / 2;
const RADIUS = 92;

function polar(index: number, total: number, value: number) {
  const angle = (Math.PI * 2 * index) / total - Math.PI / 2;
  const r = RADIUS * value;
  return { x: CENTER + Math.cos(angle) * r, y: CENTER + Math.sin(angle) * r };
}

export function InsightsScreen() {
  const navigate = useNavigate();
  const state = useGame();
  const radar = useMemo(() => categoryRadar(state.completions, 3650), [state.completions]);
  const weeks = useMemo(() => weeklySeries(state.completions, 8), [state.completions]);
  const weekdays = useMemo(() => weekdayProfile(state.completions), [state.completions]);
  const lines = useMemo(() => insightLines(state), [state]);
  const part = useMemo(() => bestDayPart(state.completions), [state.completions]);
  const trend = useMemo(() => momentum(state.completions), [state.completions]);
  const moods = useMemo(() => moodCounts(state.completions), [state.completions]);
  const avgMood = useMemo(() => moodAverage(state.completions), [state.completions]);
  const rate = useMemo(() => completionRate(state.completions, 30), [state.completions]);
  const weekMax = Math.max(1, ...weeks.map((w) => w.count));
  const dayMax = Math.max(1, ...weekdays.map((d) => d.count));

  const points = radar
    .map((point, index) => {
      const { x, y } = polar(index, radar.length, Math.max(0.08, point.share));
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  const moodEntries = Object.entries(moods) as [MoodId, number][];
  const strip = moodStrip(state.moodsByDay, 14);
  const stripSummary = moodStripSummary(strip);
  const dailyMoodDays = Object.values(state.moodsByDay);
  const dailyMoodTop = dailyMoodDays.length
    ? (Object.entries(
        dailyMoodDays.reduce<Record<string, number>>((acc, id) => ({ ...acc, [id]: (acc[id] ?? 0) + 1 }), {}),
      ) as [MoodId, number][]).sort((a, b) => b[1] - a[1])[0]
    : null;

  return (
    <div className="screen screen--no-tabs">
      <ScreenHeader
        title="Analiz"
        subtitle="Ritminin desenleri"
        back={() => navigate('/profil')}
        right={<Chip tone="accent"><BarChart3 size={11} /> {state.completions.length}</Chip>}
      />

      <div className="stats-row" style={{ marginBottom: 14 }}>
        <Stat value={`%${Math.round(rate * 100)}`} label="30 gün" />
        <Stat value={formatNumber(state.completions.length)} label="görev" />
        <Stat value={avgMood ? `${avgMood}/5` : '—'} label="duygu" />
      </div>

      <Card glow style={{ padding: 18 }}>
        <div className="row row--between" style={{ marginBottom: 4 }}>
          <div className="eyebrow">Kategori dengesi</div>
          <span className="tiny">tüm zamanlar</span>
        </div>
        <div className="radar-wrap">
          <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="radar" role="img" aria-label="Kategori dağılımı radar grafiği">
            {[0.25, 0.5, 0.75, 1].map((ring) => (
              <polygon
                key={ring}
                points={radar.map((_, index) => {
                  const { x, y } = polar(index, radar.length, ring);
                  return `${x},${y}`;
                }).join(' ')}
                fill="none"
                stroke="rgba(255,255,255,0.08)"
                strokeWidth="1"
              />
            ))}
            {radar.map((point, index) => {
              const { x, y } = polar(index, radar.length, 1);
              return <line key={point.id} x1={CENTER} y1={CENTER} x2={x} y2={y} stroke="rgba(255,255,255,0.07)" strokeWidth="1" />;
            })}
            <polygon points={points} fill="rgba(245,185,66,0.22)" stroke="var(--accent)" strokeWidth="2" strokeLinejoin="round" />
            {radar.map((point, index) => {
              const { x, y } = polar(index, radar.length, Math.max(0.08, point.share));
              return <circle key={point.id} cx={x} cy={y} r="3" fill="var(--accent)" />;
            })}
            {radar.map((point, index) => {
              const { x, y } = polar(index, radar.length, 1.22);
              return (
                <text key={point.id} x={x} y={y} textAnchor="middle" dominantBaseline="middle" className="radar__label">
                  {point.name}
                </text>
              );
            })}
          </svg>
          <div className="stack gap-6 grow" style={{ minWidth: 0 }}>
            {radar.slice().sort((a, b) => b.count - a.count).map((point) => (
              <div key={point.id} className="row row--between" style={{ gap: 8 }}>
                <span className="tiny ellipsis">{point.name}</span>
                <span className="tiny">{point.count}</span>
              </div>
            ))}
          </div>
        </div>
      </Card>

      <section style={{ marginTop: 20 }}>
        <SectionTitle title="Son 8 hafta" action={<span className="tiny">görev</span>} />
        <Card tight>
          <div className="bar-chart" role="img" aria-label="Haftalık görev sayıları">
            {weeks.map((week) => (
              <div key={week.week} className="bar-chart__col">
                <span className="bar-chart__value">{week.count}</span>
                <div className="bar-chart__track">
                  <div className="bar-chart__bar" style={{ height: `${Math.max(4, (week.count / weekMax) * 100)}%` }} />
                </div>
                <span className="bar-chart__label">{week.label}</span>
              </div>
            ))}
          </div>
          <div className="row row--between" style={{ marginTop: 10 }}>
            <span className="tiny">
              {trend.delta > 0 ? <><TrendingUp size={12} /> geçen haftaya göre +{trend.delta}</> : trend.delta < 0 ? <><TrendingDown size={12} /> geçen haftaya göre {trend.delta}</> : <><Activity size={12} /> geçen haftayla aynı</>}
            </span>
            <span className="tiny">{weeks.reduce((sum, w) => sum + w.count, 0)} görev</span>
          </div>
        </Card>
      </section>

      <section style={{ marginTop: 20 }}>
        <SectionTitle title="Haftanın günleri" />
        <Card tight>
          <div className="weekday-bars">
            {weekdays.map((day) => (
              <div key={day.day} className="weekday-bars__item">
                <div className="weekday-bars__track">
                  <div className="weekday-bars__bar" style={{ height: `${Math.max(4, (day.count / dayMax) * 100)}%` }} />
                </div>
                <span className="tiny">{day.label}</span>
              </div>
            ))}
          </div>
          <p className="tiny" style={{ marginBottom: 0 }}>
            {part
              ? `En çok ${part.part === 'sabah' ? 'sabah' : part.part === 'gunduz' ? 'gündüz' : part.part === 'aksam' ? 'akşam' : 'gece'} saatlerinde görev tamamlıyorsun.`
              : 'Birkaç görev sonra burada gün dağılımın görünecek.'}
          </p>
        </Card>
      </section>

      <section style={{ marginTop: 20 }}>
        <SectionTitle title="Duygu dağılımı" />
        <Card tight>
          {moodEntries.length === 0 ? (
            <p className="tiny" style={{ margin: 0 }}>Görev sonrası duygu seçmeye başladığında burada birikir.</p>
          ) : (
            <div className="stack gap-8">
              {moodEntries.sort((a, b) => b[1] - a[1]).map(([id, count]) => {
                const mood = MOOD_BY_ID[id];
                if (!mood) return null;
                const total = moodEntries.reduce((sum, [, c]) => sum + c, 0);
                return (
                  <div key={id}>
                    <div className="row row--between" style={{ marginBottom: 4 }}>
                      <span className="small">{mood.emoji} {mood.label}</span>
                      <span className="tiny">{count} · %{Math.round((count / total) * 100)}</span>
                    </div>
                    <Progress value={count / Math.max(1, Math.max(...moodEntries.map(([, c]) => c)))} />
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </section>

      <section style={{ marginTop: 20 }}>
        <SectionTitle title="Günlük ruh hali" />
        <Card tight>
          <div className="row row--between">
            <div>
              <div className="h3" style={{ margin: 0 }}>{dailyMoodDays.length} gün</div>
              <div className="tiny">ana ekrandan işaretlendi</div>
            </div>
            {dailyMoodTop && MOOD_BY_ID[dailyMoodTop[0]] && (
              <Chip tone="soft">
                {MOOD_BY_ID[dailyMoodTop[0]].emoji} en sık: {MOOD_BY_ID[dailyMoodTop[0]].label}
              </Chip>
            )}
          </div>
          {dailyMoodDays.length === 0 && (
            <p className="tiny" style={{ margin: '8px 0 0' }}>Ana ekranda “Bugün nasılsın?” sorusuna dokun; burada birikir.</p>
          )}
        </Card>
      </section>

      <section style={{ marginTop: 20 }}>
        <SectionTitle title="Son 14 günün havası" action={<span className="tiny">{stripSummary.marked}/14</span>} />
        <Card tight>
          <div
            className="mood-strip"
            role="img"
            aria-label={`Son 14 günün ruh hali şeridi: ${stripSummary.marked} gün işaretli${stripSummary.top && MOOD_BY_ID[stripSummary.top] ? `, en sık ${MOOD_BY_ID[stripSummary.top].label}` : ''}.`}
          >
            {strip.map((entry) => {
              const mood = entry.mood ? MOOD_BY_ID[entry.mood] : null;
              return (
                <div
                  key={entry.day}
                  className={`mood-strip__cell ${mood ? 'mood-strip__cell--on' : ''}`}
                  title={`${formatDateTR(entry.day)}: ${mood ? mood.label : 'işaret yok'}`}
                >
                  <span aria-hidden>{mood ? mood.emoji : '·'}</span>
                  <span className="tiny">{entry.day.slice(8)}</span>
                </div>
              );
            })}
          </div>
          <p className="tiny" style={{ margin: '8px 0 0' }}>
            {stripSummary.marked === 0
              ? 'Ana ekrandaki “Bugün nasılsın?” sorusuna dokundukça burası renklenir.'
              : stripSummary.top && MOOD_BY_ID[stripSummary.top]
                ? `Son iki haftada en sık “${MOOD_BY_ID[stripSummary.top].label}” dedin. Boş günler eksiklik değil.`
                : 'Şerit doluyor. Boş günler eksiklik değil.'}
          </p>
        </Card>
      </section>

      <section style={{ marginTop: 20 }}>
        <SectionTitle title="Küçük gözlemler" />
        <div className="stack gap-8">
          {lines.map((line) => (
            <Card key={line} tight>
              <div className="row" style={{ gap: 9 }}>
                <Compass size={14} color="var(--accent)" style={{ flex: 'none', marginTop: 2 }} />
                <span className="small">{line}</span>
              </div>
            </Card>
          ))}
        </div>
      </section>

      <Card tight style={{ marginTop: 18 }}>
        <div className="row row--between">
          <span className="small strong">Desenlerini paylaş</span>
          <Button
            variant="soft"
            onClick={async () => {
              const top = radar.slice().sort((a, b) => b.count - a.count)[0];
              const outcome = await shareOrCopy({
                title: 'Kutucuk analizim',
                text: `${state.completions.length} görev, %${Math.round(rate * 100)} aktiflik${top ? `, en çok ${top.name.toLowerCase()}` : ''}. Küçük şeyler birikiyor.`,
                url: window.location.origin,
              });
              state.notify(outcome === 'copied' ? 'Kopyalandı.' : outcome === 'share' ? 'Paylaşım açıldı.' : 'Paylaşılamadı.', 'soft');
            }}
          >
            <Share2 size={14} /> Paylaş
          </Button>
        </div>
        <div className="row row--between" style={{ marginTop: 10 }}>
          <span className="tiny">Kategori seçimini değiştirmek önerileri etkiler.</span>
          <button type="button" className="btn btn--quiet" onClick={() => navigate('/ayarlar')}>Ayarlar</button>
        </div>
        <div className="row" style={{ gap: 6, marginTop: 10, flexWrap: 'wrap' }}>
          {CATEGORY_ORDER.map((id) => (
            <Chip key={id} tone={state.profile.categories.includes(id) ? 'accent' : 'soft'}>{CATEGORIES[id].name}</Chip>
          ))}
        </div>
      </Card>
    </div>
  );
}
