import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, Check, Copy, Flame, RefreshCw, Share2, Trophy, UserPlus, Users, X } from 'lucide-react';
import { Button, Card, Chip, EmptyState, ScreenHeader, SectionTitle, Sheet } from '../components/ui';
import { copyText } from '../lib/diagnostics';
import { shareOrCopy } from '../lib/share';
import {
  SOCIAL_ENABLED,
  addFriendByCode,
  fetchFriendCode,
  fetchFriends,
  fetchNudges,
  markNudgesSeen,
  nudgeFriend,
  removeFriend,
  respondFriendRequest,
  type FriendRow,
  type NudgeRow,
} from '../lib/friends';
import { AVATARS } from '../data/boxes';
import { useGame } from '../store/useGame';
import { dayKey, weekStartKey } from '../lib/date';

export function FriendsScreen() {
  const navigate = useNavigate();
  const state = useGame();
  const [code, setCode] = useState<string | null>(null);
  const [friends, setFriends] = useState<FriendRow[]>([]);
  const [nudges, setNudges] = useState<NudgeRow[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(SOCIAL_ENABLED);
  const [removeTarget, setRemoveTarget] = useState<FriendRow | null>(null);

  const load = useCallback(async () => {
    if (!SOCIAL_ENABLED) {
      setLoading(false);
      return;
    }
    setLoading(true);
    let myCode = await fetchFriendCode(state.social.deviceId);
    if (!myCode) {
      // Uygulama açılışında oyuncu vitrini bir tık sonra yazılabiliyor; bir kez daha dene.
      await new Promise((resolve) => window.setTimeout(resolve, 1200));
      myCode = await fetchFriendCode(state.social.deviceId);
    }
    const [list, nudgeList] = await Promise.all([
      fetchFriends(state.social.deviceId),
      fetchNudges(state.social.deviceId),
    ]);
    setCode(myCode);
    setFriends(list);
    setNudges(nudgeList);
    state.setSocialMeta({ friends: list.filter((f) => f.status === 'kabul').length });
    if (nudgeList.length) await markNudgesSeen(state.social.deviceId);
    setLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.social.deviceId]);

  useEffect(() => {
    void load();
  }, [load]);

  const accepted = friends.filter((f) => f.status === 'kabul');
  const week = weekStartKey(dayKey());
  const myWeekly = state.completions.filter((c) => weekStartKey(c.day) === week).length;
  const leader = accepted.slice().sort((a, b) => b.weekly - a.weekly)[0];
  const myAvatar = AVATARS.find((item) => item.id === state.inventory.equipped.avatar)?.emoji ?? '🎁';
  const miniBoard = [
    ...accepted.map((row) => ({ id: row.device_id, name: row.display_name, avatar: row.avatar, weekly: row.weekly, me: false })),
    { id: state.social.deviceId, name: 'Sen', avatar: myAvatar, weekly: myWeekly, me: true },
  ]
    .sort((a, b) => b.weekly - a.weekly)
    .slice(0, 6);
  const incoming = friends.filter((f) => f.status === 'bekliyor' && f.direction === 'gelen');
  const outgoing = friends.filter((f) => f.status === 'bekliyor' && f.direction === 'giden');

  const add = async () => {
    if (busy) return;
    setBusy(true);
    const result = await addFriendByCode(state.social.deviceId, input);
    setBusy(false);
    if (result.ok) {
      setInput('');
      await load();
      state.notify(result.message, 'success');
    } else {
      state.notify(result.message, 'soft');
    }
  };

  return (
    <div className="screen screen--no-tabs">
      <ScreenHeader
        title="Arkadaşlar"
        subtitle="Kodla ekle · anonim kal"
        back={() => navigate('/sosyal')}
        right={<Chip tone="accent"><Users size={11} /> {accepted.length}</Chip>}
      />

      {!SOCIAL_ENABLED && (
        <Card tight style={{ marginBottom: 12 }}>
          <div className="row" style={{ gap: 10 }}>
            <Users size={18} color="var(--warn)" />
            <div className="tiny grow">Arkadaş özellikleri internet bağlantısı gerektirir. Bağlanınca bu ekran açılır.</div>
          </div>
        </Card>
      )}

      <Card glow style={{ padding: 18 }}>
        <div className="row row--between">
          <div>
            <div className="eyebrow">Arkadaş kodun</div>
            <div className="friend-code">{code ?? '······'}</div>
            <div className="tiny">Bu kodu arkadaşına ver; seni eklesin.</div>
          </div>
          <div className="stack gap-6">
            <Button
              variant="soft"
              onClick={async () => {
                if (!code) return;
                const ok = await copyText(code);
                state.notify(ok ? 'Kod kopyalandı.' : 'Kopyalanamadı.', ok ? 'success' : 'soft');
              }}
              disabled={!code}
            >
              <Copy size={14} /> Kopyala
            </Button>
            <Button
              variant="ghost"
              onClick={async () => {
                if (!code) return;
                const outcome = await shareOrCopy({
                  title: 'Kutucuk arkadaş kodum',
                  text: `Kutucuk'ta arkadaş olalım. Kodum: ${code}`,
                  url: window.location.origin,
                });
                state.notify(outcome === 'share' ? 'Paylaşım açıldı.' : outcome === 'copied' ? 'Kopyalandı.' : 'Paylaşılamadı.', 'soft');
              }}
              disabled={!code}
            >
              <Share2 size={14} /> Paylaş
            </Button>
          </div>
        </div>
      </Card>

      <Card tight style={{ marginTop: 12 }}>
        <div className="label" style={{ marginBottom: 8 }}>Kodla arkadaş ekle</div>
        <div className="row" style={{ gap: 8 }}>
          <input
            className="input"
            value={input}
            onChange={(event) => setInput(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))}
            placeholder="ÖR. 8MVCQ6"
            inputMode="text"
            autoCapitalize="characters"
            aria-label="Arkadaş kodu"
            style={{ letterSpacing: '0.16em', fontWeight: 700 }}
          />
          <Button variant="primary" onClick={() => void add()} disabled={busy || input.length < 4}>
            <UserPlus size={16} /> Ekle
          </Button>
        </div>
      </Card>

      {accepted.length > 0 && leader && (
        <Card tight style={{ marginTop: 12 }}>
          <div className="row row--between">
            <span className="tiny">Bu hafta sen {myWeekly} görev yaptın.</span>
            <span className="tiny">
              {leader.weekly > myWeekly
                ? `${leader.display_name} ${leader.weekly - myWeekly} önde`
                : leader.weekly === myWeekly
                  ? `${leader.display_name} ile eşitsin`
                  : `${myWeekly - leader.weekly} öndesin`}
            </span>
          </div>
          <div className="row" style={{ gap: 7, marginTop: 10 }}>
            <Trophy size={14} color="var(--accent)" />
            <span className="tiny strong">Arkadaş sıralaması</span>
          </div>
          <div style={{ marginTop: 6 }}>
            {miniBoard.map((row, index) => (
              <div key={row.id} className={`clan-board-row ${row.me ? 'clan-board-row--me' : ''}`}>
                <span className="clan-board-row__rank">{index + 1}</span>
                <span style={{ fontSize: 16 }}>{row.avatar || '🎁'}</span>
                <div className="grow">
                  <span className="small strong">{row.name}</span>
                  {row.me && <span className="tiny"> · sen</span>}
                </div>
                <span className="pill">{row.weekly}</span>
              </div>
            ))}
          </div>
        </Card>
      )}

      {nudges.length > 0 && (
        <Card tight style={{ marginTop: 12, borderColor: 'color-mix(in srgb, var(--accent) 30%, transparent)' }}>
          <div className="row" style={{ gap: 8, marginBottom: 8 }}>
            <Bell size={15} color="var(--accent)" />
            <span className="small strong">Seni dürtenler</span>
          </div>
          <div className="stack gap-8">
            {nudges.map((nudge) => (
              <div key={nudge.id} className="friend-row">
                <span className="friend-row__avatar">{nudge.avatar || '🎁'}</span>
                <div className="grow">
                  <div className="small strong">{nudge.display_name}</div>
                  <div className="tiny">“Bugünkü kutunu açmayı unutma.”</div>
                </div>
                <Button
                  variant="ghost"
                  onClick={async () => {
                    const result = await nudgeFriend(state.social.deviceId, nudge.from_device);
                    state.notify(result.message, result.ok ? 'success' : 'soft');
                  }}
                >
                  <Bell size={13} /> Karşılık ver
                </Button>
              </div>
            ))}
          </div>
        </Card>
      )}

      {incoming.length > 0 && (
        <section style={{ marginTop: 18 }}>
          <SectionTitle title="Gelen istekler" action={<span className="tiny">{incoming.length}</span>} />
          <div className="stack gap-8">
            {incoming.map((row) => (
              <Card key={row.friendship_id} tight>
                <div className="friend-row">
                  <span className="friend-row__avatar">{row.avatar || '🎁'}</span>
                  <div className="grow">
                    <div className="small strong">{row.display_name}</div>
                    <div className="tiny">Seviye {row.level} · {row.streak} gün seri</div>
                  </div>
                  <button
                    type="button"
                    className="btn btn--icon btn--ghost"
                    aria-label="Kabul et"
                    onClick={async () => {
                      const result = await respondFriendRequest(state.social.deviceId, row.friendship_id, true);
                      state.notify(result.message, result.ok ? 'success' : 'soft');
                      await load();
                    }}
                  >
                    <Check size={16} />
                  </button>
                  <button
                    type="button"
                    className="btn btn--icon btn--ghost"
                    aria-label="Reddet"
                    onClick={async () => {
                      const result = await respondFriendRequest(state.social.deviceId, row.friendship_id, false);
                      state.notify(result.message, 'soft');
                      await load();
                    }}
                  >
                    <X size={16} />
                  </button>
                </div>
              </Card>
            ))}
          </div>
        </section>
      )}

      <section style={{ marginTop: 18 }}>
        <SectionTitle
          title="Arkadaşların"
          action={
            <button type="button" className="btn btn--quiet" onClick={() => void load()} disabled={loading}>
              <RefreshCw size={13} /> {loading ? 'yükleniyor' : 'yenile'}
            </button>
          }
        />
        {accepted.length === 0 ? (
          <EmptyState icon="🫂" title="Henüz arkadaş yok" text="Kodunu paylaş ya da bir arkadaşının kodunu gir. Sadece takma ad ve ilerleme görünür." />
        ) : (
          <div className="stack gap-8">
            {accepted.map((row) => (
              <Card key={row.friendship_id} tight>
                <div className="friend-row">
                  <span className="friend-row__avatar">{row.avatar || '🎁'}</span>
                  <div className="grow">
                    <div className="small strong">{row.display_name}</div>
                    <div className="tiny">
                      Sv. {row.level} · <Flame size={10} style={{ verticalAlign: '-1px' }} /> {row.streak} · bu hafta {row.weekly}
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    onClick={async () => {
                      const result = await nudgeFriend(state.social.deviceId, row.device_id);
                      state.notify(result.message, result.ok ? 'success' : 'soft');
                    }}
                  >
                    <Bell size={14} /> Dürt
                  </Button>
                  <button
                    type="button"
                    className="btn btn--icon btn--ghost"
                    aria-label={`${row.display_name} arkadaşlıktan çıkar`}
                    onClick={() => setRemoveTarget(row)}
                  >
                    <X size={15} />
                  </button>
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>

      {outgoing.length > 0 && (
        <section style={{ marginTop: 18 }}>
          <SectionTitle title="Yanıt bekleyen" />
          <div className="stack gap-8">
            {outgoing.map((row) => (
              <Card key={row.friendship_id} tight>
                <div className="friend-row">
                  <span className="friend-row__avatar">{row.avatar || '🎁'}</span>
                  <div className="grow">
                    <div className="small strong">{row.display_name}</div>
                    <div className="tiny">İstek gönderildi, yanıt bekleniyor.</div>
                  </div>
                  <Chip tone="soft">bekliyor</Chip>
                  <button
                    type="button"
                    className="btn btn--icon btn--ghost"
                    aria-label="İsteği iptal et"
                    onClick={async () => {
                      const result = await removeFriend(state.social.deviceId, row.device_id);
                      state.notify(result.message, result.ok ? 'soft' : 'default');
                      await load();
                    }}
                  >
                    <X size={15} />
                  </button>
                </div>
              </Card>
            ))}
          </div>
        </section>
      )}

      <Card tight style={{ marginTop: 18 }}>
        <div className="row" style={{ gap: 9 }}>
          <UserPlus size={15} color="var(--accent)" />
          <div className="tiny grow">
            Arkadaşların yalnızca takma adını, seviyeni, serini ve haftalık görev sayını görür. Görev metinlerin ve notların paylaşılmaz.
          </div>
        </div>
      </Card>

      <Sheet open={Boolean(removeTarget)} onClose={() => setRemoveTarget(null)} title="Arkadaşlıktan çıkar" eyebrow="Emin misin?">
        {removeTarget && (
          <div className="stack gap-12">
            <p className="small" style={{ margin: 0 }}>{removeTarget.display_name} listeden kalkacak. İstersen yeniden kodla ekleyebilirsin.</p>
            <Button
              variant="danger"
              block
              onClick={async () => {
                const result = await removeFriend(state.social.deviceId, removeTarget.device_id);
                state.notify(result.message, result.ok ? 'success' : 'soft');
                setRemoveTarget(null);
                await load();
              }}
            >
              <X size={15} /> Çıkar
            </Button>
            <Button variant="quiet" block onClick={() => setRemoveTarget(null)}>Vazgeç</Button>
          </div>
        )}
      </Sheet>
    </div>
  );
}
