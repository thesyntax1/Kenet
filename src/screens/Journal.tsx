import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Feather, Trash2 } from 'lucide-react';
import { Button, Card, Chip, EmptyState, ScreenHeader, Sheet, Stat } from '../components/ui';
import { JOURNAL_PROMPTS, PROMPT_TONES, promptById, promptForDay } from '../data/journal';
import { MOODS, moodById } from '../data/moods';
import { dayKey, formatDateTR, formatTime, monthLabel, parseDay } from '../lib/date';
import { vibrate } from '../lib/feedback';
import { useGame } from '../store/useGame';
import type { JournalEntry, MoodId } from '../types';

export function JournalScreen() {
  const navigate = useNavigate();
  const state = useGame();
  const today = dayKey();
  const [prompt, setPrompt] = useState(() => promptForDay(today));
  const [text, setText] = useState('');
  const [mood, setMood] = useState<MoodId | null>(null);
  const [pendingDelete, setPendingDelete] = useState<JournalEntry | null>(null);

  const entries = state.journal;
  const todayEntries = entries.filter((entry) => entry.day === today);
  const daysWritten = new Set(entries.map((entry) => entry.day)).size;
  const last30 = new Set(entries.filter((entry) => entry.day >= dayKey(new Date(Date.now() - 29 * 86400000))).map((entry) => entry.day)).size;

  const grouped = useMemo(() => {
    const map = new Map<string, JournalEntry[]>();
    for (const entry of [...entries].sort((a, b) => (a.at < b.at ? 1 : -1))) {
      const key = entry.day.slice(0, 7);
      const list = map.get(key) ?? [];
      list.push(entry);
      map.set(key, list);
    }
    return [...map.entries()];
  }, [entries]);

  const save = () => {
    const entry = state.saveJournal({ text, promptId: prompt.id, mood: mood ?? undefined });
    if (!entry) {
      state.notify('Bir cümle yazmadan kaydedemem.', 'soft');
      return;
    }
    setText('');
    setMood(null);
    vibrate(state.preferences.haptics, [10, 24, 10]);
    state.notify('Günlüğe eklendi. Bu yazı cihazında kalır.', 'success');
  };

  return (
    <div className="screen screen--no-tabs">
      <ScreenHeader
        title="Günlük"
        subtitle="Kimse okumaz · cihazında kalır"
        back={() => navigate('/profil')}
        right={<Chip tone="accent"><Feather size={11} /> {entries.length}</Chip>}
      />

      <div className="stats-row" style={{ marginBottom: 12 }}>
        <Stat value={entries.length} label="yazı" />
        <Stat value={daysWritten} label="gün" />
        <Stat value={last30} label="son 30 gün" />
      </div>

      <Card glow style={{ padding: 20 }}>
        <div className="row row--between">
          <span className="eyebrow">Bugünün sorusu</span>
          <button
            type="button"
            className="pill"
            onClick={() => {
              const next = JOURNAL_PROMPTS[(JOURNAL_PROMPTS.findIndex((item) => item.id === prompt.id) + 1) % JOURNAL_PROMPTS.length];
              setPrompt(next);
            }}
          >
            başka soru
          </button>
        </div>
        <h1 className="h2" style={{ fontSize: '1.3rem', margin: '8px 0 4px', lineHeight: 1.35 }}>{prompt.text}</h1>
        <p className="tiny" style={{ margin: 0 }}>{prompt.hint}</p>
        <div className="row" style={{ gap: 6, marginTop: 10 }}>
          <span
            className="pill"
            style={{ color: PROMPT_TONES[prompt.tone].color, background: `color-mix(in srgb, ${PROMPT_TONES[prompt.tone].color} 12%, transparent)` }}
          >
            {PROMPT_TONES[prompt.tone].label}
          </span>
        </div>

        <div className="row row--between" style={{ marginTop: 14, marginBottom: 6 }}>
          <span className="label">Yaz</span>
          <span className="tiny">{text.length}/1200</span>
        </div>
        <textarea
          className="textarea"
          value={text}
          maxLength={1200}
          placeholder="İstersen tek bir kelime…"
          onChange={(e) => setText(e.target.value)}
          style={{ minHeight: 120 }}
        />

        <div className="label" style={{ margin: '12px 0 6px' }}>İstersen bir his seç</div>
        <div className="mood-row">
          {MOODS.map((item) => {
            const selected = mood === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`mood-pill ${selected ? 'mood-pill--on' : ''}`}
                aria-pressed={selected}
                style={selected ? { color: item.color, background: item.soft, borderColor: item.color } : undefined}
                onClick={() => {
                  setMood(selected ? null : item.id);
                  vibrate(state.preferences.haptics, 6);
                }}
              >
                <span aria-hidden>{item.emoji}</span> {item.label}
              </button>
            );
          })}
        </div>

        <Button variant="primary" size="lg" block style={{ marginTop: 14 }} disabled={!text.trim()} onClick={save}>
          <Feather size={17} /> Günlüğe kaydet
        </Button>
        <p className="legal" style={{ marginTop: 10 }}>
          Günlük yazıları hiçbir yere gönderilmez, toplulukta görünmez ve bulut yedeğine dahil edilmez. Verilerini
          Ayarlar → Verilerim'den indirebilirsin.
        </p>
      </Card>

      {todayEntries.length > 0 && (
        <Card tight style={{ marginTop: 12 }}>
          <div className="label" style={{ marginBottom: 8 }}>Bugünkü yazıların</div>
          <div className="stack gap-10">
            {todayEntries.map((entry) => (
              <JournalCard key={entry.id} entry={entry} onDelete={() => setPendingDelete(entry)} />
            ))}
          </div>
        </Card>
      )}

      <div style={{ marginTop: 20 }}>
        <div className="row row--between" style={{ marginBottom: 10 }}>
          <h2 className="h3">Geçmiş</h2>
          <span className="tiny">yalnızca sende</span>
        </div>
        {grouped.length === 0 ? (
          <EmptyState
            icon={<span style={{ fontSize: 30 }}>🪶</span>}
            title="Henüz bir yazı yok"
            text="İlk cümleyi bugün yazabilirsin. Bir kelime bile yeterli."
          />
        ) : (
          <div className="stack gap-20">
            {grouped.map(([month, items]) => (
              <section key={month}>
                <div className="row row--between" style={{ marginBottom: 8 }}>
                  <div>
                    <div className="eyebrow">{month.slice(0, 4)}</div>
                    <h3 className="h3">{monthLabel(parseDay(`${month}-01`).getMonth())}</h3>
                  </div>
                  <span className="tiny">{items.length} yazı</span>
                </div>
                <div className="stack gap-10">
                  {items.map((entry) => (
                    <JournalCard key={entry.id} entry={entry} onDelete={() => setPendingDelete(entry)} />
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>

      <Sheet open={Boolean(pendingDelete)} onClose={() => setPendingDelete(null)} title="Bu yazı silinecek" eyebrow="Emin misin?">
        {pendingDelete && (
          <div className="stack gap-12">
            <p className="small muted" style={{ margin: 0 }}>
              {formatDateTR(pendingDelete.day, { year: true })} tarihli yazı kalıcı olarak silinir. Geri alma yok.
            </p>
            <Button
              variant="danger"
              block
              onClick={() => {
                state.deleteJournal(pendingDelete.id);
                state.notify('Yazı silindi.', 'soft');
                setPendingDelete(null);
              }}
            >
              <Trash2 size={16} /> Kalıcı olarak sil
            </Button>
            <Button variant="quiet" block onClick={() => setPendingDelete(null)}>Vazgeç</Button>
          </div>
        )}
      </Sheet>
    </div>
  );
}

function JournalCard({ entry, onDelete }: { entry: JournalEntry; onDelete: () => void }) {
  const prompt = promptById(entry.promptId);
  const mood = moodById(entry.mood);
  return (
    <div className="journal-card">
      <div className="row row--between" style={{ gap: 8 }}>
        <span className="tiny">{formatDateTR(entry.day, { weekday: true, year: true })} · {formatTime(entry.at)}</span>
        <button type="button" className="journal-card__delete" aria-label="Yazıyı sil" onClick={onDelete}>
          <Trash2 size={13} />
        </button>
      </div>
      {prompt && <div className="journal-card__prompt">{prompt.text}</div>}
      <p className="journal-card__text">{entry.text}</p>
      {mood && (
        <span className="mood-pill mood-pill--on" style={{ color: mood.color, background: mood.soft, borderColor: mood.color, alignSelf: 'flex-start' }}>
          {mood.emoji} {mood.label}
        </span>
      )}
    </div>
  );
}
