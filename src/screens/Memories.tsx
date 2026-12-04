import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookHeart, Search } from 'lucide-react';
import { Button, Card, Chip, EmptyState, ScreenHeader, Stat } from '../components/ui';
import { CATEGORIES } from '../data/tasks';
import { MOOD_BY_ID } from '../data/moods';
import { formatDateTR, monthLabel } from '../lib/date';
import { useGame } from '../store/useGame';
import { usePhoto } from '../components/Postcard';
import { PostcardSheet } from '../components/PostcardSheet';
import type { Completion } from '../types';

type Filter = 'tumu' | 'notlu' | 'duygulu';

export function MemoriesScreen() {
  const navigate = useNavigate();
  const state = useGame();
  const [filter, setFilter] = useState<Filter>('tumu');
  const [query, setQuery] = useState('');
  const [active, setActive] = useState<Completion | null>(null);

  const memories = useMemo(() => {
    const list = state.completions.filter((c) => Boolean(c.note?.trim()) || Boolean(c.mood));
    return list.slice().sort((a, b) => (a.at < b.at ? 1 : -1));
  }, [state.completions]);

  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('tr-TR');
    return memories.filter((c) => {
      if (filter === 'notlu' && !c.note?.trim()) return false;
      if (filter === 'duygulu' && !c.mood) return false;
      if (!q) return true;
      return `${c.text} ${c.note ?? ''}`.toLocaleLowerCase('tr-TR').includes(q);
    });
  }, [filter, memories, query]);

  const grouped = useMemo(() => {
    const map = new Map<string, Completion[]>();
    for (const item of filtered) {
      const key = item.day.slice(0, 7);
      const list = map.get(key) ?? [];
      list.push(item);
      map.set(key, list);
    }
    return [...map.entries()];
  }, [filtered]);

  const noted = memories.filter((c) => c.note?.trim()).length;
  const mooded = memories.filter((c) => c.mood).length;

  return (
    <div className="screen screen--no-tabs">
      <ScreenHeader
        title="Anılar"
        subtitle="Küçük şeylerin kaydı"
        back={() => navigate('/profil')}
        right={<Chip tone="accent"><BookHeart size={11} /> {memories.length}</Chip>}
      />

      <div className="stats-row" style={{ marginBottom: 14 }}>
        <Stat value={noted} label="not" />
        <Stat value={mooded} label="duygu" />
        <Stat value={new Set(memories.map((m) => m.day)).size} label="gün" />
      </div>

      <div className="search-field">
        <Search size={16} />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Anılarda ara…"
          aria-label="Anılarda ara"
        />
      </div>

      <div className="row" style={{ gap: 6, margin: '10px 0 4px', flexWrap: 'wrap' }}>
        {([
          ['tumu', 'Tümü'],
          ['notlu', 'Notlu'],
          ['duygulu', 'Duygulu'],
        ] as [Filter, string][]).map(([id, label]) => (
          <button key={id} type="button" className={`chip ${filter === id ? 'chip--accent' : ''}`} onClick={() => setFilter(id)}>
            {label}
          </button>
        ))}
      </div>

      {memories.length === 0 ? (
        <>
          <EmptyState icon="💭" title="Henüz anı yok" text="Görev sonrası bir not bırak ya da duygunu seç; o an burada birikecek." />
          <Button variant="primary" block onClick={() => navigate('/')}>Bugünün kutusu</Button>
        </>
      ) : filtered.length === 0 ? (
        <Card tight style={{ marginTop: 12, textAlign: 'center' }}>
          <div className="small">Bu filtreyle eşleşen anı yok.</div>
          <button type="button" className="btn btn--quiet" style={{ marginTop: 8 }} onClick={() => { setFilter('tumu'); setQuery(''); }}>
            Filtreleri temizle
          </button>
        </Card>
      ) : (
        grouped.map(([month, items]) => (
          <section key={month} style={{ marginTop: 18 }}>
            <div className="eyebrow" style={{ marginBottom: 8 }}>
              {monthLabel(Number(month.slice(5, 7)) - 1)} {month.slice(0, 4)} · {items.length}
            </div>
            <div className="stack gap-10">
              {items.map((item) => (
                <MemoryCard key={item.id} item={item} onClick={() => setActive(item)} />
              ))}
            </div>
          </section>
        ))
      )}

      <PostcardSheet
        completion={active}
        frame={state.inventory.equipped.frame}
        onClose={() => setActive(null)}
      />

      <Card tight style={{ marginTop: 18 }}>
        <div className="row" style={{ gap: 9 }}>
          <BookHeart size={15} color="var(--accent)" />
          <div className="tiny grow">Anılar yalnızca bu cihazda saklanır ve bulut yedeğine gönderilmez.</div>
        </div>
      </Card>
    </div>
  );
}


function MemoryCard({ item, onClick }: { item: Completion; onClick?: () => void }) {
  const photo = usePhoto(item);
  const mood = item.mood ? MOOD_BY_ID[item.mood] : null;
  const cat = CATEGORIES[item.category];
  return (
    <Card tight onClick={onClick}>
      <div className="row" style={{ gap: 10, alignItems: 'flex-start' }}>
        {photo && (
          <img
            src={photo}
            alt=""
            style={{ width: 58, height: 58, objectFit: 'cover', borderRadius: 12, flex: 'none' }}
          />
        )}
        <div className="grow" style={{ minWidth: 0 }}>
          <div className="row" style={{ gap: 6, marginBottom: 4 }}>
            <span className="tiny">{cat?.name ?? item.category}</span>
            <span className="tiny">·</span>
            <span className="tiny">{formatDateTR(item.day, { weekday: true })}</span>
          </div>
          <div className="small strong">{item.text}</div>
          {item.note?.trim() && (
            <p className="small muted" style={{ margin: '6px 0 0', fontStyle: 'italic' }}>“{item.note}”</p>
          )}
        </div>
        {mood && <Chip tone="soft">{mood.emoji} {mood.label}</Chip>}
      </div>
    </Card>
  );
}
