import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowUp, Lightbulb, Plus, ShieldCheck } from 'lucide-react';
import { Button, Card } from './ui';
import { useGame } from '../store/useGame';
import { fetchSuggestions, voteSuggestion, type Suggestion } from '../lib/social';
import { CATEGORIES } from '../data/tasks';

/** 0.16.0 · Keşfet'te haftanın topluluk önerileri; oy vermek tek dokunuş. */
export function SuggestionSpotlight() {
  const navigate = useNavigate();
  const state = useGame();
  const [items, setItems] = useState<Suggestion[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetchSuggestions().then((result) => {
      if (!active) return;
      setItems(result.items);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const vote = async (item: Suggestion) => {
    if (state.suggestionVotes.includes(item.id)) {
      state.notify('Bu öneriye zaten oy verdin.', 'soft');
      return;
    }
    state.markSuggestionVote(item.id);
    setItems((prev) => prev.map((s) => (s.id === item.id ? { ...s, votes: s.votes + 1 } : s)));
    if (item.id > 0) {
      const votes = await voteSuggestion(item.id);
      if (votes === null) {
        setItems((prev) => prev.map((s) => (s.id === item.id ? { ...s, votes: item.votes } : s)));
        state.notify('Oy kaydedilemedi; birazdan tekrar dene.', 'soft');
        return;
      }
      setItems((prev) => prev.map((s) => (s.id === item.id ? { ...s, votes } : s)));
    }
    state.notify('Oyun eklendi. Editör onayından sonra görev havuzuna girebilir.', 'success');
  };

  const sorted = items
    .filter((item) => item.status !== 'reddedildi')
    .slice()
    .sort((a, b) => b.votes - a.votes)
    .slice(0, 3);

  return (
    <Card tight style={{ marginTop: 18 }}>
      <div className="row row--between" style={{ alignItems: 'flex-start' }}>
        <div className="row" style={{ gap: 9, alignItems: 'flex-start' }}>
          <Lightbulb size={16} color="var(--accent)" style={{ flex: 'none', marginTop: 2 }} />
          <div>
            <div className="small strong">Topluluk önerileri</div>
            <div className="tiny">En çok oy alanlar editör onayına gider.</div>
          </div>
        </div>
        <button type="button" className="btn btn--quiet" style={{ fontSize: '0.68rem', flex: 'none' }} onClick={() => navigate('/sosyal?sekme=oneriler')}>
          <Plus size={13} /> Öner
        </button>
      </div>

      {loading ? (
        <p className="tiny" style={{ margin: '10px 0 0' }}>Öneriler yükleniyor…</p>
      ) : sorted.length === 0 ? (
        <p className="tiny" style={{ margin: '10px 0 0', lineHeight: 1.45 }}>
          Henüz öneri yok. İlk küçük fikri sen yaz; editör ekibi güvenli olanları yayınlar.
        </p>
      ) : (
        <div className="stack gap-8" style={{ marginTop: 10 }}>
          {sorted.map((item, index) => {
            const voted = state.suggestionVotes.includes(item.id);
            return (
              <div key={item.id} className="row" style={{ gap: 9, alignItems: 'center' }}>
                <span className="tiny mono" style={{ width: 14, color: 'var(--muted-2)' }}>{index + 1}</span>
                <div className="grow" style={{ minWidth: 0 }}>
                  <div className="small" style={{ lineHeight: 1.35 }}>{item.text}</div>
                  <div className="tiny" style={{ marginTop: 2 }}>
                    {CATEGORIES[item.category]?.short ?? 'görev'} · {item.status === 'yayinda' ? 'yayında' : 'editör inceliyor'}
                  </div>
                </div>
                <button
                  type="button"
                  className="reaction"
                  onClick={() => vote(item)}
                  aria-label={voted ? 'Oy verildi' : 'Oy ver'}
                  aria-pressed={voted}
                  style={voted ? { borderColor: 'var(--accent)', color: 'var(--accent)' } : undefined}
                >
                  <ArrowUp size={13} /> {item.votes}
                </button>
              </div>
            );
          })}
        </div>
      )}

      <div className="row" style={{ gap: 6, marginTop: 10, alignItems: 'flex-start' }}>
        <ShieldCheck size={12} color="var(--good)" style={{ flex: 'none', marginTop: 1 }} />
        <span className="tiny" style={{ lineHeight: 1.45 }}>
          Öneriler anonimdir. Küfür, siyaset, din, alkol, kumar veya para harcatma içeren metinler yayınlanmaz.
        </span>
      </div>
    </Card>
  );
}
