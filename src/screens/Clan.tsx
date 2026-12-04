import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Copy, Crown, DoorOpen, LogIn, Megaphone, Pencil, Plus, RefreshCw, Send, Share2, ShieldCheck, Target, Trash2, Trophy, Users, X } from 'lucide-react';
import { Button, Card, Chip, EmptyState, Progress, ScreenHeader, SectionTitle, Sheet, Stat } from '../components/ui';
import { Segmented } from '../components/ui';
import { copyText } from '../lib/diagnostics';
import { shareOrCopy } from '../lib/share';
import {
  claimClanQuest,
  clanGoalTarget,
  createClan,
  deleteClanMessage,
  fetchClanLeaderboard,
  fetchClanMessages,
  fetchClanQuestStatus,
  fetchMyClan,
  joinClan,
  kickClanMember,
  leaveClan,
  sendClanMessage,
  setClanAnnouncement,
  type ClanBoardRow,
  type ClanInfo,
  type ClanMember,
  type ClanMessage,
  type ClanQuestStatus,
} from '../lib/clans';
import { SOCIAL_ENABLED } from '../lib/friends';
import { chatTime } from '../lib/chat';
import { useGame } from '../store/useGame';

type TabId = 'sohbet' | 'uyeler' | 'siralama';

export function ClanScreen() {
  const navigate = useNavigate();
  const state = useGame();
  const device = state.social.deviceId;
  const [clan, setClan] = useState<ClanInfo | null>(null);
  const [members, setMembers] = useState<ClanMember[]>([]);
  const [board, setBoard] = useState<ClanBoardRow[]>([]);
  const [messages, setMessages] = useState<ClanMessage[]>([]);
  const [loading, setLoading] = useState(SOCIAL_ENABLED);
  const [tab, setTab] = useState<TabId>('sohbet');
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [joinCode, setJoinCode] = useState('');
  const [name, setName] = useState('');
  const [tag, setTag] = useState('');
  const [desc, setDesc] = useState('');
  const [busy, setBusy] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ClanMessage | null>(null);
  const [kickTarget, setKickTarget] = useState<ClanMember | null>(null);
  const [quest, setQuest] = useState<ClanQuestStatus | null>(null);
  const [questBusy, setQuestBusy] = useState(false);
  const [announceOpen, setAnnounceOpen] = useState(false);
  const [announceText, setAnnounceText] = useState('');
  const [announceBusy, setAnnounceBusy] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    if (!SOCIAL_ENABLED) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const [mine, rows] = await Promise.all([fetchMyClan(device), fetchClanLeaderboard(8)]);
    setClan(mine.clan);
    setMembers(mine.members);
    setBoard(rows);
    state.setSocialMeta({ clan: Boolean(mine.clan), clanOwner: Boolean(mine.clan?.is_owner) });
    if (mine.clan) {
      const [items, questStatus] = await Promise.all([fetchClanMessages(device), fetchClanQuestStatus(device)]);
      setMessages(items);
      setQuest(questStatus.quest);
    } else {
      setMessages([]);
      setQuest(null);
    }
    setLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [device]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!clan || tab !== 'sohbet') return;
    let alive = true;
    const timer = window.setInterval(() => {
      fetchClanMessages(device).then((items) => {
        if (alive) setMessages(items);
      });
    }, 8000);
    return () => {
      alive = false;
      window.clearInterval(timer);
    };
  }, [clan, tab, device]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => setCooldown((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  useEffect(() => {
    if (!listRef.current) return;
    listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages.length]);

  const create = async () => {
    if (busy) return;
    setBusy(true);
    const result = await createClan(device, name, tag, desc);
    setBusy(false);
    if (result.ok) {
      state.notify(`${result.message} Davet kodu: ${result.inviteCode ?? ''}`, 'success');
      setName('');
      setTag('');
      setDesc('');
      await load();
    } else {
      state.notify(result.message, 'soft');
    }
  };

  const join = async () => {
    if (busy) return;
    setBusy(true);
    const result = await joinClan(device, joinCode);
    setBusy(false);
    state.notify(result.message, result.ok ? 'success' : 'soft');
    if (result.ok) {
      setJoinCode('');
      await load();
    }
  };

  const send = async () => {
    const body = text.trim();
    if (!body) return;
    setSending(true);
    const result = await sendClanMessage(device, body);
    setSending(false);
    if (!result.ok) {
      state.notify(result.message, 'soft');
      return;
    }
    setText('');
    setCooldown(8);
    if (result.data) {
      setMessages((current) => (current.some((item) => item.id === result.data?.id) ? current : [...current, result.data as ClanMessage]));
    } else {
      const items = await fetchClanMessages(device);
      setMessages(items);
    }
  };

  if (!SOCIAL_ENABLED) {
    return (
      <div className="screen screen--no-tabs">
        <ScreenHeader title="Kulüp" subtitle="Kutucuk kulüpleri" back={() => navigate('/sosyal')} />
        <EmptyState icon="🏕️" title="Kulüpler çevrimdışı" text="Kulüp kurmak ve sohbet etmek için internet bağlantısı gerekir." />
      </div>
    );
  }

  if (loading) {
    return (
      <div className="screen screen--no-tabs">
        <ScreenHeader title="Kulüp" subtitle="Kutucuk kulüpleri" back={() => navigate('/sosyal')} />
        <div className="tiny center-text" style={{ padding: 30 }}>Kulüp yükleniyor…</div>
      </div>
    );
  }

  if (!clan) {
    return (
      <div className="screen screen--no-tabs">
        <ScreenHeader
          title="Kulüp"
          subtitle="Birlikte daha kolay"
          back={() => navigate('/sosyal')}
          right={<Chip tone="accent"><Users size={11} /> yok</Chip>}
        />

        <Card glow style={{ padding: 18 }}>
          <div className="row" style={{ gap: 10 }}>
            <span style={{ fontSize: 30 }}>🏕️</span>
            <div className="grow">
              <div className="h3" style={{ fontSize: '1.1rem' }}>Kendi Kutu Kulübünü kur</div>
              <div className="tiny">5–10 kişilik küçük bir takım. Ortak haftalık hedef, baskı yok.</div>
            </div>
          </div>
          <div className="stack gap-8" style={{ marginTop: 14 }}>
            <input className="input" value={name} onChange={(e) => setName(e.target.value.slice(0, 24))} placeholder="Kulüp adı (3-24)" aria-label="Kulüp adı" />
            <div className="row" style={{ gap: 8 }}>
              <input
                className="input"
                value={tag}
                onChange={(e) => setTag(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4))}
                placeholder="ETİKET"
                aria-label="Kulüp etiketi"
                style={{ letterSpacing: '0.14em', fontWeight: 700 }}
              />
              <input className="input" value={desc} onChange={(e) => setDesc(e.target.value.slice(0, 120))} placeholder="Kısa açıklama (isteğe bağlı)" aria-label="Kulüp açıklaması" />
            </div>
            <Button variant="primary" block onClick={() => void create()} disabled={busy || name.trim().length < 3 || tag.length < 2}>
              <Plus size={16} /> Kulüp kur
            </Button>
          </div>
        </Card>

        <Card tight style={{ marginTop: 14 }}>
          <div className="label" style={{ marginBottom: 8 }}>Davet koduyla katıl</div>
          <div className="row" style={{ gap: 8 }}>
            <input
              className="input"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))}
              placeholder="ÖR. E7YN4A"
              aria-label="Kulüp davet kodu"
              style={{ letterSpacing: '0.16em', fontWeight: 700 }}
            />
            <Button variant="soft" onClick={() => void join()} disabled={busy || joinCode.length < 4}>
              <LogIn size={16} /> Katıl
            </Button>
          </div>
          <p className="tiny" style={{ margin: '8px 0 0', lineHeight: 1.45 }}>
            Herkes aynı anda yalnızca bir kulüpte olabilir. Kulüpler 10 kişiyle sınırlı; küçük takımda herkes görünür.
          </p>
        </Card>

        <section style={{ marginTop: 22 }}>
          <SectionTitle title="Haftanın kulüpleri" action={<span className="tiny">görev</span>} />
          {board.length === 0 ? (
            <EmptyState icon="🏆" title="Sıralama boş" text="İlk kulüp kurulduğunda burası dolar." />
          ) : (
            <Card tight>
              {board.map((row, index) => (
                <div key={`${row.tag}-${index}`} className="clan-board-row">
                  <span className="clan-board-row__rank">{index + 1}</span>
                  <div className="grow">
                    <div className="small strong">{row.name} <span className="tiny">[{row.tag}]</span></div>
                    <div className="tiny">{row.members} üye</div>
                  </div>
                  <span className="pill pill--accent">{row.weekly}</span>
                </div>
              ))}
            </Card>
          )}
        </section>

        <Card tight style={{ marginTop: 18 }}>
          <div className="row" style={{ gap: 9 }}>
            <ShieldCheck size={15} color="var(--accent)" />
            <div className="tiny grow">Kulüp sohbeti yalnızca üyelere açıktır. Bağlantı, telefon ve kişisel bilgi paylaşımı yasaktır.</div>
          </div>
        </Card>
      </div>
    );
  }

  const sortedMembers = members.slice().sort((a, b) => (a.role === b.role ? b.weekly - a.weekly : a.role === 'kurucu' ? -1 : 1));
  const goalTarget = quest?.target ?? clanGoalTarget(clan.member_count, clan.weekly_target);
  const goalWeekly = quest?.weekly ?? clan.weekly_total;
  const maxMemberWeekly = Math.max(1, ...members.map((member) => member.weekly));
  const myWeekly = members.find((member) => member.me)?.weekly ?? 0;
  const myShare = goalWeekly > 0 ? Math.round((myWeekly / goalWeekly) * 100) : 0;

  return (
    <div className="screen screen--no-tabs">
      <ScreenHeader
        title={clan.name}
        subtitle={`Kutu Kulübü · [${clan.tag}] · ${clan.member_count}/10 üye`}
        back={() => navigate('/sosyal')}
        right={<Chip tone="accent"><Trophy size={11} /> #{clan.rank}</Chip>}
      />

      <Card glow style={{ padding: 18 }}>
        <div className="row row--between" style={{ alignItems: 'flex-start' }}>
          <div className="grow" style={{ minWidth: 0 }}>
            <div className="eyebrow">Haftalık ortak hedef</div>
            <div className="h1" style={{ fontSize: '2.1rem', margin: '2px 0' }}>{goalWeekly}<span style={{ fontSize: '1rem', color: 'var(--muted-2)' }}>/{goalTarget}</span></div>
            <div className="tiny">{clan.description || 'Küçük adımlar, birlikte.'}</div>
          </div>
          <div className="stack gap-6">
            <span className="pill pill--accent">{clan.is_owner ? 'kurucu' : 'üye'}</span>
            <span className="pill">{clan.invite_code}</span>
          </div>
        </div>
        <div style={{ marginTop: 10 }}>
          <div className="row row--between" style={{ marginBottom: 5 }}>
            <span className="tiny">Bu hafta birlikte</span>
            <span className="tiny">{goalWeekly}/{goalTarget} görev</span>
          </div>
          <Progress value={Math.min(1, goalWeekly / Math.max(1, goalTarget))} />
          <div className="row row--between" style={{ marginTop: 4 }}>
            <span className="tiny">
              {goalWeekly >= goalTarget
                ? 'Hedef tamam. Kutlama büyük değil, sadece birlikte.'
                : `Hedefe ${goalTarget - goalWeekly} görev kaldı. Kimse tek başına yetişmek zorunda değil.`}
            </span>
            <span className="tiny">senin katkın %{myShare}</span>
          </div>
        </div>
        <div className="row" style={{ gap: 8, marginTop: 12 }}>
          <Button
            variant="soft"
            block
            onClick={async () => {
              const ok = await copyText(clan.invite_code);
              state.notify(ok ? 'Davet kodu kopyalandı.' : 'Kopyalanamadı.', ok ? 'success' : 'soft');
            }}
          >
            <Copy size={14} /> Kodu kopyala
          </Button>
          <Button
            variant="ghost"
            block
            onClick={async () => {
              const outcome = await shareOrCopy({
                title: `${clan.name} kulübü`,
                text: `Kutucuk'ta "${clan.name}" kulübüne katıl. Davet kodu: ${clan.invite_code}`,
                url: window.location.origin,
              });
              state.notify(outcome === 'share' ? 'Paylaşım açıldı.' : outcome === 'copied' ? 'Kopyalandı.' : 'Paylaşılamadı.', 'soft');
            }}
          >
            <Share2 size={14} /> Davet et
          </Button>
        </div>
      </Card>

      {(clan.announcement || clan.is_owner) && (
        <Card tight style={{ marginTop: 12 }} className={clan.announcement ? 'clan-announce' : ''}>
          <div className="row" style={{ gap: 9, alignItems: 'flex-start' }}>
            <Megaphone size={15} color="var(--accent)" style={{ flex: 'none', marginTop: 2 }} />
            <div className="grow" style={{ minWidth: 0 }}>
              <div className="tiny" style={{ letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--muted-2)' }}>
                Kulüp duyurusu
              </div>
              <p className="small" style={{ margin: '3px 0 0', lineHeight: 1.45 }}>
                {clan.announcement || 'Henüz duyuru yok. Kısa bir cümleyle haftanın havasını belirle.'}
              </p>
            </div>
            {clan.is_owner && (
              <button
                type="button"
                className="btn btn--icon btn--ghost"
                aria-label="Duyuruyu düzenle"
                onClick={() => {
                  setAnnounceText(clan.announcement ?? '');
                  setAnnounceOpen(true);
                }}
              >
                <Pencil size={15} />
              </button>
            )}
          </div>
        </Card>
      )}

      {quest && (
        <Card tight style={{ marginTop: 12 }} className={quest.claimed ? '' : 'card--glow'}>
          <div className="row row--between" style={{ marginBottom: 8 }}>
            <div className="row" style={{ gap: 8 }}>
              <Target size={15} color="var(--good)" />
              <span className="small strong">Ortak haftalık görev</span>
            </div>
            <span className="tiny">{quest.weekly}/{goalTarget}</span>
          </div>
          <Progress value={Math.min(1, quest.weekly / Math.max(1, goalTarget))} />
          <div className="row row--between" style={{ marginTop: 8 }}>
            <span className="tiny">
              {quest.claimed
                ? 'Bu haftanın ortak ödülünü aldın.'
                : quest.weekly >= goalTarget
                  ? 'Hedef tamam! Ödülünü alabilirsin.'
                  : `Hedefe ${goalTarget - quest.weekly} görev kaldı.`}
            </span>
            {!quest.claimed && quest.weekly >= goalTarget && (
              <Button
                variant="soft"
                disabled={questBusy}
                onClick={async () => {
                  if (questBusy) return;
                  setQuestBusy(true);
                  const result = await claimClanQuest(device);
                  setQuestBusy(false);
                  if (result.ok) {
                    state.grantSparks(result.reward, 'Haftalık kulüp görevi');
                    setQuest({ ...quest, claimed: true });
                  } else {
                    state.notify(result.message, 'soft');
                  }
                }}
              >
                Ödülü al (+{quest.reward})
              </Button>
            )}
          </div>
          <p className="tiny" style={{ margin: '6px 0 0', lineHeight: 1.45 }}>
            Hedef üye sayısına göre büyür (kişi başı 5 görev, en az 20 en çok 50). Kulüpteki her üye haftada bir kez
            +25 kıvılcım alır. Kimseye “hedefe ulaşmadın” denmez; küçük takım, küçük adımlar.
          </p>
        </Card>
      )}

      <div className="stats-row" style={{ marginTop: 12 }}>
        <Stat value={`${clan.member_count}/10`} label="üye" />
        <Stat value={goalWeekly} label="haftalık" />
        <Stat value={`%${myShare}`} label="senin katkın" />
      </div>

      <Segmented
        label="Kulüp sekmeleri"
        value={tab}
        onChange={(value) => setTab(value as TabId)}
        items={[
          { id: 'sohbet', label: 'Sohbet' },
          { id: 'uyeler', label: 'Üyeler' },
          { id: 'siralama', label: 'Sıralama' },
        ]}
      />

      {tab === 'sohbet' && (
        <div style={{ marginTop: 12 }}>
          <div className="clan-chat" ref={listRef} aria-live="polite" aria-label="Kulüp sohbeti">
            {messages.length === 0 && (
              <div className="meydan__empty">
                <div style={{ fontSize: 30 }}>💬</div>
                <div className="tiny">Kulüp sohbeti sessiz. İlk cümleyi sen yaz.</div>
              </div>
            )}
            {messages.map((message) => {
              const own = message.device_id === device;
              return (
                <div key={message.id} className={`bubble ${own ? 'bubble--own' : ''}`}>
                  {!own && <div className="bubble__author">{message.display_name}</div>}
                  <div className="bubble__body">{message.body}</div>
                  <div className="bubble__meta">
                    <span>{chatTime(message.created_at)}</span>
                    {own && (
                      <button type="button" className="bubble__flag" onClick={() => setDeleteTarget(message)} aria-label="Mesajı sil">
                        <Trash2 size={11} /> sil
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="row" style={{ gap: 8, alignItems: 'flex-end', marginTop: 8 }}>
            <textarea
              className="textarea"
              value={text}
              onChange={(event) => setText(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault();
                  if (!sending && cooldown === 0) void send();
                }
              }}
              maxLength={240}
              rows={1}
              placeholder="Kulübe bir şey yaz…"
              aria-label="Kulüp mesajı"
              style={{ minHeight: 46 }}
            />
            <Button variant="primary" onClick={() => void send()} disabled={sending || cooldown > 0 || !text.trim()} aria-label="Gönder">
              <Send size={16} />
            </Button>
          </div>
          <div className="row row--between" style={{ marginTop: 4 }}>
            <span className="tiny">{cooldown > 0 ? `${cooldown} sn bekle` : '8 saniyede bir mesaj · 240 karakter'}</span>
            <span className="tiny">{text.length}/240</span>
          </div>
        </div>
      )}

      {tab === 'uyeler' && (
        <div className="stack gap-8" style={{ marginTop: 12 }}>
          {sortedMembers.map((member) => (
            <Card key={member.device_id} tight>
              <div className="friend-row">
                <span className="friend-row__avatar">{member.avatar || '🎁'}</span>
                <div className="grow">
                  <div className="small strong">
                    {member.display_name}
                    {member.me ? ' (sen)' : ''}
                  </div>
                  <div className="tiny">Seviye {member.level} · {member.streak} gün seri · toplam {member.total}</div>
                  <div className="clan-contrib" aria-hidden="true">
                    <span style={{ width: `${Math.max(member.weekly ? 6 : 0, (member.weekly / maxMemberWeekly) * 100)}%` }} />
                  </div>
                </div>
                {member.role === 'kurucu' && <Chip tone="accent"><Crown size={11} /> kurucu</Chip>}
                <span className="pill">{member.weekly}</span>
                {clan.is_owner && !member.me && (
                  <button type="button" className="btn btn--icon btn--ghost" aria-label={`${member.display_name} üyeliğini bitir`} onClick={() => setKickTarget(member)}>
                    <X size={15} />
                  </button>
                )}
              </div>
            </Card>
          ))}
          <Button variant="soft" block onClick={() => void load()}>
            <RefreshCw size={14} /> Yenile
          </Button>
        </div>
      )}

      {tab === 'siralama' && (
        <div style={{ marginTop: 12 }}>
          <Card tight>
            {board.length === 0 ? (
              <div className="tiny" style={{ padding: 12 }}>Sıralama yükleniyor…</div>
            ) : (
              board.map((row, index) => (
                <div key={`${row.tag}-${index}`} className="clan-board-row">
                  <span className="clan-board-row__rank">{index + 1}</span>
                  <div className="grow">
                    <div className="small strong">{row.name} <span className="tiny">[{row.tag}]</span></div>
                    <div className="tiny">{row.members} üye</div>
                  </div>
                  <span className="pill pill--accent">{row.weekly}</span>
                </div>
              ))
            )}
          </Card>
          <p className="tiny" style={{ marginTop: 8 }}>Puan, üyelerin bu haftaki görev sayılarının toplamıdır.</p>
        </div>
      )}

      <Button variant="quiet" block style={{ marginTop: 18 }} onClick={() => setLeaveOpen(true)}>
        <DoorOpen size={15} /> Kulüpten ayrıl
      </Button>

      <Sheet open={announceOpen} onClose={() => setAnnounceOpen(false)} title="Kulüp duyurusu" eyebrow="Kurucu işlemi">
        <div className="stack gap-12">
          <p className="small" style={{ margin: 0 }}>
            Sohbetin üstünde görünen kısa bir not. Bağlantı, telefon veya kişisel bilgi yazma.
          </p>
          <textarea
            className="textarea"
            value={announceText}
            onChange={(event) => setAnnounceText(event.target.value.slice(0, 180))}
            maxLength={180}
            rows={3}
            placeholder="Bu hafta birlikte neye odaklanıyoruz?"
            aria-label="Kulüp duyurusu metni"
          />
          <div className="row row--between">
            <span className="tiny">{announceText.length}/180</span>
            <span className="tiny">Boş bırakırsan duyuru kalkar.</span>
          </div>
          <Button
            variant="primary"
            block
            disabled={announceBusy}
            onClick={async () => {
              if (announceBusy) return;
              setAnnounceBusy(true);
              const result = await setClanAnnouncement(device, announceText.trim());
              setAnnounceBusy(false);
              state.notify(result.message, result.ok ? 'success' : 'soft');
              if (result.ok) {
                setAnnounceOpen(false);
                await load();
              }
            }}
          >
            <Megaphone size={15} /> {announceBusy ? 'kaydediliyor…' : 'Duyuruyu kaydet'}
          </Button>
          <Button variant="quiet" block onClick={() => setAnnounceOpen(false)}>Vazgeç</Button>
        </div>
      </Sheet>

      <Sheet open={leaveOpen} onClose={() => setLeaveOpen(false)} title="Kulüpten ayrıl" eyebrow="Emin misin?">
        <div className="stack gap-12">
          <p className="small" style={{ margin: 0 }}>
            {clan.is_owner
              ? 'Kurucu ayrılırsa kulüp en eski üyeye devredilir. Son üyeysen kulüp kapanır.'
              : 'Kulüpten ayrılınca sohbet ve sıralama erişimin kapanır.'}
          </p>
          <Button
            variant="danger"
            block
            onClick={async () => {
              const result = await leaveClan(device);
              state.notify(result.message, result.ok ? 'success' : 'soft');
              setLeaveOpen(false);
              await load();
            }}
          >
            <DoorOpen size={15} /> Ayrıl
          </Button>
          <Button variant="quiet" block onClick={() => setLeaveOpen(false)}>Vazgeç</Button>
        </div>
      </Sheet>

      <Sheet open={Boolean(kickTarget)} onClose={() => setKickTarget(null)} title="Üyeyi çıkar" eyebrow="Kurucu işlemi">
        {kickTarget && (
          <div className="stack gap-12">
            <p className="small" style={{ margin: 0 }}>{kickTarget.display_name} kulüpten çıkarılacak. İstersen davet koduyla yeniden katılabilir.</p>
            <Button
              variant="danger"
              block
              onClick={async () => {
                const result = await kickClanMember(device, kickTarget.device_id);
                state.notify(result.message, result.ok ? 'success' : 'soft');
                setKickTarget(null);
                await load();
              }}
            >
              <X size={15} /> Çıkar
            </Button>
            <Button variant="quiet" block onClick={() => setKickTarget(null)}>Vazgeç</Button>
          </div>
        )}
      </Sheet>

      <Sheet open={Boolean(deleteTarget)} onClose={() => setDeleteTarget(null)} title="Mesajı sil" eyebrow="Geri alınamaz">
        {deleteTarget && (
          <div className="stack gap-12">
            <Card tight inset><p className="small" style={{ margin: 0 }}>“{deleteTarget.body}”</p></Card>
            <Button
              variant="danger"
              block
              onClick={async () => {
                const result = await deleteClanMessage(device, deleteTarget.id);
                if (result.ok) setMessages((current) => current.filter((item) => item.id !== deleteTarget.id));
                state.notify(result.message, result.ok ? 'success' : 'soft');
                setDeleteTarget(null);
              }}
            >
              <Trash2 size={15} /> Sil
            </Button>
            <Button variant="quiet" block onClick={() => setDeleteTarget(null)}>Vazgeç</Button>
          </div>
        )}
      </Sheet>
    </div>
  );
}
