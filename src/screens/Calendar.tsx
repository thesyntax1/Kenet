import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Feather, Sparkles } from 'lucide-react';
import { Button, Card, Chip, ScreenHeader, Sheet, Stat } from '../components/ui';
import { CATEGORIES } from '../data/tasks';
import { MOODS, moodById } from '../data/moods';
import { promptById } from '../data/journal';
import { formatDateTR, formatTime, monthLabel } from '../lib/date';
import { monthCalendar, monthKey, parseMonthKey, shiftMonth } from '../engine/calendar';
import { moodCounts } from '../engine/stats';
import { useGame } from '../store/useGame';
import type { Completion, MoodId } from '../types';

const WEEKDAYS = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];

export function CalendarScreen() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const state = useGame();
  const now = new Date();
  const initial = parseMonthKey(params.get('ay') ?? monthKey(now.getFullYear(), now.getMonth()));
  const [view, setView] = useState(initial);
  const [selected, setSelected] = useState<string | null>(null);

  const key = monthKey(view.year, view.month);
  const days = useMemo(() => monthCalendar(view.year, view.month), [view]);
  const monthItems = useMemo(() => state.completions.filter((c) => c.day.startsWith(key)), [state.completions, key]);
  const byDay = useMemo(() => {
    const map = new Map<string, Completion[]>();
    for (const item of monthItems) {
      const list = map.get(item.day) ?? [];
      list.push(item);
      map.set(item.day, list);
    }
    return map;
  }, [monthItems]);
  const moods = useMemo(() => moodCounts(monthItems), [monthItems]);
  const topMood = (Object.entries(moods) as [MoodId, number][]).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  const activeDays = byDay.size;
  const monthJournal = useMemo(() => state.journal.filter((entry) => entry.day.startsWith(key)), [state.journal, key]);

  const go = (delta: number) => {
    const next = shiftMonth(view.year, view.month, delta);
    setView(next);
    setParams({ ay: monthKey(next.year, next.month) }, { replace: true });
  };

  const today = new Date();
  const isCurrentMonth = view.year === today.getFullYear() && view.month === today.getMonth();
  const selectedItems = selected ? byDay.get(selected) ?? [] : [];
  const selectedJournal = selected ? state.journal.filter((entry) => entry.day === selected) : [];
  const selectedMood =
    selectedItems.find((item) => item.mood)?.mood ??
    selectedJournal.find((entry) => entry.mood)?.mood ??
    (selected ? state.moodsByDay[selected] : undefined) ??
    null;

  return (
    <div className="screen screen--no-tabs">
      <ScreenHeader
        title="Takvim"
        subtitle="Her hücre bir gün"
        back={() => navigate('/profil')}
        right={<Chip tone="accent"><Sparkles size={11} /> {monthItems.length}</Chip>}
      />

      <Card tight>
        <div className="row row--between" style={{ marginBottom: 12 }}>
          <button type="button" className="btn btn--icon btn--ghost" onClick={() => go(-1)} aria-label="Önceki ay">
            <ChevronLeft size={18} />
          </button>
          <div className="center" style={{ textAlign: 'center' }}>
            <h2 className="h2" style={{ fontSize: '1.2rem', margin: 0 }}>{monthLabel(view.month)} {view.year}</h2>
            <span className="tiny">{activeDays} aktif gün{topMood ? ` · ${moodById(topMood)?.label}` : ''}</span>
          </div>
          <button
            type="button"
            className="btn btn--icon btn--ghost"
            onClick={() => go(1)}
            aria-label="Sonraki ay"
            disabled={isCurrentMonth}
          >
            <ChevronRight size={18} />
          </button>
        </div>

        <div className="calendar">
          {WEEKDAYS.map((day) => (
            <span key={day} className="calendar__weekday">{day}</span>
          ))}
          {days.map((day) => {
            const items = byDay.get(day.key) ?? [];
            const mood = items.find((item) => item.mood)?.mood ?? state.moodsByDay[day.key];
            const moodMeta = moodById(mood);
            return (
              <button
                key={day.key}
                type="button"
                className={[
                  'calendar__cell',
                  day.inMonth ? '' : 'calendar__cell--out',
                  day.isToday ? 'calendar__cell--today' : '',
                  day.isFuture ? 'calendar__cell--future' : '',
                  items.length ? 'calendar__cell--done' : '',
                ].filter(Boolean).join(' ')}
                onClick={() => setSelected(day.key)}
                aria-label={`${formatDateTR(day.key, { weekday: true, year: true })}${items.length ? `, ${items.length} görev` : ''}${moodMeta ? `, ${moodMeta.label}` : ''}`}
                title={`${formatDateTR(day.key)}${items.length ? ` · ${items.length} görev` : ''}`}
                style={moodMeta && day.inMonth ? { boxShadow: `inset 0 -2px 0 ${moodMeta.color}` } : undefined}
              >
                <span className="calendar__num">{day.day}</span>
                {items.length > 0 && <span className="calendar__dot" style={{ background: moodMeta?.color ?? 'var(--accent)' }} />}
              </button>
            );
          })}
        </div>

        <div className="row row--between" style={{ marginTop: 12 }}>
          <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
            {MOODS.filter((mood) => moods[mood.id]).map((mood) => (
              <span key={mood.id} className="tiny" style={{ color: mood.color }}>{mood.emoji} {moods[mood.id]}</span>
            ))}
            {activeDays === 0 && <span className="tiny">Bu ay henüz bir kartpostal yok.</span>}
          </div>
          {!isCurrentMonth && (
            <Button
              variant="quiet"
              onClick={() => {
                const t = new Date();
                const cur = { year: t.getFullYear(), month: t.getMonth() };
                setView(cur);
                setParams({ ay: monthKey(cur.year, cur.month) }, { replace: true });
              }}
            >
              Bu aya dön
            </Button>
          )}
        </div>
      </Card>

      <div className="stats-row" style={{ marginTop: 12 }}>
        <Stat value={monthItems.length} label="kartpostal" />
        <Stat value={activeDays} label="aktif gün" />
        <Stat value={monthJournal.length} label="günlük yazısı" />
      </div>

      <Card tight style={{ marginTop: 12 }}>
        <div className="row" style={{ gap: 10 }}>
          <span className="list-row__icon"><Feather size={16} /></span>
          <div className="grow">
            <div style={{ fontWeight: 650, fontSize: '0.9rem' }}>Bu ayın günlüğü</div>
            <div className="tiny">{monthJournal.length ? `${monthJournal.length} yazı yazdın.` : 'Henüz yazmadın; bir cümle yeter.'}</div>
          </div>
          <Button variant="soft" onClick={() => navigate('/gunluk')}>Aç</Button>
        </div>
      </Card>

      <p className="legal" style={{ marginTop: 12 }}>
        Takvim yalnızca cihazındaki kayıtlardan oluşur. Boş günler bir eksiklik değil; ritmin doğal araları.
      </p>

      <Sheet open={Boolean(selected)} onClose={() => setSelected(null)} eyebrow={selected ? formatDateTR(selected, { weekday: true, year: true }) : ''} title={selectedItems.length ? 'O gün ne oldu?' : 'Sakin bir gün'}>
        {selected && (
          <div className="stack gap-12">
            {selectedItems.length === 0 ? (
              <p className="small muted" style={{ margin: 0 }}>
                Bu gün bir görev tamamlanmamış. Kutucuk bunu bir eksi olarak saymıyor; yarın yeni bir kutu var.
                {selectedJournal.length > 0 ? ' Yine de o gün bir şey yazmışsın:' : ''}
              </p>
            ) : (
              selectedItems.map((item) => {
                const mood = moodById(item.mood);
                return (
                  <div key={item.id} className="card card--inset card--tight">
                    <div className="row row--between" style={{ marginBottom: 6 }}>
                      <span className="tiny" style={{ color: CATEGORIES[item.category].color }}>
                        {CATEGORIES[item.category].name}
                      </span>
                      <span className="tiny">{formatTime(item.at)}</span>
                    </div>
                    <p className="small" style={{ margin: 0, lineHeight: 1.5 }}>“{item.text}”</p>
                    {item.note && <p className="tiny" style={{ margin: '6px 0 0' }}>{item.note}</p>}
                    <div className="row" style={{ gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
                      <Chip><Sparkles size={11} /> +{item.sparks}</Chip>
                      {item.partial && <Chip>kısmen</Chip>}
                      {mood && (
                        <span className="mood-pill mood-pill--on" style={{ color: mood.color, background: mood.soft, borderColor: mood.color }}>
                          {mood.emoji} {mood.label}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            )}

            {selectedJournal.length > 0 && (
              <div className="stack gap-8">
                <div className="label">O günün günlüğü</div>
                {selectedJournal.map((entry) => (
                  <div key={entry.id} className="journal-card">
                    {promptById(entry.promptId) && <div className="journal-card__prompt">{promptById(entry.promptId)?.text}</div>}
                    <p className="journal-card__text">{entry.text}</p>
                  </div>
                ))}
              </div>
            )}

            {selectedMood && (
              <div className="row" style={{ gap: 6 }}>
                <span className="tiny">O günün hissi:</span>
                <span className="tiny" style={{ color: moodById(selectedMood)?.color }}>
                  {moodById(selectedMood)?.emoji} {moodById(selectedMood)?.label}
                </span>
              </div>
            )}

            <div className="row" style={{ gap: 8 }}>
              <Button variant="soft" block onClick={() => navigate('/koleksiyon')}>Koleksiyon</Button>
              <Button variant="ghost" block onClick={() => navigate('/gunluk')}>Günlüğe yaz</Button>
            </div>
          </div>
        )}
      </Sheet>
    </div>
  );
}
