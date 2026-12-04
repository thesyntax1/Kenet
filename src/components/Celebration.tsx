import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, BookOpen, Check, Share2, ShieldCheck, Sparkles, Trophy, Zap } from 'lucide-react';
import { BADGE_BY_ID } from '../data/badges';
import { CATEGORIES } from '../data/tasks';
import { levelInfo } from '../data/levels';
import { CELEBRATIONS, PARTIAL_MESSAGES } from '../data/meta';
import { moodById } from '../data/moods';
import { formatDateTR } from '../lib/date';
import { vibrate } from '../lib/feedback';
import { shareOrCopy, shareTextForTask } from '../lib/share';
import { postCommunityEvent } from '../lib/social';
import { useGame } from '../store/useGame';
import type { CompletionResult } from '../types';
import { Confetti } from './Confetti';
import { Button, Card, Chip, Sheet } from './ui';
import { VictoryCard, VictoryShareActions } from './VictoryCard';

export function Celebration({ result }: { result: CompletionResult }) {
  const navigate = useNavigate();
  const state = useGame();
  const { completion, task, newBadges, levelUp, streak } = result;
  const [sparks, setSparks] = useState(0);
  const [sharing, setSharing] = useState(false);
  const [shared, setShared] = useState(completion.shared);
  const [victoryOpen, setVictoryOpen] = useState(false);
  const cat = CATEGORIES[completion.category];
  const level = levelInfo(state.economy.xp);
  const message = completion.partial
    ? PARTIAL_MESSAGES[completion.day.length % PARTIAL_MESSAGES.length]
    : CELEBRATIONS[task.text.length % CELEBRATIONS.length];

  useEffect(() => {
    let frame = 0;
    const step = () => {
      frame += 1;
      setSparks((s) => {
        const target = completion.sparks;
        if (s >= target) return target;
        return Math.min(target, s + Math.max(1, Math.ceil(target / 22)));
      });
      if (frame < 40) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }, [completion.sparks]);

  const shareToCommunity = async () => {
    setSharing(true);
    const res = await postCommunityEvent({
      deviceId: state.social.deviceId,
      displayName: state.social.hidden ? 'Anonim' : state.social.displayName,
      text: completion.note ? `${task.text} — ${completion.note}` : task.text,
      category: task.category,
      rarity: completion.rarity,
      sparks: completion.sparks,
    });
    state.markCompletionShared(completion.id);
    setShared(res.ok);
    setSharing(false);
    state.notify(res.ok ? 'Topluluk akışında paylaşıldı.' : res.message ?? 'Şu an paylaşılamadı, hareket cihazında kaldı.', res.ok ? 'success' : 'soft');
    vibrate(state.preferences.haptics, 12);
  };

  const shareExternal = async () => {
    const outcome = await shareOrCopy({
      title: 'Kutucuk',
      text: shareTextForTask(task.text),
      url: window.location.origin,
    });
    if (outcome === 'copied') state.notify('Bağlantı kopyalandı.', 'soft');
    if (outcome === 'failed') state.notify('Paylaşım açılamadı.', 'soft');
  };

  return (
    <div className="celebrate">
      {!state.preferences.reduceMotion && <Confetti />}
      <div className="celebrate__inner">
        <div className="row row--between">
          <div className="brand"><span className="brand-mark">◈</span> Kutucuk</div>
          <span className="pill pill--accent"><Sparkles size={14} /> {state.economy.sparks}</span>
        </div>

        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '30px 0 20px' }}>
          <div className={`celebrate-mark ${completion.partial ? 'celebrate-mark--soft' : ''}`} aria-hidden>
            <span className="celebrate-mark__ring" />
            {completion.partial ? <span className="celebrate-mark__emoji">🌱</span> : <Sparkles size={27} />}
          </div>
          <div className="center">
            <Chip tone="live"><Check size={12} /> {completion.partial ? 'Kısmen tamamlandı' : 'Tamamlandı'}</Chip>
          </div>
          <div className="celebrate-kicker">Bugünün küçük zaferi</div>
          <h1 className="display center-text" style={{ fontSize: '2.45rem', margin: '8px 0 8px' }}>
            {completion.partial ? 'Yarım da bir başlangıç.' : 'İşte bu.'}
          </h1>
          <p className="small muted center-text" style={{ margin: '0 auto 20px', maxWidth: 320 }}>{message}</p>

          <div className="card card--glow" style={{ padding: '20px 18px' }}>
            <div className="tiny row" style={{ gap: 6, justifyContent: 'center', color: cat.color }}>
              <span className="dot" style={{ background: cat.color }} /> {cat.name} · {formatDateTR(completion.day)}
            </div>
            <p className="task-text center-text" style={{ fontSize: '1.42rem', margin: '10px 0 16px' }}>
              “{task.text}”
            </p>
            {moodById(completion.mood) && (
              <div className="center" style={{ marginBottom: 14 }}>
                <span
                  className="mood-pill"
                  style={{
                    color: moodById(completion.mood)?.color,
                    background: moodById(completion.mood)?.soft,
                    borderColor: 'color-mix(in srgb, currentColor 35%, transparent)',
                  }}
                >
                  {moodById(completion.mood)?.emoji} {moodById(completion.mood)?.label}
                </span>
              </div>
            )}
            <div className="stats-row">
              <div className="stat">
                <div className="stat__num accent mono">+{sparks}</div>
                <div className="stat__label">kıvılcım</div>
              </div>
              <div className="stat">
                <div className="stat__num mono">+{completion.xp}</div>
                <div className="stat__label">XP</div>
              </div>
              <div className="stat">
                <div className="stat__num mono">{state.streak.current}</div>
                <div className="stat__label">günlük seri</div>
              </div>
            </div>
          </div>

          {(streak.usedFreeze || streak.reset || streak.skipped || streak.comeback) && (
            <Card tight style={{ marginTop: 10 }}>
              <div className="row" style={{ gap: 10 }}>
                <ShieldCheck size={18} color="var(--good)" />
                <div className="tiny grow">
                  {streak.usedFreeze && 'Dondurma hakkın kullanıldı, serin korundu.'}
                  {streak.skipped && 'Esnek seri modu bu haftanın iznini kullandı.'}
                  {streak.comeback && 'Aradan zaman geçti ama geri döndün. Serin yeniden başladı — bu da bir başlangıç.'}
                  {streak.reset && !streak.comeback && 'Seri yeniden başladı. Ceza yok, sadece yeni bir gün.'}
                </div>
              </div>
            </Card>
          )}

          {levelUp && (
            <Card tight style={{ marginTop: 10, borderColor: 'color-mix(in srgb, var(--accent) 30%, transparent)' }}>
              <div className="row" style={{ gap: 12 }}>
                <div className="mission__icon" style={{ background: 'color-mix(in srgb, var(--accent) 18%, transparent)' }}>
                  <Trophy size={18} color="var(--accent)" />
                </div>
                <div className="grow">
                  <div className="h3">Seviye {levelUp.to} · {level.title}</div>
                  {levelUp.rewards.map((r) => (
                    <div key={`${r.level}-${r.label}`} className="tiny">
                      {r.label}{r.sparks ? ` · +${r.sparks} kıvılcım` : ''}{r.freeze ? ` · +${r.freeze} dondurma` : ''}
                    </div>
                  ))}
                </div>
              </div>
            </Card>
          )}

          {newBadges.length > 0 && (
            <Card tight style={{ marginTop: 10 }}>
              <div className="label" style={{ marginBottom: 8 }}>Yeni rozetler</div>
              <div className="stack gap-8">
                {newBadges.map((id) => {
                  const badge = BADGE_BY_ID[id];
                  if (!badge) return null;
                  return (
                    <div key={id} className="row" style={{ gap: 10 }}>
                      <span style={{ fontSize: 22 }}>{badge.icon}</span>
                      <div>
                        <div style={{ fontSize: '0.86rem', fontWeight: 700 }}>{badge.name}</div>
                        <div className="tiny">{badge.desc}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          )}

          {completion.hasPhoto && (
            <div className="tiny center-text" style={{ marginTop: 12 }}>
              <ShieldCheck size={12} style={{ verticalAlign: -1 }} /> Fotoğrafın yalnızca bu cihazda saklandı.
            </div>
          )}
        </div>

        <div className="stack gap-8">
          <Button variant="primary" size="lg" block onClick={shareToCommunity} disabled={sharing || shared}>
            <Share2 size={17} /> {shared ? 'Toplulukta paylaşıldı' : sharing ? 'Paylaşılıyor…' : 'Anonim olarak paylaş'}
          </Button>
          <div className="row" style={{ gap: 8 }}>
            <Button
              variant="ghost"
              block
              onClick={() => {
                state.clearResult();
                navigate('/koleksiyon');
              }}
            >
              <BookOpen size={16} /> Kartpostal
            </Button>
            <Button
              variant="ghost"
              block
              onClick={() => {
                state.clearResult();
                navigate('/');
              }}
            >
              Ana ekran <ArrowRight size={16} />
            </Button>
          </div>
          <div className="row" style={{ gap: 8 }}>
            <button type="button" className="btn btn--quiet grow" onClick={shareExternal}>
              <Zap size={14} /> Dışarıda paylaş
            </button>
            <button type="button" className="btn btn--quiet grow" onClick={() => setVictoryOpen(true)}>
              <Share2 size={14} /> Zafer kartı
            </button>
          </div>
          <p className="tiny center-text" style={{ opacity: 0.7, margin: '4px 0 0' }}>
            Yarın yeni bir kutu var. Hazır olduğunda aç.
          </p>
        </div>
      </div>

      <Sheet open={victoryOpen} onClose={() => setVictoryOpen(false)} title="Bugünün küçük zaferi" eyebrow="Anonim · fotoğrafsız">
        <div className="stack gap-12">
          <VictoryCard completion={completion} />
          <VictoryShareActions completion={completion} />
          <p className="tiny" style={{ margin: 0 }}>
            Kartta yalnızca görev metni, kategori ve tarih var. Adın, fotoğrafın veya notun karta eklenmez.
          </p>
          <Button variant="quiet" block onClick={() => setVictoryOpen(false)}>Kapat</Button>
        </div>
      </Sheet>
    </div>
  );
}
