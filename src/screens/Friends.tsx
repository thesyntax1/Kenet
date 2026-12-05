import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, Check, Copy, ExternalLink, Flame, Gift, PackageOpen, RefreshCw, Share2, Swords, Target, Trophy, UserPlus, Users, X } from 'lucide-react';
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
  fetchDuels,
  fetchFriendBoxes,
  claimFriendBox,
  respondDuel,
  sendDuel,
  sendFriendBox,
  type DuelRow,
  type FriendBoxRow,
  type FriendRow,
  type NudgeRow,
} from '../lib/friends';
import { AVATARS } from '../data/boxes';
import { BADGE_BY_ID } from '../data/badges';
import { CareerGrid } from '../components/CareerGrid';
import { ProfileBackdrop } from '../components/ProfileBackdrop';
import { ProfileStatus } from '../components/ProfileStatus';
import { careerFromUnknown } from '../engine/career';
import { normalizeUsername, usernameProblem } from '../lib/account';
import { TASKS, difficultyLabel, durationLabel, getTask } from '../data/tasks';
import type { Task } from '../types';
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
  const [duels, setDuels] = useState<DuelRow[]>([]);
  const [profileTarget, setProfileTarget] = useState<FriendRow | null>(null);
  const [duelTarget, setDuelTarget] = useState<FriendRow | null>(null);
  const [duelTaskId, setDuelTaskId] = useState<string>('');
  const [duelNote, setDuelNote] = useState('');
  const [duelBusy, setDuelBusy] = useState(false);
  const [boxes, setBoxes] = useState<FriendBoxRow[]>([]);
  const [boxTarget, setBoxTarget] = useState<FriendRow | null>(null);
  const [boxTaskId, setBoxTaskId] = useState('');
  const [boxNote, setBoxNote] = useState('');
  const [boxBusy, setBoxBusy] = useState(false);
  const profileCareer = profileTarget ? careerFromUnknown(profileTarget.career) : null;
  const profileBadge = profileTarget?.badge_id ? BADGE_BY_ID[profileTarget.badge_id] : null;
  const profileHandle = normalizeUsername(profileTarget?.username ?? '');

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
    const [list, nudgeList, duelList, boxList] = await Promise.all([
      fetchFriends(state.social.deviceId),
      fetchNudges(state.social.deviceId),
      fetchDuels(state.social.deviceId),
      fetchFriendBoxes(state.social.deviceId),
    ]);
    setCode(myCode);
    setFriends(list);
    setNudges(nudgeList);
    setDuels(duelList);
    setBoxes(boxList);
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
  const incomingDuels = duels.filter((duel) => duel.direction === 'gelen' && duel.status === 'bekliyor');
  const sentDuels = duels.filter((duel) => duel.direction === 'giden' && duel.status !== 'red').slice(0, 4);
  const incomingBoxes = boxes.filter((box) => box.direction === 'gelen' && box.status === 'bekliyor');
  const sentBoxes = boxes.filter((box) => box.direction === 'giden').slice(0, 3);

  /** Meydan okuma için öneri listesi: önce favoriler, sonra kısa görevler. */
  const duelSuggestions = (() => {
    const favorites = state.favorites
      .map((id) => getTask(id))
      .filter((task): task is Task => Boolean(task));
    const pool = [...favorites, ...TASKS.filter((task) => task.duration !== 'uzun' && !state.favorites.includes(task.id))];
    return pool.slice(0, 6);
  })();

  const openDuel = (friend: FriendRow) => {
    setDuelTarget(friend);
    setDuelTaskId(duelSuggestions[0]?.id ?? '');
    setDuelNote('');
  };

  const submitDuel = async () => {
    if (!duelTarget || !duelTaskId || duelBusy) return;
    setDuelBusy(true);
    const result = await sendDuel(state.social.deviceId, duelTarget.device_id, duelTaskId, duelNote.trim() || undefined);
    setDuelBusy(false);
    state.notify(result.message, result.ok ? 'success' : 'soft');
    if (result.ok) {
      setDuelTarget(null);
      await load();
    }
  };

  const openBox = (friend: FriendRow) => {
    setBoxTarget(friend);
    setBoxTaskId(duelSuggestions[0]?.id ?? '');
    setBoxNote('');
  };

  const submitBox = async () => {
    if (!boxTarget || !boxTaskId || boxBusy) return;
    setBoxBusy(true);
    const result = await sendFriendBox(state.social.deviceId, boxTarget.device_id, boxTaskId, boxNote.trim() || undefined);
    setBoxBusy(false);
    state.notify(result.message, result.ok ? 'success' : 'soft');
    if (result.ok) {
      setBoxTarget(null);
      state.grantSparks(10, 'Kutu gönderildi', `${boxTarget.display_name} açınca ikiniz de kazandınız.`);
      await load();
    }
  };

  const claimBox = async (box: FriendBoxRow) => {
    const result = await claimFriendBox(state.social.deviceId, box.id);
    if (!result.ok || !result.taskId) {
      state.notify(result.message, 'soft');
      return;
    }
    state.receiveFriendTask({
      taskId: result.taskId,
      from: result.from ?? box.display_name,
      note: result.note ?? 'Sana bir kutu seçti',
    });
    state.grantSparks(12, 'Arkadaş kutusu açıldı', `${result.from ?? box.display_name} sana bir kutu gönderdi.`);
    await load();
    navigate('/gorev');
  };

  const acceptDuel = async (duel: DuelRow) => {
    const result = await respondDuel(state.social.deviceId, duel.id, true);
    if (!result.ok) {
      state.notify(result.message, 'soft');
      return;
    }
    state.receiveFriendTask({
      taskId: duel.task_id,
      from: duel.display_name,
      note: duel.note ?? 'Meydan okuma',
    });
    state.notify(`${duel.display_name} ile anlaştın. Görev bugünün kutusunda.`, 'success');
    await load();
    navigate('/gorev');
  };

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

      {incomingBoxes.length > 0 && (
        <Card tight style={{ marginTop: 12, borderColor: 'color-mix(in srgb, var(--good) 34%, transparent)' }}>
          <div className="row row--between" style={{ marginBottom: 8 }}>
            <div className="row" style={{ gap: 8 }}>
              <Gift size={15} color="var(--good)" />
              <span className="small strong">Sana gelen kutular</span>
            </div>
            <Chip tone="live">{incomingBoxes.length}</Chip>
          </div>
          <div className="stack gap-8">
            {incomingBoxes.map((box) => (
              <div key={box.id} className="duel-row">
                <span className="friend-row__avatar">{box.avatar || '🎁'}</span>
                <div className="grow">
                  <div className="small strong">{box.display_name} bir kutu seçti</div>
                  <div className="tiny">“{getTask(box.task_id)?.text ?? 'Sürpriz bir görev'}”</div>
                  {box.note && <div className="tiny duel-row__note">“{box.note}”</div>}
                </div>
                <Button variant="primary" onClick={() => void claimBox(box)}>
                  <PackageOpen size={14} /> Aç
                </Button>
              </div>
            ))}
          </div>
          <p className="tiny" style={{ margin: '8px 0 0' }}>
            Kutuyu açınca görev bugünün kutusuna yerleşir; ikiniz de kıvılcım kazanırsınız.
          </p>
        </Card>
      )}

      {sentBoxes.length > 0 && (
        <Card tight style={{ marginTop: 12 }}>
          <div className="row" style={{ gap: 8, marginBottom: 6 }}>
            <Gift size={14} color="var(--muted)" />
            <span className="tiny strong">Gönderdiğin kutular</span>
          </div>
          {sentBoxes.map((box) => (
            <div key={box.id} className="row row--between" style={{ padding: '5px 0' }}>
              <span className="tiny ellipsis">{box.display_name} · {getTask(box.task_id)?.text ?? 'görev'}</span>
              <Chip tone="soft">{box.status === 'alindi' ? 'açıldı' : 'yolda'}</Chip>
            </div>
          ))}
        </Card>
      )}

      {incomingDuels.length > 0 && (
        <Card tight style={{ marginTop: 12, borderColor: 'color-mix(in srgb, var(--accent) 30%, transparent)' }}>
          <div className="row row--between" style={{ marginBottom: 8 }}>
            <div className="row" style={{ gap: 8 }}>
              <Swords size={15} color="var(--accent)" />
              <span className="small strong">Meydan okumalar</span>
            </div>
            <Chip tone="accent">{incomingDuels.length}</Chip>
          </div>
          <div className="stack gap-8">
            {incomingDuels.map((duel) => {
              const task = getTask(duel.task_id);
              return (
                <div key={duel.id} className="duel-row">
                  <span className="friend-row__avatar">{duel.avatar || '🎁'}</span>
                  <div className="grow">
                    <div className="small strong">{duel.display_name} meydan okudu</div>
                    <div className="tiny">{task ? `“${task.text}”` : 'Bir görev seçti.'}</div>
                    {duel.note && <div className="tiny duel-row__note">“{duel.note}”</div>}
                  </div>
                  <Button variant="soft" onClick={() => void acceptDuel(duel)}>Kabul</Button>
                  <button
                    type="button"
                    className="btn btn--icon btn--ghost"
                    aria-label="Meydan okumayı reddet"
                    onClick={async () => {
                      const result = await respondDuel(state.social.deviceId, duel.id, false);
                      state.notify(result.message, result.ok ? 'soft' : 'default');
                      await load();
                    }}
                  >
                    <X size={15} />
                  </button>
                </div>
              );
            })}
          </div>
          <p className="tiny" style={{ margin: '8px 0 0' }}>
            Kabul edersen görev bugünün kutusuna yerleşir. Kimseye karşı kaybetmezsin; yalnızca birlikte denersiniz.
          </p>
        </Card>
      )}

      {sentDuels.length > 0 && (
        <Card tight style={{ marginTop: 12 }}>
          <div className="row" style={{ gap: 8, marginBottom: 6 }}>
            <Swords size={14} color="var(--muted)" />
            <span className="tiny strong">Gönderdiğin meydan okumalar</span>
          </div>
          {sentDuels.map((duel) => (
            <div key={duel.id} className="row row--between" style={{ padding: '5px 0' }}>
              <span className="tiny ellipsis">{duel.display_name} · {getTask(duel.task_id)?.text ?? 'görev'}</span>
              <Chip tone="soft">{duel.status === 'kabul' ? 'kabul etti' : 'bekliyor'}</Chip>
            </div>
          ))}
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
                  <button
                    type="button"
                    className="grow friend-row__open"
                    onClick={() => setProfileTarget(row)}
                    aria-label={`${row.display_name} profilini gör`}
                  >
                    <span className="small strong">{row.display_name}</span>
                    <span className="tiny">
                      Sv. {row.level} · <Flame size={10} style={{ verticalAlign: '-1px' }} /> {row.streak} · bu hafta {row.weekly}
                    </span>
                  </button>
                  <button
                    type="button"
                    className="btn btn--icon btn--ghost"
                    aria-label={`${row.display_name} kişisine kutu gönder`}
                    onClick={() => openBox(row)}
                  >
                    <Gift size={15} />
                  </button>
                  <button
                    type="button"
                    className="btn btn--icon btn--ghost"
                    aria-label={`${row.display_name} kişisine meydan oku`}
                    onClick={() => openDuel(row)}
                  >
                    <Swords size={15} />
                  </button>
                  <button
                    type="button"
                    className="btn btn--icon btn--ghost"
                    aria-label={`${row.display_name} kişisini dürt`}
                    onClick={async () => {
                      const result = await nudgeFriend(state.social.deviceId, row.device_id);
                      state.notify(result.message, result.ok ? 'success' : 'soft');
                    }}
                  >
                    <Bell size={15} />
                  </button>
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

      <Sheet open={Boolean(profileTarget)} onClose={() => setProfileTarget(null)} title="Arkadaş profili" eyebrow="Sadece görünenler">
        {profileTarget && profileCareer && (
          <div className="stack gap-12">
            <div className="friend-profile__hero">
              <ProfileBackdrop id={profileTarget.backdrop} />
              <div className="friend-profile__content">
                <span className="avatar avatar--lg">{profileTarget.avatar || '🎁'}</span>
                <div className="grow">
                  <div className="h3" style={{ margin: 0 }}>{profileTarget.display_name}</div>
                  <div className="tiny">
                    {profileHandle && !usernameProblem(profileHandle) ? `@${profileHandle} · ` : ''}
                    Seviye {profileTarget.level} · {profileTarget.streak} günlük seri
                  </div>
                  {profileBadge ? (
                    <span className="profile-showcase" style={{ marginTop: 7 }}>
                      <span aria-hidden>{profileBadge.icon}</span> {profileBadge.name}
                    </span>
                  ) : null}
                </div>
              </div>
            </div>
            {profileTarget.bio ? <p className="profile-bio">{profileTarget.bio}</p> : null}
            <ProfileStatus text={profileTarget.status_text} emoji={profileTarget.status_emoji} until={profileTarget.status_until} />
            <div className="duel-profile-grid">
              <div className="duel-profile-grid__cell">
                <span className="tiny">Bu hafta</span>
                <strong>{profileTarget.weekly}</strong>
              </div>
              <div className="duel-profile-grid__cell">
                <span className="tiny">Seri</span>
                <strong>{profileTarget.streak}</strong>
              </div>
              <div className="duel-profile-grid__cell">
                <span className="tiny">Toplam</span>
                <strong>{profileTarget.total}</strong>
              </div>
            </div>
            <div className="row row--between">
              <span className="small strong">Kariyer</span>
              <Chip tone="soft">{profileCareer.badges}/{profileCareer.badgesTotal} rozet</Chip>
            </div>
            <CareerGrid career={profileCareer} />
            <p className="tiny" style={{ margin: 0 }}>
              {profileCareer.activeDays} aktif gün · {profileCareer.distinct} farklı görev · {profileCareer.focusMinutes} dk odak.
              Görev metinleri ve günlük notları asla paylaşılmaz.
            </p>
            {profileHandle && !usernameProblem(profileHandle) ? (
              <Button
                variant="soft"
                block
                onClick={() => {
                  const handle = profileHandle;
                  setProfileTarget(null);
                  navigate(`/u/${handle}`);
                }}
              >
                <ExternalLink size={15} /> Herkese açık profili aç
              </Button>
            ) : null}
            <Button
              variant="soft"
              block
              onClick={async () => {
                const result = await nudgeFriend(state.social.deviceId, profileTarget.device_id);
                state.notify(result.message, result.ok ? 'success' : 'soft');
              }}
            >
              <Bell size={15} /> Dürt
            </Button>
            <Button variant="primary" block onClick={() => { const friend = profileTarget; setProfileTarget(null); openBox(friend); }}>
              <Gift size={15} /> Kutu gönder
            </Button>
            <Button variant="soft" block onClick={() => { const friend = profileTarget; setProfileTarget(null); openDuel(friend); }}>
              <Swords size={15} /> Meydan oku
            </Button>
            <Button variant="quiet" block onClick={() => setProfileTarget(null)}>Kapat</Button>
          </div>
        )}
      </Sheet>

      <Sheet open={Boolean(duelTarget)} onClose={() => setDuelTarget(null)} title="Meydan oku" eyebrow={duelTarget ? duelTarget.display_name : ''}>
        {duelTarget && (
          <div className="stack gap-12">
            <p className="small" style={{ margin: 0 }}>
              Bir görev seç. Kabul ederse görev bugünün kutusuna düşer; ikiniz de aynı şeyi denersiniz.
            </p>
            <div className="stack gap-8">
              {duelSuggestions.map((task) => (
                <button
                  key={task.id}
                  type="button"
                  className={`duel-task ${duelTaskId === task.id ? 'duel-task--on' : ''}`}
                  aria-pressed={duelTaskId === task.id}
                  onClick={() => setDuelTaskId(task.id)}
                >
                  <Target size={14} />
                  <span className="grow" style={{ textAlign: 'left' }}>
                    <span className="small strong" style={{ display: 'block', lineHeight: 1.35 }}>{task.text}</span>
                    <span className="tiny">{durationLabel(task.duration)} · {difficultyLabel(task.difficulty)}</span>
                  </span>
                  {duelTaskId === task.id && <Check size={15} color="var(--accent)" />}
                </button>
              ))}
            </div>
            <input
              className="input"
              value={duelNote}
              onChange={(event) => setDuelNote(event.target.value.slice(0, 90))}
              placeholder="Kısa bir not (isteğe bağlı)"
              aria-label="Meydan okuma notu"
            />
            <Button variant="primary" block onClick={() => void submitDuel()} disabled={!duelTaskId || duelBusy}>
              <Swords size={15} /> {duelBusy ? 'gönderiliyor…' : 'Meydan okumayı gönder'}
            </Button>
            <Button variant="quiet" block onClick={() => setDuelTarget(null)}>Vazgeç</Button>
          </div>
        )}
      </Sheet>

      <Sheet open={Boolean(boxTarget)} onClose={() => setBoxTarget(null)} title="Kutu gönder" eyebrow={boxTarget ? boxTarget.display_name : ''}>
        {boxTarget && (
          <div className="stack gap-12">
            <p className="small" style={{ margin: 0 }}>
              Bir görev seç, kutuya koy. Arkadaşın açınca görev onun bugünkü kutusuna düşer; ikiniz de kıvılcım kazanırsınız.
            </p>
            <div className="tiny">Haftada 5 kutu · aynı arkadaşa günde 1</div>
            <div className="stack gap-8">
              {duelSuggestions.map((task) => (
                <button
                  key={task.id}
                  type="button"
                  className={`duel-task ${boxTaskId === task.id ? 'duel-task--on' : ''}`}
                  aria-pressed={boxTaskId === task.id}
                  onClick={() => setBoxTaskId(task.id)}
                >
                  <Gift size={14} />
                  <span className="grow" style={{ textAlign: 'left' }}>
                    <span className="small strong" style={{ display: 'block', lineHeight: 1.35 }}>{task.text}</span>
                    <span className="tiny">{durationLabel(task.duration)} · {difficultyLabel(task.difficulty)}</span>
                  </span>
                  {boxTaskId === task.id && <Check size={15} color="var(--accent)" />}
                </button>
              ))}
            </div>
            <input
              className="input"
              value={boxNote}
              onChange={(event) => setBoxNote(event.target.value.slice(0, 90))}
              placeholder="Kutuya küçük bir not (isteğe bağlı)"
              aria-label="Kutu notu"
            />
            <Button variant="primary" block onClick={() => void submitBox()} disabled={!boxTaskId || boxBusy}>
              <Gift size={15} /> {boxBusy ? 'gönderiliyor…' : 'Kutuyu gönder'}
            </Button>
            <Button variant="quiet" block onClick={() => setBoxTarget(null)}>Vazgeç</Button>
          </div>
        )}
      </Sheet>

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
