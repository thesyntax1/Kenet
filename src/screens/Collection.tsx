import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Camera, ChevronRight, Download, Heart, Search, Share2, Sparkles, BookOpen} from 'lucide-react';
import { Postcard, frameLabel } from '../components/Postcard';
import { PostcardShareActions } from '../components/PostcardSheet';
import { Button, Card, Chip, EmptyState, Progress, SectionTitle, Sheet, Stat } from '../components/ui';
import { CATEGORIES, CATEGORY_ORDER } from '../data/tasks';
import { MOODS, moodById } from '../data/moods';
import { formatDateTR, formatTime, monthLabel, parseDay } from '../lib/date';
import { audioKey, mediaUrl } from '../lib/media';
import { shareOrCopy } from '../lib/share';
import { countByCategory } from '../engine/stats';
import { useGame } from '../store/useGame';
import type { CategoryId, Completion } from '../types';

export function CollectionScreen() {
  const navigate = useNavigate();
  const state = useGame();
  const [filter, setFilter] = useState<'tumu' | CategoryId>('tumu');
  const [onlyPhoto, setOnlyPhoto] = useState(false);
  const [onlyFav, setOnlyFav] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState<Completion | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const completions = state.completions;
  const frame = state.inventory.equipped.frame;

  useEffect(() => {
    let url: string | null = null;
    setAudioUrl(null);
    if (active?.hasAudio) {
      mediaUrl(audioKey(active.taskId, active.day)).then((value) => {
        url = value;
        setAudioUrl(value);
      });
    }
    return () => {
      if (url?.startsWith('blob:')) URL.revokeObjectURL(url);
    };
  }, [active]);

  const favorites = state.favorites;

  const filtered = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase('tr-TR');
    return completions.filter((c) => {
      if (filter !== 'tumu' && c.category !== filter) return false;
      if (onlyPhoto && !c.hasPhoto) return false;
      if (onlyFav && !favorites.includes(c.taskId)) return false;
      if (needle) {
        const haystack = `${c.text} ${c.note ?? ''} ${CATEGORIES[c.category].name} ${c.day}`.toLocaleLowerCase('tr-TR');
        if (!haystack.includes(needle)) return false;
      }
      return true;
    });
  }, [completions, filter, onlyPhoto, onlyFav, favorites, query]);

  const grouped = useMemo(() => {
    const map = new Map<string, Completion[]>();
    for (const c of filtered) {
      const key = c.day.slice(0, 7);
      const items = map.get(key) ?? [];
      items.push(c);
      map.set(key, items);
    }
    return [...map.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1));
  }, [filtered]);

  const cats = countByCategory(completions);
  const photos = completions.filter((c) => c.hasPhoto).length;
  const monthsActive = new Set(completions.map((c) => c.day.slice(0, 7))).size;
  const year = new Date().getFullYear();
  const yearCount = completions.filter((c) => c.day.startsWith(String(year))).length;
  const nextYearGoal = 100;

  const shareCard = async (c: Completion) => {
    const outcome = await shareOrCopy({
      title: 'Kutucuk kartpostalı',
      text: `Kutucuk koleksiyonumdan: “${c.text}” · ${formatDateTR(c.day)}`,
      url: window.location.origin,
    });
    state.notify(outcome === 'copied' ? 'Kartpostal metni kopyalandı.' : outcome === 'failed' ? 'Paylaşım açılamadı.' : 'Paylaşıldı.', 'soft');
  };

  return (
    <div className="screen">
      <header className="topbar">
        <div>
          <div className="eyebrow">Arşiv</div>
          <h1 className="h1" style={{ fontSize: '1.7rem', marginTop: 4 }}>Koleksiyon</h1>
        </div>
        <button type="button" className="pill" onClick={() => navigate('/ozet')}>
          <Download size={14} /> Özet
        </button>
      </header>

      <p className="small muted" style={{ margin: '0 0 14px' }}>
        Her tamamlanan görev bir kartpostal olur. Fotoğrafların cihazında saklanır.
      </p>

      <div className="stats-row" style={{ marginBottom: 14 }}>
        <Stat value={completions.length} label="kartpostal" />
        <Stat value={photos} label="fotoğraflı" />
        <Stat value={monthsActive} label="ay" />
      </div>

      <label className="search-field" style={{ marginBottom: 10 }}>
        <Search size={16} />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Kartpostallarında ara: metin, not, ay…"
          aria-label="Koleksiyonda ara"
          inputMode="search"
        />
        {query && (
          <button type="button" className="search-field__clear" onClick={() => setQuery('')} aria-label="Aramayı temizle">
            ×
          </button>
        )}
      </label>

      <div className="scroll-x" style={{ paddingTop: 2 }}>
        <button type="button" className={`chip ${filter === 'tumu' ? 'chip--accent' : ''}`} style={{ minHeight: 34 }} onClick={() => setFilter('tumu')}>
          Tümü
        </button>
        {CATEGORY_ORDER.map((id) => (
          <button
            key={id}
            type="button"
            className={`chip ${filter === id ? 'chip--accent' : ''}`}
            style={{ minHeight: 34 }}
            onClick={() => setFilter(id)}
          >
            <span className="dot" style={{ background: CATEGORIES[id].color }} />
            {CATEGORIES[id].short} {cats[id] ? `· ${cats[id]}` : ''}
          </button>
        ))}
        <button
          type="button"
          className={`chip ${onlyPhoto ? 'chip--accent' : ''}`}
          style={{ minHeight: 34 }}
          onClick={() => setOnlyPhoto((v) => !v)}
        >
          <Camera size={12} /> fotoğraflı
        </button>
        <button
          type="button"
          className={`chip ${onlyFav ? 'chip--accent' : ''}`}
          style={{ minHeight: 34 }}
          onClick={() => setOnlyFav((v) => !v)}
        >
          <Heart size={12} /> favoriler {favorites.length ? `· ${favorites.length}` : ''}
        </button>
      </div>

      <div className="stack gap-24" style={{ marginTop: 6 }}>
        {grouped.length === 0 && (
          <EmptyState
            icon={<span style={{ fontSize: 30 }}>🖼️</span>}
            title="Henüz kartpostal yok"
            text="İlk görevini tamamladığında burada bir kartpostalın olacak. Fotoğraf eklemezsen de olur."
          />
        )}
        {grouped.map(([month, items]) => (
          <section key={month}>
            <div className="row row--between" style={{ marginBottom: 10 }}>
              <div>
                <div className="eyebrow">{month.slice(0, 4)}</div>
                <h2 className="h3">{monthLabel(parseDay(`${month}-01`).getMonth())}</h2>
              </div>
              <span className="tiny">{items.length} kartpostal</span>
            </div>
            <div className="grid-2">
              {items.map((c) => {
                const fav = favorites.includes(c.taskId);
                return (
                  <div className="postcard-wrap" key={c.id}>
                    <Postcard completion={c} frame={frame} onClick={() => setActive(c)} />
                    <button
                      type="button"
                      className={`postcard-fav ${fav ? 'postcard-fav--on' : ''}`}
                      aria-label={fav ? 'Favorilerden çıkar' : 'Favorilere ekle'}
                      aria-pressed={fav}
                      onClick={(event) => {
                        event.stopPropagation();
                        const added = state.toggleFavorite(c.taskId);
                        state.notify(added ? 'Favorilere eklendi.' : 'Favorilerden çıkarıldı.', 'soft');
                      }}
                    >
                      <Heart size={14} fill={fav ? 'currentColor' : 'none'} />
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        ))}
      </div>

      {completions.length > 0 && (
        <Card tight className="card--glow" style={{ marginTop: 20 }}>
          <div className="row" style={{ gap: 10 }}>
            <div className="mission__icon" style={{ background: 'color-mix(in srgb, var(--accent) 14%, transparent)' }}>
              <Sparkles size={16} color="var(--accent)" />
            </div>
            <div className="grow">
              <div style={{ fontSize: '0.88rem', fontWeight: 650 }}>{year} Kutu Raporu</div>
              <div className="tiny">
                {yearCount > 0
                  ? `Bu yıl ${yearCount} kartpostal biriktirdin. Yıllık hikâyen hazır.`
                  : `Yıl sonunda ${nextYearGoal} kartpostal hedefine doğru ilerleyeceksin.`}
              </div>
              <Progress value={yearCount / nextYearGoal} />
            </div>
            <span className="tiny">{Math.round(Math.min(100, (yearCount / nextYearGoal) * 100))}%</span>
          </div>
          <Button
            variant={yearCount > 0 ? 'primary' : 'soft'}
            block
            style={{ marginTop: 10 }}
            onClick={() => navigate(`/yil?yil=${year}`)}
          >
            {yearCount > 0 ? 'Yıllık hikâyemi aç' : 'Yıl özetini gör'}
            <ChevronRight size={16} />
          </Button>
          {yearCount > 0 && (
            <Button variant="soft" block style={{ marginTop: 8 }} onClick={() => navigate(`/kitap?yil=${year}`)}>
              <BookOpen size={16} /> Kutu Kitabım
            </Button>
          )}
        </Card>
      )}

      <Sheet open={Boolean(active)} onClose={() => setActive(null)} eyebrow="Kartpostal" title={active ? CATEGORIES[active.category].name : ''}>
        {active && (
          <div className="stack gap-14">
            <Postcard completion={active} frame={frame} />
            <PostcardShareActions completion={active} frame={frame} />
            <div className="row row--between">
              <div className="tiny">{formatDateTR(active.day, { weekday: true, year: true })} · {formatTime(active.at)}</div>
              <Chip>{frameLabel(frame)}</Chip>
            </div>
            {active.note && (
              <Card tight inset>
                <div className="label" style={{ marginBottom: 4 }}>Notun</div>
                <p className="small" style={{ margin: 0, lineHeight: 1.5 }}>{active.note}</p>
              </Card>
            )}
            {audioUrl && (
              <div>
                <div className="label" style={{ marginBottom: 6 }}>Ses kaydın</div>
                <audio controls src={audioUrl} style={{ width: '100%' }} />
              </div>
            )}
            <div>
              <div className="row row--between" style={{ marginBottom: 6 }}>
                <span className="label">O gün nasıl hissetmiştin?</span>
                {active.mood && <span className="tiny">dokunarak değiştir</span>}
              </div>
              <div className="mood-row">
                {MOODS.map((item) => {
                  const selected = active.mood === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={`mood-pill ${selected ? 'mood-pill--on' : ''}`}
                      aria-pressed={selected}
                      style={selected ? { color: item.color, background: item.soft, borderColor: item.color } : undefined}
                      onClick={() => {
                        const next = selected ? null : item.id;
                        state.setCompletionMood(active.id, next);
                        setActive({ ...active, mood: next ?? undefined });
                        state.notify(next ? `İşaretlendi: ${item.label}.` : 'Duygu etiketi kaldırıldı.', 'soft');
                      }}
                    >
                      <span aria-hidden>{item.emoji}</span> {item.label}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="row" style={{ gap: 8 }}>
              <Chip><Sparkles size={12} /> +{active.sparks} kıvılcım</Chip>
              <Chip>+{active.xp} XP</Chip>
              {active.partial && <Chip>Kısmen</Chip>}
            </div>
            <Button variant="soft" block onClick={() => shareCard(active)}>
              <Share2 size={16} /> Kartpostalı paylaş
            </Button>
            <Button variant="quiet" block onClick={() => setActive(null)}>Kapat</Button>
          </div>
        )}
      </Sheet>

      <SectionTitle
        title="Küçük bir hatırlatma"
        action={<span className="tiny">gizlilik</span>}
      />
      <p className="legal" style={{ marginTop: -4 }}>
        Kartpostalların ve fotoğrafların varsayılan olarak yalnızca bu cihazda tutulur. Bulut yedeğini açarsan yalnızca
        metin ve istatistikler yedeklenir. <span className="link" onClick={() => navigate('/profil')}>Profil → Veriler</span>
      </p>
      <span className="tiny center-text" style={{ opacity: 0.5 }}>
        {completions.length ? 'Yeni kartpostallar en üstte görünür.' : 'İlk kartpostalın seni bekliyor.'}
      </span>
    </div>
  );
}
