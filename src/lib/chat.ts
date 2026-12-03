import { CLOUD_ENABLED, supabase } from './supabase';

export interface ChatMessage {
  id: string;
  device_id: string;
  display_name: string;
  body: string;
  room: string;
  created_at: string;
  hidden?: boolean;
}

export interface ChatReaction {
  message_id: string;
  device_id: string;
  emoji: string;
}

export interface ChatRoom {
  id: string;
  name: string;
  desc: string;
  emoji: string;
}

export const CHAT_ROOMS: ChatRoom[] = [
  { id: 'meydan', name: 'Meydan', desc: 'Herkesin buluştuğu yer. Küçük şeyler, kısa cümleler.', emoji: '🫧' },
  { id: 'cesaret', name: 'Cesaret', desc: 'Bugün yaptığın küçük cesareti anlat.', emoji: '🔥' },
  { id: 'gece', name: 'Gece', desc: 'Gece açanlar için sakin bir köşe.', emoji: '🌙' },
];

export const CHAT_ENABLED = CLOUD_ENABLED && Boolean(supabase);
export const MAX_CHAT_LENGTH = 240;
export const CHAT_EMOJIS = ['🤍', '🔥', '😂', '👏', '🌱'] as const;

const BLOCKED = [
  'aptal',
  'salak',
  'gerizekalı',
  'gerizekali',
  'orospu',
  'siktir',
  'amk',
  'piç',
  'şerefsiz',
  'serefsiz',
  'yavşak',
  'yavsak',
  'ananı',
  'nefret ediyorum senden',
];

/**
 * Sunucu da doğruluyor; buradaki kontrol anında geri bildirim için.
 * Amaç sansür değil: bağlantı, spam ve doğrudan hakaretleri engellemek.
 */
export function moderateLocally(text: string): { ok: boolean; reason?: string } {
  const body = text.trim();
  if (!body) return { ok: false, reason: 'Boş mesaj gönderilemez.' };
  if (body.length > MAX_CHAT_LENGTH) return { ok: false, reason: `En fazla ${MAX_CHAT_LENGTH} karakter.` };
  if (/https?:\/\/|www\./i.test(body)) return { ok: false, reason: 'Bağlantı paylaşmak burada kapalı.' };
  const lower = body.toLocaleLowerCase('tr-TR');
  if (BLOCKED.some((word) => lower.includes(word))) {
    return { ok: false, reason: 'Bu ifade topluluk kurallarına uygun değil.' };
  }
  if (/(?:\d[\s.\-]?){10,}/.test(body)) return { ok: false, reason: 'Telefon numarası gibi kişisel bilgileri paylaşma.' };
  if (/(.)\1{9,}/.test(body)) return { ok: false, reason: 'Çok fazla tekrar var.' };
  return { ok: true };
}

export async function fetchChatMessages(room: string, limit = 60): Promise<{ ok: boolean; messages: ChatMessage[]; message?: string }> {
  if (!supabase) return { ok: false, messages: [], message: 'Bulut bağlantısı yok.' };
  try {
    const { data, error } = await supabase
      .from('chat_messages')
      .select('id, device_id, display_name, body, room, created_at')
      .eq('room', room)
      .eq('hidden', false)
      .order('created_at', { ascending: false })
      .limit(limit);
    if (error) return { ok: false, messages: [], message: error.message };
    return { ok: true, messages: ((data ?? []) as ChatMessage[]).slice().reverse() };
  } catch {
    return { ok: false, messages: [], message: 'Mesajlar yüklenemedi.' };
  }
}

export async function fetchChatReactions(messageIds: string[]): Promise<ChatReaction[]> {
  if (!supabase || messageIds.length === 0) return [];
  try {
    const { data, error } = await supabase
      .from('chat_reactions')
      .select('message_id, device_id, emoji')
      .in('message_id', messageIds.slice(0, 100));
    if (error) return [];
    return (data ?? []) as ChatReaction[];
  } catch {
    return [];
  }
}

export async function toggleChatReaction(params: {
  messageId: string;
  deviceId: string;
  emoji: string;
}): Promise<{ ok: boolean; active?: boolean; message?: string }> {
  if (!supabase) return { ok: false, message: 'Çevrimdışısın.' };
  try {
    const { data, error } = await supabase.rpc('toggle_chat_reaction', {
      p_message: params.messageId,
      p_device: params.deviceId,
      p_emoji: params.emoji,
    });
    if (error) return { ok: false, message: error.message };
    const row = (Array.isArray(data) ? data[0] : data) as { ok?: boolean; active?: boolean; message?: string } | null;
    if (row && row.ok === false) return { ok: false, message: row.message ?? 'Tepki eklenemedi.' };
    return { ok: true, active: row?.active ?? true };
  } catch {
    return { ok: false, message: 'Tepki eklenemedi.' };
  }
}

export interface ChatSubscriptionHandlers {
  onMessage: (message: ChatMessage) => void;
  onMessageRemoved?: (messageId: string) => void;
  onReaction?: (reaction: ChatReaction, removed: boolean) => void;
  onPresence: (count: number) => void;
  onStatus: (status: 'baglaniyor' | 'acik' | 'kapali') => void;
}

/**
 * Canlı sohbet aboneliği: yeni mesajlar + çevrimiçi sayısı.
 * Dönen fonksiyon aboneliği temizler; ekran kapanınca çağrılmalı.
 */
export function subscribeChat(room: string, deviceId: string, handlers: ChatSubscriptionHandlers): () => void {
  const client = supabase;
  if (!client) {
    handlers.onStatus('kapali');
    return () => undefined;
  }
  handlers.onStatus('baglaniyor');
  const channel = client.channel(`kutucuk-chat-${room}`, {
    config: { presence: { key: deviceId } },
  });

  channel
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'chat_messages', filter: `room=eq.${room}` },
      (payload) => {
        const message = payload.new as ChatMessage;
        if (!message?.hidden) handlers.onMessage(message);
      },
    )
    .on(
      'postgres_changes',
      { event: 'UPDATE', schema: 'public', table: 'chat_messages', filter: `room=eq.${room}` },
      (payload) => {
        const message = payload.new as ChatMessage;
        if (message?.hidden) handlers.onMessageRemoved?.(message.id);
      },
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'chat_reactions' },
      (payload) => {
        if (!handlers.onReaction) return;
        if (payload.eventType === 'DELETE') {
          const old = payload.old as Partial<ChatReaction>;
          if (old?.message_id && old?.device_id && old?.emoji) {
            handlers.onReaction({ message_id: old.message_id, device_id: old.device_id, emoji: old.emoji }, true);
          }
          return;
        }
        const row = payload.new as ChatReaction;
        if (row?.message_id && row?.device_id && row?.emoji) handlers.onReaction(row, false);
      },
    )
    .on('presence', { event: 'sync' }, () => {
      const state = channel.presenceState();
      handlers.onPresence(Object.keys(state).length);
    })
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        handlers.onStatus('acik');
        void channel.track({ online_at: new Date().toISOString() });
      }
      if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
        handlers.onStatus('kapali');
      }
    });

  return () => {
    try {
      void channel.untrack();
      void channel.unsubscribe();
      void client.removeChannel(channel);
    } catch {
      /* yoksay */
    }
  };
}

export async function sendChatMessage(params: {
  deviceId: string;
  displayName: string;
  body: string;
  room: string;
}): Promise<{ ok: boolean; message: string; data?: ChatMessage }> {
  if (!supabase) return { ok: false, message: 'Canlı sohbet şu an çevrimdışı.' };
  const local = moderateLocally(params.body);
  if (!local.ok) return { ok: false, message: local.reason ?? 'Mesaj gönderilemedi.' };
  try {
    const { data, error } = await supabase.rpc('send_chat_message', {
      p_device: params.deviceId,
      p_name: params.displayName,
      p_body: params.body.trim(),
      p_room: params.room,
    });
    if (error) return { ok: false, message: error.message };
    const row = (Array.isArray(data) ? data[0] : data) as ChatMessage | null;
    return { ok: true, message: 'Gönderildi.', data: row ?? undefined };
  } catch {
    return { ok: false, message: 'Bağlantı kurulamadı. Birazdan tekrar dene.' };
  }
}

export async function deleteChatMessage(messageId: string, deviceId: string): Promise<{ ok: boolean; message: string }> {
  if (!supabase) return { ok: false, message: 'Çevrimdışısın.' };
  try {
    const { data, error } = await supabase.rpc('delete_own_chat_message', { p_message: messageId, p_device: deviceId });
    if (error) return { ok: false, message: error.message };
    const row = (Array.isArray(data) ? data[0] : data) as { ok?: boolean; message?: string } | null;
    if (row && row.ok === false) return { ok: false, message: row.message ?? 'Mesaj silinemedi.' };
    return { ok: true, message: 'Mesaj silindi.' };
  } catch {
    return { ok: false, message: 'Mesaj silinemedi.' };
  }
}

export async function reportChatMessage(messageId: string, deviceId: string): Promise<{ ok: boolean; message: string }> {
  if (!supabase) return { ok: false, message: 'Çevrimdışısın.' };
  try {
    const { error } = await supabase.rpc('report_chat_message', {
      p_message: messageId,
      p_device: deviceId,
      p_reason: 'uygunsuz',
    });
    if (error) return { ok: false, message: error.message };
    return { ok: true, message: 'Bildirildi. Teşekkürler.' };
  } catch {
    return { ok: false, message: 'Bildirilemedi.' };
  }
}

/** İsimden deterministik renk: aynı kişi hep aynı renkte görünür. */
export function nameColor(name: string): string {
  const palette = ['#7FB3C8', '#F5B942', '#7BC49A', '#E9824B', '#A99BE0', '#F0A6C0', '#8FD3C7'];
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) hash = (hash * 31 + name.charCodeAt(i)) % 9973;
  return palette[hash % palette.length];
}

export function chatTime(iso: string): string {
  try {
    const date = new Date(iso);
    return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  } catch {
    return '';
  }
}
