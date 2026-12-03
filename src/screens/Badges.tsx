import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, Trophy } from 'lucide-react';
import { Button, Card, Chip, Progress, ScreenHeader, Sheet, Stat } from '../components/ui';
import { BADGES, BADGE_BY_ID, type Badge } from '../data/badges';
import { formatDateTR } from '../lib/date';
import { badgeStats } from '../engine/stats';
import { useGame } from '../store/useGame';

const TIER_LABEL = { bronz: 'Bronz', gümüş: 'Gümüş', altın: 'Altın', efsane: 'Efsane' } as const;

export function BadgesScreen() {
  const navigate = useNavigate();
  const state = useGame();
  const [filter, setFilter] = useState<'tumu' | 'kazanilan' | 'kilitli'>('tumu');
  const [active, setActive] = useState<Badge | null>(null);
  const stats = badgeStats(state);
  const earned = BADGES.filter((b) => state.badges[b.id]);
  const visible = BADGES.filter((b) => {
    if (filter === 'kazanilan') return Boolean(state.badges[b.id]);
    if (filter === 'kilitli') return !state.badges[b.id];
    return true;
  });
  const grouped = ['efsane', 'altın', 'gümüş', 'bronz'].map((tier) => ({
    tier: tier as Badge['tier'],
    items: visible.filter((b) => b.tier === tier),
  }));

  return (
    <div className="screen screen--no-tabs">
      <ScreenHeader title="Rozetler" subtitle={`${earned.length} / ${BADGES.length} kazanıldı`} back={() => navigate('/profil')} />

      <Card glow style={{ padding: 18 }}>
        <div className="row" style={{ gap: 12 }}>
          <div className="mission__icon" style={{ width: 46, height: 46, fontSize: 22, background: 'color-mix(in srgb, var(--accent) 16%, transparent)' }}>
            <Trophy size={22} color="var(--accent)" />
          </div>
          <div className="grow">
            <div className="h3">Küçük şeylerin kanıtları</div>
            <div className="tiny">Her rozet bir davranışı hatırlatır, bir yarışı değil.</div>
          </div>
        </div>
        <div style={{ marginTop: 14 }}>
          <Progress value={earned.length / BADGES.length} tall />
        </div>
      </Card>

      <div className="stats-row" style={{ marginTop: 12 }}>
        <Stat value={stats.total} label="görev" />
        <Stat value={stats.distinct} label="farklı görev" />
        <Stat value={stats.longestStreak} label="seri rekoru" />
      </div>

      <div className="segmented" style={{ marginTop: 14 }} role="tablist" aria-label="Rozet filtresi">
        {[
          { id: 'tumu', label: 'Tümü' },
          { id: 'kazanilan', label: `Kazanılan ${earned.length}` },
          { id: 'kilitli', label: 'Kilitli' },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={filter === item.id}
            className={`segmented__item ${filter === item.id ? 'segmented__item--active' : ''}`}
            onClick={() => setFilter(item.id as typeof filter)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="stack gap-14" style={{ marginTop: 16 }}>
        {grouped.filter((group) => group.items.length > 0).map((group) => (
          <section key={group.tier}>
            <div className="row row--between" style={{ marginBottom: 8 }}>
              <span className="eyebrow">{TIER_LABEL[group.tier]}</span>
              <span className="tiny">{group.items.filter((b) => state.badges[b.id]).length}/{group.items.length}</span>
            </div>
            <div className="grid-3">
              {group.items.map((badge) => {
                const isEarned = Boolean(state.badges[badge.id]);
                return (
                  <button
                    key={badge.id}
                    type="button"
                    className={`badge-cell ${isEarned ? 'badge-cell--earned' : ''}`}
                    onClick={() => setActive(badge)}
                    aria-label={`${badge.name}${isEarned ? ' kazanıldı' : ' kilitli'}`}
                  >
                    {isEarned ? badge.icon : <Lock size={16} />}
                    {isEarned && <span className="badge-cell__dot" />}
                  </button>
                );
              })}
            </div>
          </section>
        ))}
      </div>

      <p className="legal center-text" style={{ marginTop: 20 }}>
        Rozetler yalnızca kendi ilerlemeni gösterir. Liderlik tablosunda kullanılmaz, satın alınamaz.
      </p>

      <Sheet open={Boolean(active)} onClose={() => setActive(null)} eyebrow={active ? TIER_LABEL[active.tier] : ''} title={active?.name}>
        {active && (
          <div className="stack gap-14" style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 54 }}>{active.icon}</div>
            <p className="small muted" style={{ margin: 0 }}>{active.desc}</p>
            {state.badges[active.id] ? (
              <Chip tone="live">Kazanıldı · {formatDateTR(state.badges[active.id].slice(0, 10), { year: true })}</Chip>
            ) : (
              <Chip>Henüz kilitli</Chip>
            )}
            <div className="card card--inset card--tight" style={{ textAlign: 'left' }}>
              <div className="tiny" style={{ marginBottom: 6 }}>Yakınlık</div>
              <Progress value={proximity(active.id, stats)} />
              <div className="tiny" style={{ marginTop: 6 }}>{proximityText(active.id, stats)}</div>
            </div>
            <Button variant="soft" block onClick={() => { setActive(null); navigate('/'); }}>Görevime git</Button>
            <p className="legal">Rozetler hiçbir zaman kaybedilmez. Serin sıfırlansa da kazandığın rozet sende kalır.</p>
          </div>
        )}
      </Sheet>

      <span className="tiny center-text" style={{ opacity: 0.45 }}>
        {BADGE_BY_ID['ilk-adim'].desc} · {earned.length ? 'yolun açık' : 'ilk adım seni bekliyor'}
      </span>
    </div>
  );
}

function proximity(id: string, s: ReturnType<typeof badgeStats>): number {
  const map: Record<string, [number, number]> = {
    'ilk-adim': [s.total, 1],
    'ilk-cesaret': [s.socialTasks, 1],
    'seri-3': [s.longestStreak, 3],
    'seri-7': [s.longestStreak, 7],
    'seri-14': [s.longestStreak, 14],
    'seri-30': [s.longestStreak, 30],
    'seri-100': [s.longestStreak, 100],
    'sosyal-kelebek': [s.socialTasks, 10],
    'sosyal-yuz': [s.socialTasks, 40],
    'gece-kusu': [s.night, 5],
    'erken-kus': [s.morning, 5],
    fotograflci: [s.photos, 20],
    fotografci: [s.photos, 20],
    'ses-kayit': [s.audios, 5],
    koleksiyoncu: [s.distinct, 50],
    arsivci: [s.distinct, 150],
    'kaos-ustasi': [s.mystery, 10],
    comert: [s.kindness, 5],
    'sessiz-bilge': [s.byCategory.zihin ?? 0, 10],
    'yeni-rota': [s.byCategory.gizem ?? 0, 20],
    bedenci: [s.byCategory.beden ?? 0, 20],
    uretici: [s.byCategory.yaraticilik ?? 0, 20],
    'bag-kuran': [s.byCategory.iliski ?? 0, 20],
    'cesur-kalp': [s.socialTasks, 50],
    'meydan-okuyan': [s.challenges, 1],
    'meydan-usta': [s.challenges, 4],
    paylasan: [s.socialShared, 5],
    'mukemmel-hafta': [s.perfectWeeks, 1],
    'kutu-bagimlisi': [s.total, 25],
    yolcu: [s.total, 100],
    'efsane-yolcu': [s.total, 365],
  };
  const [value, target] = map[id] ?? [0, 1];
  return Math.min(1, value / target);
}

function proximityText(id: string, s: ReturnType<typeof badgeStats>): string {
  const p = proximity(id, s);
  if (p >= 1) return 'Koşul tamamlandı; rozet bir sonraki görevde görünecek.';
  const map: Record<string, string> = {
    'seri-3': `${s.longestStreak}/3 gün seri`,
    'seri-7': `${s.longestStreak}/7 gün seri`,
    'seri-30': `${s.longestStreak}/30 gün seri`,
    'sosyal-kelebek': `${s.socialTasks}/10 sosyal görev`,
    'kaos-ustasi': `${s.mystery}/10 gizemli görev`,
    koleksiyoncu: `${s.distinct}/50 farklı görev`,
    fotograflci: `${s.photos}/20 fotoğraflı görev`,
    fotografci: `${s.photos}/20 fotoğraflı görev`,
    'kutu-bagimlisi': `${s.total}/25 görev`,
  };
  return map[id] ?? 'Devam et; yakında gelecek.';
}
