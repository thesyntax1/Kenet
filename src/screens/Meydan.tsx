import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Flag, Info, RefreshCw, Send, ShieldCheck, Trash2, Users } from 'lucide-react';
import { Button, Card, Chip, ScreenHeader, Sheet } from '../components/ui';
import { promptForDay } from '../data/journal';
import { dayKey, formatDateTR, parseDay } from '../lib/date';
import {
  CHAT_EMOJIS,
  CHAT_ENABLED,
  CHAT_ROOMS,
  MAX_CHAT_LENGTH,
  chatTime,
  fetchChatMessages,
  fetchChatReactions,
  deleteChatMessage,
  moderateLocally,
  nameColor,
  reportChatMessage,
  sendChatMessage,
  subscribeChat,
  toggleChatReaction,
  type ChatMessage,
  type ChatReaction,
} from '../lib/chat';
import { useGame } from '../store/useGame';

function groupReactions(rows: ChatReaction[]): Record<string, ChatReaction[]> {
  const map: Record<string, ChatReaction[]> = {};
  for (const row of rows) {
    if (!map[row.message_id]) map[row.message_id] = [];
    map[row.message_id].push(row);
  }
  return map;
}

const reactionKey = (row: ChatReaction) => `${row.device_id}:${row.emoji}`;

const QUICK_LINES = [
  'Bugün küçük bir cesaret gösterdim: ',
  'Bugünün kutusunda ne var?',
  'Bugün zordu ama yine de denedim.',
  'Buradaki herkese iyi akşamlar 🌙',
];

export function MeydanScreen() {
  const navigate = useNavigate();
  const state = useGame();
  const [room, setRoom] = useState(CHAT_ROOMS[0].id);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [reactions, setReactions] = useState<Record<string, ChatReaction[]>>({});
  const [pickerFor, setPickerFor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [online, setOnline] = useState(0);
  const [connection, setConnection] = useState<'baglaniyor' | 'acik' | 'kapali'>(CHAT_ENABLED ? 'baglaniyor' : 'kapali');
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [reportTarget, setReportTarget] = useState<ChatMessage | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ChatMessage | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const ownName = state.social.hidden ? 'Anonim' : state.social.displayName;
  const prompt = promptForDay(dayKey());

  const roomMeta = CHAT_ROOMS.find((item) => item.id === room) ?? CHAT_ROOMS[0];

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    setMessages([]);
    void fetchChatMessages(room).then((result) => {
      if (!alive) return;
      setLoading(false);
      if (!result.ok) {
        setError(result.message ?? 'Mesajlar yüklenemedi.');
        return;
      }
      setMessages(result.messages);
      void fetchChatReactions(result.messages.map((message) => message.id)).then((rows) => {
        if (alive) setReactions(groupReactions(rows));
      });
    });
    const unsubscribe = subscribeChat(room, state.social.deviceId, {
      onMessage: (message) => {
        setMessages((current) => (current.some((item) => item.id === message.id) ? current : [...current, message].slice(-120)));
      },
      onMessageRemoved: (messageId) => {
        setMessages((current) => current.filter((message) => message.id !== messageId));
        setReactions((current) => {
          const next = { ...current };
          delete next[messageId];
          return next;
        });
      },
      onReaction: (reaction, removed) => {
        setReactions((current) => {
          const list = current[reaction.message_id] ?? [];
          if (removed) {
            return { ...current, [reaction.message_id]: list.filter((row) => reactionKey(row) !== reactionKey(reaction)) };
          }
          if (list.some((row) => reactionKey(row) === reactionKey(reaction))) return current;
          return { ...current, [reaction.message_id]: [...list, reaction] };
        });
      },
      onPresence: (count) => setOnline(count),
      onStatus: (status) => setConnection(status),
    });
    return () => {
      alive = false;
      unsubscribe();
    };
  }, [room, state.social.deviceId]);

  useEffect(() => {
    if (!listRef.current) return;
    listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages.length, loading]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => setCooldown((value) => Math.max(0, value - 1)), 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const grouped = useMemo(() => {
    const groups: { day: string; items: ChatMessage[] }[] = [];
    for (const message of messages) {
      const day = message.created_at.slice(0, 10);
      const last = groups[groups.length - 1];
      if (last && last.day === day) last.items.push(message);
      else groups.push({ day, items: [message] });
    }
    return groups;
  }, [messages]);

  const react = async (messageId: string, emoji: string) => {
    const me = state.social.deviceId;
    const existing = (reactions[messageId] ?? []).find((row) => row.device_id === me && row.emoji === emoji);
    const next: ChatReaction = { message_id: messageId, device_id: me, emoji };
    setPickerFor(null);
    setReactions((current) => {
      const list = current[messageId] ?? [];
      return {
        ...current,
        [messageId]: existing ? list.filter((row) => reactionKey(row) !== reactionKey(next)) : [...list, next],
      };
    });
    const result = await toggleChatReaction({ messageId, deviceId: me, emoji });
    if (!result.ok) {
      setReactions((current) => {
        const list = current[messageId] ?? [];
        return {
          ...current,
          [messageId]: existing ? [...list, next] : list.filter((row) => reactionKey(row) !== reactionKey(next)),
        };
      });
      state.notify(result.message ?? 'Tepki eklenemedi.', 'soft');
    }
  };

  const send = async () => {
    const body = text.trim();
    const local = moderateLocally(body);
    if (!local.ok) {
      state.notify(local.reason ?? 'Mesaj gönderilemedi.', 'soft');
      return;
    }
    setSending(true);
    const result = await sendChatMessage({
      deviceId: state.social.deviceId,
      displayName: ownName,
      body,
      room,
    });
    setSending(false);
    if (!result.ok) {
      state.notify(result.message, 'soft');
      return;
    }
    setText('');
    setCooldown(12);
    if (result.data) {
      setMessages((current) => (current.some((item) => item.id === result.data?.id) ? current : [...current, result.data as ChatMessage]));
    }
    state.notify('Meydana yazıldı.', 'success');
  };

  return (
    <div className="screen screen--no-tabs meydan">
      <ScreenHeader
        title="Meydan"
        subtitle="Canlı sohbet · nazik kal"
        back={() => navigate('/sosyal')}
        right={
          <button type="button" className="btn btn--icon btn--ghost" onClick={() => setRulesOpen(true)} aria-label="Sohbet kuralları">
            <Info size={18} />
          </button>
        }
      />

      <div className="meydan__status row row--between">
        <div className="row" style={{ gap: 8 }}>
          <Chip tone={connection === 'acik' ? 'live' : 'accent'}>
            <span className="dot dot--pulse" style={{ background: connection === 'acik' ? 'var(--good)' : 'var(--warn)' }} />
            {connection === 'acik' ? 'canlı' : connection === 'baglaniyor' ? 'bağlanıyor' : 'çevrimdışı'}
          </Chip>
          <Chip><Users size={11} /> {online} çevrimiçi</Chip>
        </div>
        <button
          type="button"
          className="btn btn--quiet"
          onClick={() => {
            setLoading(true);
            fetchChatMessages(room).then((result) => {
              setLoading(false);
              if (result.ok) {
                setMessages(result.messages);
                void fetchChatReactions(result.messages.map((message) => message.id)).then((rows) => setReactions(groupReactions(rows)));
              } else setError(result.message ?? 'Yüklenemedi.');
            });
          }}
        >
          <RefreshCw size={14} /> yenile
        </button>
      </div>

      <div className="scroll-x" style={{ marginBottom: 8 }}>
        {CHAT_ROOMS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`chip ${room === item.id ? 'chip--accent' : ''}`}
            style={{ minHeight: 34 }}
            onClick={() => setRoom(item.id)}
          >
            <span aria-hidden>{item.emoji}</span> {item.name}
          </button>
        ))}
      </div>

      <Card tight style={{ marginBottom: 8 }}>
        <div className="row row--between" style={{ alignItems: 'flex-start' }}>
          <div className="tiny grow">
            <strong style={{ color: 'var(--text)' }}>Günün sorusu:</strong> {prompt.text}
          </div>
          <button
            type="button"
            className="btn btn--quiet"
            style={{ flex: 'none', fontSize: '0.68rem' }}
            onClick={() => {
              setText((current) => (current.trim() ? current : 'Bence: '));
              composerRef.current?.focus();
            }}
          >
            cevapla
          </button>
        </div>
        <p className="tiny" style={{ margin: '6px 0 0' }}>{roomMeta.desc}</p>
      </Card>

      {!CHAT_ENABLED && (
        <Card tight style={{ marginBottom: 8 }}>
          <div className="row" style={{ gap: 10 }}>
            <ShieldCheck size={16} color="var(--warn)" />
            <div className="tiny grow">
              Canlı sohbet şu an çevrimdışı. Uygulamanın geri kalanı yerel çalışmaya devam ediyor; bağlantı gelince
              meydan kendiliğinden açılır.
            </div>
          </div>
        </Card>
      )}

      <div className="meydan__list" ref={listRef} aria-live="polite" aria-label="Sohbet mesajları">
        {loading && <div className="tiny center-text" style={{ padding: 24 }}>Meydan yükleniyor…</div>}
        {!loading && error && (
          <div className="tiny center-text" style={{ padding: 20 }}>
            {error}
            <div style={{ marginTop: 10 }}>
              <Button variant="soft" onClick={() => setRoom(room)}>Tekrar dene</Button>
            </div>
          </div>
        )}
        {!loading && !error && messages.length === 0 && (
          <div className="meydan__empty">
            <div style={{ fontSize: 34 }}>🫧</div>
            <div className="h3">Meydan sessiz.</div>
            <p className="tiny">İlk mesajı sen yazabilirsin. Bir cümle yeter; kimse burada yalnız değil.</p>
          </div>
        )}
        {grouped.map((group) => (
          <div key={group.day} className="meydan__group">
            <div className="meydan__day">{group.day === dayKey() ? 'Bugün' : formatDateTR(group.day, { year: true, weekday: true })}</div>
            {group.items.map((message) => {
              const own = message.device_id === state.social.deviceId;
              return (
                <div key={message.id} className={`bubble ${own ? 'bubble--own' : ''}`}>
                  {!own && (
                    <div className="bubble__author" style={{ color: nameColor(message.display_name) }}>
                      {message.display_name}
                    </div>
                  )}
                  <div className="bubble__body">{message.body}</div>
                  <div className="bubble__reactions">
                    {CHAT_EMOJIS.map((emoji) => {
                      const list = (reactions[message.id] ?? []).filter((row) => row.emoji === emoji);
                      if (list.length === 0) return null;
                      const mine = list.some((row) => row.device_id === state.social.deviceId);
                      return (
                        <button
                          key={emoji}
                          type="button"
                          className={`bubble__reaction ${mine ? 'bubble__reaction--mine' : ''}`}
                          onClick={() => void react(message.id, emoji)}
                          aria-label={`${emoji} tepkisi, ${list.length} kişi`}
                        >
                          <span>{emoji}</span> {list.length}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      className="bubble__reaction bubble__reaction--add"
                      onClick={() => setPickerFor(pickerFor === message.id ? null : message.id)}
                      aria-label="Tepki ekle"
                      aria-expanded={pickerFor === message.id}
                    >
                      ＋
                    </button>
                  </div>
                  {pickerFor === message.id && (
                    <div className="bubble__picker">
                      {CHAT_EMOJIS.map((emoji) => (
                        <button key={emoji} type="button" onClick={() => void react(message.id, emoji)} aria-label={`${emoji} tepkisi ver`}>
                          {emoji}
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="bubble__meta">
                    <span>{chatTime(message.created_at)}</span>
                    {own ? (
                      <button type="button" className="bubble__flag" onClick={() => setDeleteTarget(message)} aria-label="Mesajı sil">
                        <Trash2 size={11} /> sil
                      </button>
                    ) : (
                      <button type="button" className="bubble__flag" onClick={() => setReportTarget(message)} aria-label="Mesajı bildir">
                        <Flag size={11} /> bildir
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ))}
      </div>

      <div className="meydan__composer">
        <div className="scroll-x" style={{ marginBottom: 6 }}>
          {QUICK_LINES.map((line) => (
            <button key={line} type="button" className="chip" style={{ minHeight: 30, fontSize: '0.68rem' }} onClick={() => setText(line)}>
              {line.trim()}…
            </button>
          ))}
        </div>
        <div className="row" style={{ gap: 8, alignItems: 'flex-end' }}>
          <textarea
            ref={composerRef}
            className="textarea meydan__input"
            value={text}
            maxLength={MAX_CHAT_LENGTH}
            placeholder={CHAT_ENABLED ? 'Nazik bir cümle yaz…' : 'Sohbet çevrimdışı'}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
                if (!sending && cooldown === 0) void send();
              }
            }}
            disabled={!CHAT_ENABLED}
            rows={1}
            aria-label="Mesajın"
          />
          <Button
            variant="primary"
            onClick={() => void send()}
            disabled={!CHAT_ENABLED || sending || cooldown > 0 || !text.trim()}
            aria-label="Mesajı gönder"
          >
            <Send size={16} />
          </Button>
        </div>
        <div className="row row--between" style={{ marginTop: 4 }}>
          <span className="tiny">
            {cooldown > 0 ? `Yeni mesaj için ${cooldown} sn` : 'Bağlantı, fotoğraf ve kişisel bilgi paylaşmak yasak.'}
          </span>
          <span className="tiny">{text.length}/{MAX_CHAT_LENGTH}</span>
        </div>
      </div>

      <Sheet open={rulesOpen} onClose={() => setRulesOpen(false)} title="Meydan kuralları" eyebrow="Güvenli sohbet">
        <div className="stack gap-12">
          <div className="checklist">
            <div className="checklist__item"><ShieldCheck size={14} /><span>Küçük ve nazik yaz. Herkes aynı günü yaşamıyor.</span></div>
            <div className="checklist__item"><ShieldCheck size={14} /><span>Bağlantı, telefon, adres, sosyal medya hesabı paylaşmak yasak.</span></div>
            <div className="checklist__item"><ShieldCheck size={14} /><span>Reklam, siyaset ve kavga yok. Odağımız küçük cesaretler.</span></div>
            <div className="checklist__item"><ShieldCheck size={14} /><span>12 saniyede bir mesaj; 5 dakikada en fazla 8 mesaj.</span></div>
            <div className="checklist__item"><ShieldCheck size={14} /><span>Rahatsız eden mesajı “bildir” ile işaretle. Bildirimler gizli tutulur.</span></div>
          </div>
          <p className="legal" style={{ margin: 0 }}>
            13 yaşından küçüksen bu alanı kullanma. Sohbet mesajları 7 gün sonra görünmez olur; kendi mesajını
            “sil” ile kaldırabilir, rahatsız olduğun mesajı bildirebilirsin. Acil bir durumda 112’yi ara.
          </p>
          <Button variant="soft" block onClick={() => setRulesOpen(false)}>Anladım</Button>
        </div>
      </Sheet>

      <Sheet open={Boolean(deleteTarget)} onClose={() => setDeleteTarget(null)} title="Mesajı sil" eyebrow="Geri alınamaz">
        {deleteTarget && (
          <div className="stack gap-12">
            <Card tight inset>
              <p className="small" style={{ margin: 0 }}>“{deleteTarget.body}”</p>
            </Card>
            <p className="tiny" style={{ margin: 0 }}>Mesaj meydandan kalkar ve tepkileri de silinir. Bu işlem geri alınamaz.</p>
            <Button
              variant="danger"
              block
              onClick={async () => {
                const result = await deleteChatMessage(deleteTarget.id, state.social.deviceId);
                if (result.ok) {
                  setMessages((current) => current.filter((message) => message.id !== deleteTarget.id));
                  setReactions((current) => {
                    const next = { ...current };
                    delete next[deleteTarget.id];
                    return next;
                  });
                }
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

      <Sheet open={Boolean(reportTarget)} onClose={() => setReportTarget(null)} title="Mesajı bildir" eyebrow="Moderasyon">
        {reportTarget && (
          <div className="stack gap-12">
            <Card tight inset>
              <div className="tiny" style={{ marginBottom: 4 }}>{reportTarget.display_name} · {chatTime(reportTarget.created_at)}</div>
              <p className="small" style={{ margin: 0 }}>“{reportTarget.body}”</p>
            </Card>
            <p className="tiny" style={{ margin: 0 }}>
              Bu mesajı uygunsuz bulduysan bildir. Bildirimin kimseye görünmez; mesaj incelemeye alınır.
            </p>
            <Button
              variant="danger"
              block
              onClick={async () => {
                const result = await reportChatMessage(reportTarget.id, state.social.deviceId);
                state.notify(result.message, result.ok ? 'success' : 'soft');
                setReportTarget(null);
              }}
            >
              <Flag size={15} /> Bildir
            </Button>
            <Button variant="quiet" block onClick={() => setReportTarget(null)}>Vazgeç</Button>
          </div>
        )}
      </Sheet>

      <p className="legal" style={{ marginTop: 8 }}>
        Meydan, Kutucuk topluluğunun ortak alanıdır. Mesajlar 7 gün sonra kaybolur; yorum geçmişi bir profil gibi
        birikmez. {formatDateTR(parseDay(dayKey()), { weekday: true })}
      </p>
    </div>
  );
}
