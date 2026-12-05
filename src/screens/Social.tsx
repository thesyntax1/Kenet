import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowUp, Check, ChevronRight, Flame, MessageCircle, Plus, Send, ShieldCheck, Sparkles, Trophy, UserPlus, Users } from 'lucide-react';
import { Button, Card, Chip, EmptyState, Progress, SectionTitle, Segmented, Stat } from '../components/ui';
import { AVATARS } from '../data/boxes';
import { CATEGORIES, CATEGORY_ORDER, getTask } from '../data/tasks';
import { REACTIONS, type ReactionId } from '../data/meta';
import { dayKey, formatDateTR, relativeTimeTR, weekStartKey } from '../lib/date';
import { formatNumber } from '../engine/progression';
import {
  addSuggestion,
  fetchCommunityStats,
  fetchFeed,
  fetchLeaderboard,
  fetchSuggestions,
  postCommunityEvent,
  reactToEvent,
  submitWeeklyScore,
  voteSuggestion,
  type CommunityStats,
  type FeedItem,
  type LeaderRow,
  type Suggestion,
} from '../lib/social';
import { shareOrCopy } from '../lib/share';
import { useGame, weeklyChallengeState, weeklySparks } from '../store/useGame';
import type { CategoryId } from '../types';

type TabId = 'akis' | 'meydan' | 'liderlik' | 'oneriler';

export function SocialScreen() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const state = useGame();
  const initial = (params.get('sekme') as TabId) || 'akis';
  const [tab, setTab] = useState<TabId>(initial === 'meydan' ? 'meydan' : initial);
  const [feed, setFeed] = useState<FeedItem[]>([]);
  const [live, setLive] = useState(false);
  const [stats, setStats] = useState<CommunityStats | null>(null);
  const [leaders, setLeaders] = useState<LeaderRow[]>([]);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [sharing, setSharing] = useState(false);
  const [newText, setNewText] = useState('');
  const [newCat, setNewCat] = useState<CategoryId>('sosyal');
  const [sending, setSending] = useState(false);
  const avatar = AVATARS.find((a) => a.id === state.inventory.equipped.avatar) ?? AVATARS[0];
  const challenge = weeklyChallengeState(state);
  const todayCompletion = state.completions.find((c) => c.day === dayKey());
  const week = weekStartKey(dayKey());
  const mySparks = weeklySparks(state);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      fetchFeed(30),
      fetchCommunityStats(),
      fetchLeaderboard(week, state.social.deviceId),
      fetchSuggestions(),
    ]).then(([f, s, l, sug]) => {
      if (!active) return;
      setFeed(f.items);
      setLive(f.live);
      setStats(s);
      setLeaders(l.rows);
      setSuggestions(sug.items);
      setLoading(false);
    });
    submitWeeklyScore({
      deviceId: state.social.deviceId,
      name: state.social.hidden ? 'Anonim' : state.social.displayName,
      weekStart: week,
      sparks: mySparks,
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const next = new URLSearchParams(params);
    if (tab === 'akis') next.delete('sekme');
    else next.set('sekme', tab);
    setParams(next, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  const shareToday = async () => {
    if (!todayCompletion) {
      navigate('/gorev');
      return;
    }
    setSharing(true);
    const res = await postCommunityEvent({
      deviceId: state.social.deviceId,
      displayName: state.social.hidden ? 'Anonim' : state.social.displayName,
      text: todayCompletion.note ? `${todayCompletion.text} — ${todayCompletion.note}` : todayCompletion.text,
      category: todayCompletion.category,
      rarity: todayCompletion.rarity,
      sparks: todayCompletion.sparks,
    });
    if (res.ok && res.item) {
      setFeed((prev) => [res.item as FeedItem, ...prev]);
      state.markCompletionShared(todayCompletion.id);
      state.notify('Paylaşıldı. Kimse yorum yazamaz; sadece tepki verebilir.', 'success');
    } else {
      state.notify(res.message ?? 'Şu an paylaşılamadı.', 'soft');
    }
    setSharing(false);
  };

  const react = async (item: FeedItem, kind: ReactionId) => {
    if (state.social.reacted[String(item.id)]) {
      state.notify('Bu göreve zaten tepki verdin.', 'soft');
      return;
    }
    const current = item.reactions;
    setFeed((prev) =>
      prev.map((f) => (f.id === item.id ? { ...f, reactions: { ...f.reactions, [kind]: (f.reactions[kind] ?? 0) + 1 } } : f)),
    );
    useGame.setState((s) => ({ social: { ...s.social, reacted: { ...s.social.reacted, [String(item.id)]: kind } } }));
    if (item.id > 0) await reactToEvent(item.id, kind);
  };

  const addNewSuggestion = async () => {
    if (newText.trim().length < 8) {
      state.notify('Biraz daha açıklayıcı yaz (en az 8 karakter).', 'soft');
      return;
    }
    setSending(true);
    const res = await addSuggestion({
      deviceId: state.social.deviceId,
      name: state.social.hidden ? 'Anonim' : state.social.displayName,
      text: newText.trim(),
      category: newCat,
    });
    setSending(false);
    state.notify(res.message, res.ok ? 'success' : 'soft');
    if (res.ok && res.item) {
      setSuggestions((prev) => [res.item as Suggestion, ...prev]);
      setNewText('');
    }
  };

  const vote = async (item: Suggestion) => {
    if (state.suggestionVotes.includes(item.id)) {
      state.notify('Bu öneriye zaten oy verdin. Oy bir kez sayılır.', 'soft');
      return;
    }
    state.markSuggestionVote(item.id);
    setSuggestions((prev) => prev.map((s) => (s.id === item.id ? { ...s, votes: s.votes + 1 } : s)));
    if (item.id > 0) {
      const votes = await voteSuggestion(item.id);
      if (votes === null) {
        setSuggestions((prev) => prev.map((s) => (s.id === item.id ? { ...s, votes: item.votes } : s)));
        state.notify('Oy kaydedilemedi; birazdan tekrar dene.', 'soft');
        return;
      }
      setSuggestions((prev) => prev.map((s) => (s.id === item.id ? { ...s, votes } : s)));
    }
    state.notify('Oyun eklendi. Editör onayından sonra görev havuzuna girebilir.', 'success');
  };

  const topCategories = useMemo(
    () =>
      CATEGORY_ORDER.map((id) => ({ id, count: stats?.byCategory[id] ?? 0 })).sort((a, b) => b.count - a.count),
    [stats],
  );

  const myRank = leaders.findIndex((l) => l.mine) + 1;

  return (
    <div className="screen">
      <header className="topbar">
        <div>
          <div className="eyebrow">Topluluk</div>
          <h1 className="h1" style={{ fontSize: '1.7rem', marginTop: 4 }}>Sosyal</h1>
        </div>
        <span className="pill">
          <span className="dot dot--pulse" style={{ background: live ? 'var(--good)' : 'var(--warn)' }} />
          {live ? 'canlı' : 'bağlantı yok'}
        </span>
      </header>

      <div className="grid-2" style={{ marginTop: 12 }}>
        <Card tight onClick={() => navigate('/meydan')} style={{ cursor: 'pointer' }}>
          <div className="row" style={{ gap: 9 }}>
            <MessageCircle size={17} color="var(--accent)" />
            <div className="grow">
              <div className="small strong">Meydan</div>
              <div className="tiny">canlı sohbet</div>
            </div>
            <ChevronRight size={14} className="list-row__chev" />
          </div>
        </Card>
        <Card tight onClick={() => navigate('/arkadaslar')} style={{ cursor: 'pointer' }}>
          <div className="row" style={{ gap: 9 }}>
            <UserPlus size={17} color="var(--good)" />
            <div className="grow">
              <div className="small strong">Arkadaşlar</div>
              <div className="tiny">{state.socialMeta.friends} arkadaş</div>
            </div>
            <ChevronRight size={14} className="list-row__chev" />
          </div>
        </Card>
        <Card tight onClick={() => navigate('/klan')} style={{ cursor: 'pointer' }}>
          <div className="row" style={{ gap: 9 }}>
            <Users size={17} color="var(--accent)" />
            <div className="grow">
              <div className="small strong">Kulüp</div>
              <div className="tiny">{state.socialMeta.clan ? 'kulübünde' : 'kur veya katıl'}</div>
            </div>
            <ChevronRight size={14} className="list-row__chev" />
          </div>
        </Card>
      </div>

      <Segmented
        label="Sosyal sekmeler"
        value={tab}
        onChange={(v) => setTab(v)}
        items={[
          { id: 'akis', label: 'Akış' },
          { id: 'meydan', label: 'Haftanın' },
          { id: 'liderlik', label: 'Sıralama' },
          { id: 'oneriler', label: 'Öneriler' },
        ]}
      />

      {tab === 'akis' && (
        <div className="stack gap-14" style={{ marginTop: 16 }}>
          <Card tight glow>
            <div className="row" style={{ gap: 10 }}>
              <div className="avatar">{avatar.emoji}</div>
              <div className="grow">
                <div style={{ fontWeight: 650, fontSize: '0.9rem' }}>
                  {state.social.hidden ? 'Anonim' : state.social.displayName}
                </div>
                <div className="tiny">
                  {todayCompletion ? 'Bugünkü görevini toplulukla paylaşabilirsin.' : 'Önce bir görev tamamla, sonra paylaş.'}
                </div>
              </div>
              <button
                type="button"
                className="switch"
                aria-label="Anonim paylaş"
                aria-checked={state.social.hidden}
                style={{ transform: 'scale(.86)' }}
                onClick={() => state.setAnonymous(!state.social.hidden)}
              />
            </div>
            <Button
              variant={todayCompletion && !todayCompletion.shared ? 'primary' : 'ghost'}
              block
              style={{ marginTop: 10 }}
              disabled={sharing || Boolean(todayCompletion?.shared) || !todayCompletion}
              onClick={shareToday}
            >
              <Send size={16} />
              {todayCompletion?.shared ? 'Bugün paylaşıldı' : todayCompletion ? 'Bugünkü görevi paylaş' : 'Bugünün görevine git'}
            </Button>
          </Card>

          {stats && stats.total > 0 && (
            <Card tight>
              <div className="row row--between" style={{ marginBottom: 8 }}>
                <span className="label">Son 24 saatte toplulukta</span>
                <span className="tiny">{formatNumber(stats.total)} görev</span>
              </div>
              <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                {topCategories.slice(0, 4).map((c) => (
                  <Chip key={c.id} style={{ color: CATEGORIES[c.id].color }}>
                    <span className="dot" style={{ background: CATEGORIES[c.id].color }} />
                    {CATEGORIES[c.id].short} {formatNumber(c.count)}
                  </Chip>
                ))}
              </div>
            </Card>
          )}

          {loading && <EmptyState title="Akış yükleniyor…" text="Küçük cesaretler getiriliyor." />}
          {!loading && feed.length === 0 && (
            <EmptyState title="Henüz paylaşım yok" text="İlk küçük cesareti sen paylaş. Akış yalnızca gerçek tamamlanmış görevlerden oluşur." />
          )}

          {feed.map((item) => {
            const cat = CATEGORIES[item.category];
            const reacted = state.social.reacted[String(item.id)];
            return (
              <Card key={item.id} className="feed-card">
                <div className="row" style={{ gap: 10 }}>
                  <div className="avatar avatar--sm" style={{ background: cat.soft, color: cat.color }}>
                    {item.name.slice(0, 1)}
                  </div>
                  <div className="grow" style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '0.86rem', fontWeight: 700 }} className="ellipsis">{item.name}</div>
                    <div className="tiny">{relativeTimeTR(item.at)} · {cat.short}</div>
                  </div>
                  {item.rarity !== 'yaygin' && (
                    <Chip style={{ color: cat.color }}>
                      {item.rarity === 'efsane' ? '👑' : item.rarity === 'gizli' ? '🔮' : '💜'} {item.rarity}
                    </Chip>
                  )}
                </div>
                <p className="feed-card__text">{item.text}</p>
                <div className="row" style={{ gap: 6 }}>
                  {REACTIONS.map((reaction) => (
                    <button
                      key={reaction.id}
                      type="button"
                      className={`reaction ${reacted === reaction.id ? 'reaction--mine' : ''}`}
                      onClick={() => react(item, reaction.id)}
                      aria-label={`${reaction.label} tepkisi`}
                    >
                      {reaction.emoji} {item.reactions[reaction.id] ?? 0}
                    </button>
                  ))}
                  <span className="tiny grow" style={{ textAlign: 'right' }}>
                    <ShieldCheck size={11} style={{ verticalAlign: -1 }} /> yorum yok
                  </span>
                </div>
              </Card>
            );
          })}

          <p className="legal center-text">
            Akışta yalnızca görev metni paylaşılır. Fotoğraf, konum ve özel not asla paylaşılmaz. Yorum özelliği
            bilinçli olarak yoktur.
          </p>
        </div>
      )}

      {tab === 'meydan' && (
        <div className="stack gap-14" style={{ marginTop: 16 }}>
          <Card glow style={{ padding: 20 }}>
            <div className="row row--between">
              <Chip tone="accent"><Flame size={12} /> Haftanın meydan okuması</Chip>
              <span className="tiny">{formatDateTR(challenge.key)} haftası</span>
            </div>
            <h2 className="h2" style={{ margin: '14px 0 8px' }}>{challenge.title}</h2>
            <p className="small muted" style={{ margin: 0 }}>{challenge.description}</p>
            <div className="task-hero" style={{ marginTop: 14, padding: 16 }}>
              <div className="eyebrow">Görev</div>
              <div className="h3" style={{ fontFamily: 'var(--font-display)', fontSize: '1.2rem', marginTop: 4 }}>
                {getTask(challenge.taskId)?.text ?? 'Haftanın görevini kutunda bulacaksın.'}
              </div>
            </div>
            <div className="row row--between" style={{ marginTop: 14 }}>
              <span className="tiny">Haftanın ödülü</span>
              <span className="tiny strong">+{challenge.reward} kıvılcım</span>
            </div>
            <div className="row" style={{ gap: 8, marginTop: 14 }}>
              <Button
                variant={challenge.done ? 'soft' : 'primary'}
                block
                onClick={() => {
                  if (challenge.done) {
                    if (!challenge.claimed) {
                      const res = state.claimChallenge();
                      state.notify(res.ok ? `+${res.reward} kıvılcım` : 'Ödül alındı', res.ok ? 'success' : 'soft');
                    }
                    return;
                  }
                  const res = state.startChallenge();
                  if (res.ok) navigate('/gorev');
                  else state.notify(res.message, 'soft');
                }}
              >
                {challenge.done ? (challenge.claimed ? 'Ödül alındı' : `Ödülü al (+${challenge.reward})`) : 'Meydan okumayı aç'}
              </Button>
              <Button
                variant="ghost"
                onClick={async () => {
                  const outcome = await shareOrCopy({
                    title: 'Kutucuk meydan okuması',
                    text: `Bu hafta Kutucuk’ta herkes aynı görevi yapıyor: “${challenge.title}”.`,
                    url: window.location.origin,
                  });
                  if (outcome === 'copied') state.notify('Davet metni kopyalandı.', 'soft');
                  if (outcome === 'share') state.markChallengeShared();
                }}
              >
                <Users size={16} /> Davet
              </Button>
            </div>
          </Card>

          <Card tight>
            <SectionTitle title="Haftanın ipuçları" />
            <div className="checklist">
              <div className="checklist__item"><Check size={14} /><span>Görev bugün kutunda çıkarsa otomatik sayılır.</span></div>
              <div className="checklist__item"><Check size={14} /><span>Kaçırırsan yarın da katılabilirsin; hafta boyunca geçerli.</span></div>
              <div className="checklist__item"><Check size={14} /><span>Tamamlayınca {challenge.reward} kıvılcım ödül seni bekler.</span></div>
            </div>
          </Card>

          <Card tight>
            <div className="row row--between" style={{ marginBottom: 8 }}>
              <span className="label">Kategori dağılımı</span>
              <span className="tiny">son 24 saat</span>
            </div>
            {topCategories.map((c) => (
              <div key={c.id} className="row" style={{ gap: 8, marginBottom: 7 }}>
                <span className="tiny" style={{ width: 66 }}>{CATEGORIES[c.id].short}</span>
                <div className="grow"><Progress value={c.count / Math.max(1, topCategories[0].count)} soft /></div>
                <span className="tiny mono" style={{ width: 38, textAlign: 'right' }}>{formatNumber(c.count)}</span>
              </div>
            ))}
          </Card>
        </div>
      )}

      {tab === 'liderlik' && (
        <div className="stack gap-14" style={{ marginTop: 16 }}>
          <Card tight glow>
            <div className="row row--between">
              <div>
                <div className="label">Bu haftaki kıvılcımın</div>
                <div className="display" style={{ fontSize: '2.2rem', marginTop: 2 }}>{mySparks}</div>
              </div>
              <div className="ring" style={{ ['--p' as string]: Math.min(100, (mySparks / Math.max(1, leaders[0]?.sparks ?? 200)) * 100) }}>
                <span className="ring__label">#{myRank || '—'}</span>
              </div>
            </div>
            <div className="tiny" style={{ marginTop: 6 }}>
              Sıralama isteğe bağlıdır. Katılmazsan kimse seni görmez; hiçbir özellik kaybetmezsin.
            </div>
          </Card>

          <div className="stats-row">
            <Stat value={leaders.length} label="katılımcı" />
            <Stat value={myRank || '—'} label="sıran" />
            <Stat value={state.completions.filter((c) => c.day >= week).length} label="haftalık görev" />
          </div>

          <Card tight>
            {leaders.length === 0 && (
              <p className="tiny" style={{ margin: '4px 2px 10px' }}>Bu hafta henüz sıralamaya giren olmadı. İlk görevini tamamlayınca burada görünürsün.</p>
            )}
            {leaders.map((row, i) => (
              <div key={`${row.deviceId}-${i}`} className="row" style={{ gap: 10, padding: '10px 2px', borderBottom: i < leaders.length - 1 ? '1px solid var(--line)' : 'none' }}>
                <span className={`rank ${i < 3 ? 'rank--top' : ''}`}>{i + 1}</span>
                <div className="avatar avatar--sm">{row.name.slice(0, 1)}</div>
                <div className="grow">
                  <div style={{ fontSize: '0.86rem', fontWeight: row.mine ? 800 : 600 }}>
                    {row.name} {row.mine && <span className="tiny accent">(sen)</span>}
                  </div>
                  <div className="tiny">{formatNumber(row.sparks)} kıvılcım</div>
                </div>
                {i === 0 && <Trophy size={16} color="var(--accent)" />}
              </div>
            ))}
          </Card>
          <div className="row" style={{ gap: 8 }}>
            <Button variant="ghost" block onClick={() => navigate('/profil')}>Takma adımı değiştir</Button>
            <Button variant="ghost" block onClick={() => navigate('/magaza')}>Kozmetikler</Button>
          </div>
          <p className="legal center-text">Sıralama yalnızca haftalık kıvılcımla hesaplanır; toplam kıvılcım ve fotoğraflar paylaşılmaz.</p>
        </div>
      )}

      {tab === 'oneriler' && (
        <div className="stack gap-14" style={{ marginTop: 16 }}>
          <Card tight>
            <SectionTitle title="Bir görev öner" />
            <div className="field">
              <textarea
                className="textarea"
                maxLength={120}
                placeholder="Kısa, güvenli ve tek cümlelik bir görev…"
                value={newText}
                onChange={(e) => setNewText(e.target.value)}
              />
              <div className="row row--between">
                <span className="tiny">{newText.length}/120 · editör onayından geçmeli</span>
                <div className="row" style={{ gap: 6 }}>
                  <select
                    className="select"
                    style={{ width: 'auto', padding: '8px 10px', minHeight: 36 }}
                    value={newCat}
                    onChange={(e) => setNewCat(e.target.value as CategoryId)}
                    aria-label="Kategori"
                  >
                    {CATEGORY_ORDER.map((c) => (
                      <option key={c} value={c}>{CATEGORIES[c].short}</option>
                    ))}
                  </select>
                  <Button variant="primary" onClick={addNewSuggestion} disabled={sending}>
                    <Plus size={15} /> Gönder
                  </Button>
                </div>
              </div>
            </div>
          </Card>

          <div className="row row--between" style={{ marginTop: 2 }}>
            <span className="label">Editör onayındaki öneriler</span>
            <span className="tiny">oy sırasına göre</span>
          </div>

          {suggestions.length === 0 && (
            <Card tight>
              <p className="small" style={{ margin: 0, lineHeight: 1.5 }}>
                Henüz öneri yok. İlk küçük fikri sen yaz; editör ekibi güvenli olanları yayınlar.
              </p>
            </Card>
          )}

          {suggestions
            .slice()
            .sort((a, b) => b.votes - a.votes)
            .map((item, index) => {
              const voted = state.suggestionVotes.includes(item.id);
              return (
                <Card key={item.id} tight className={index === 0 && item.votes > 0 ? 'card--glow' : ''}>
                  <div className="row" style={{ gap: 10 }}>
                    <div className="avatar avatar--sm" style={{ background: CATEGORIES[item.category].soft }}>
                      {item.name.slice(0, 1)}
                    </div>
                    <div className="grow">
                      <div className="row" style={{ gap: 6, marginBottom: 2 }}>
                        {index === 0 && item.votes > 0 && <Chip tone="accent">en çok oy</Chip>}
                        <Chip>{item.status === 'yayinda' ? 'yayında' : 'editör inceliyor'}</Chip>
                      </div>
                      <div className="small" style={{ fontWeight: 650, lineHeight: 1.4 }}>{item.text}</div>
                      <div className="tiny" style={{ marginTop: 3 }}>
                        {item.name} · {CATEGORIES[item.category].short} · {voted ? 'oyun kaydedildi' : 'henüz oy vermedin'}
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
                </Card>
              );
            })}
          <p className="legal center-text">
            Öneriler editör ekibi tarafından incelenir. Küfür, siyaset, din, alkol, kumar veya para harcatma içeren
            metinler yayınlanmaz.
          </p>
        </div>
      )}

      <span className="tiny center-text" style={{ opacity: 0.45, marginTop: 18 }}>
        <Sparkles size={10} style={{ verticalAlign: -1 }} /> Sosyal katman tamamen kapatılabilir · Profil → Ayarlar
      </span>
    </div>
  );
}
