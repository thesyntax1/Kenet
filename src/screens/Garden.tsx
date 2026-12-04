import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Sprout } from 'lucide-react';
import { Button, Card, Chip, Progress, ScreenHeader, SectionTitle, Stat } from '../components/ui';
import { CATEGORIES } from '../data/tasks';
import { gardenStageLabel, gardenState, type GardenPlant } from '../engine/garden';
import { useGame } from '../store/useGame';
import type { CategoryId } from '../types';

const STAGE_HINTS = ['Henüz bir görev yok', 'İlk filiz', 'Yapraklar açılıyor', 'Tomurcuk hazır', 'Çiçek açtı'];

export function GardenScreen() {
  const navigate = useNavigate();
  const state = useGame();
  const garden = useMemo(() => gardenState(state.completions), [state.completions]);
  const [selected, setSelected] = useState<CategoryId | null>(null);
  const selectedPlant = garden.plants.find((plant) => plant.category === selected) ?? null;

  return (
    <div className="screen screen--no-tabs garden-screen">
      <ScreenHeader
        title="Küçük Bahçe"
        subtitle="Son otuz günün izi"
        back={() => navigate('/')}
        right={<Chip tone="soft">{garden.label}</Chip>}
      />

      <Card glow className="garden-hero">
        <GardenPlot plants={garden.plants} streak={state.streak.current} label={garden.label} />
        <div className="garden-legend">
          {garden.plants.map((plant) => (
            <span key={plant.category} className="garden-legend__item">
              <span className="dot" style={{ background: CATEGORIES[plant.category].color }} />
              {CATEGORIES[plant.category].short}
            </span>
          ))}
        </div>
      </Card>

      <div className="stats-row">
        <Stat value={garden.total} label="görev" />
        <Stat value={`${garden.activeCategories}/6`} label="bitki" />
        <Stat value={garden.blooms} label="çiçek" />
      </div>

      <Card className="garden-note">
        <Sprout size={18} color="var(--good)" />
        <div>
          <div className="small strong">Bahçe bir yarış değil.</div>
          <p className="tiny" style={{ margin: '3px 0 0' }}>
            Her görev toprağa bir damla. Bir gün sulamazsan bahçe küsmüyor; toprak yine orada. Çiçek için
            son otuz günde aynı kategoride on görev yeter.
          </p>
        </div>
      </Card>

      {selectedPlant && (
        <Card className="garden-selected" style={{ borderColor: `${CATEGORIES[selectedPlant.category].color}55` }}>
          <div className="row row--between">
            <div>
              <div className="eyebrow">Seçili bitki</div>
              <h2 className="h2" style={{ margin: '3px 0 0' }}>{CATEGORIES[selectedPlant.category].name}</h2>
            </div>
            <Chip tone="soft">{gardenStageLabel(selectedPlant.stage)}</Chip>
          </div>
          <p className="small muted" style={{ margin: '8px 0 10px' }}>
            {selectedPlant.count} görev · {STAGE_HINTS[selectedPlant.stage]}
          </p>
          <Progress value={selectedPlant.count / 10} />
          <p className="tiny" style={{ margin: '7px 0 0' }}>
            {selectedPlant.stage < 4
              ? `Çiçek için ${Math.max(0, 10 - selectedPlant.count)} görev daha.`
              : 'Bu bitki çiçek açtı; şimdi başka bir yöne su verebilirsin.'}
          </p>
          <Button variant="quiet" block style={{ marginTop: 8 }} onClick={() => setSelected(null)}>Kapat</Button>
        </Card>
      )}

      <SectionTitle title="Bitkiler" action={<span className="tiny">son 30 gün</span>} />
      <div className="garden-list">
        {garden.plants.map((plant) => {
          const meta = CATEGORIES[plant.category];
          return (
            <button
              key={plant.category}
              type="button"
              className={`garden-row ${selected === plant.category ? 'garden-row--selected' : ''}`}
              onClick={() => setSelected(plant.category)}
            >
              <span className="garden-row__swatch" style={{ background: meta.color, opacity: plant.count ? 1 : 0.25 }} aria-hidden />
              <span className="grow" style={{ minWidth: 0, textAlign: 'left' }}>
                <span className="garden-row__title">{meta.name}</span>
                <span className="tiny">{gardenStageLabel(plant.stage)} · {plant.count} görev</span>
              </span>
              <span className="garden-row__count">{plant.count}</span>
            </button>
          );
        })}
      </div>

      <Card className="garden-cta">
        <div className="small strong">Bahçeye yeni bir tohum</div>
        <p className="tiny" style={{ margin: '4px 0 10px' }}>
          Bugünün kutusundan gelen görev, hangi kategoriye su vereceğini seçer. Küçük bir adım yeter.
        </p>
        <Button variant="primary" block onClick={() => navigate('/')}>
          Bugünün kutusuna dön <ArrowRight size={15} />
        </Button>
      </Card>
    </div>
  );
}

function GardenPlot({ plants, streak, label }: { plants: GardenPlant[]; streak: number; label: string }) {
  return (
    <div className="garden-plot">
      <svg viewBox="0 0 360 200" role="img" aria-label={`Küçük bahçe: ${label}. ${plants.map((plant) => `${CATEGORIES[plant.category].name} ${gardenStageLabel(plant.stage)}`).join(', ')}.`}>
        <defs>
          <linearGradient id="garden-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="rgba(233,183,107,0.10)" />
            <stop offset="70%" stopColor="rgba(255,246,232,0.02)" />
            <stop offset="100%" stopColor="rgba(0,0,0,0)" />
          </linearGradient>
          <linearGradient id="garden-soil" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#4a3524" />
            <stop offset="100%" stopColor="#2a1d13" />
          </linearGradient>
        </defs>
        <rect x="0" y="0" width="360" height="160" fill="url(#garden-sky)" />
        <circle cx="314" cy="38" r="18" fill="rgba(233,183,107,0.25)" />
        <circle cx="314" cy="38" r="9" fill="rgba(233,183,107,0.65)" opacity={0.35 + Math.min(0.6, streak / 30)} />
        <path d="M0 162 Q180 146 360 162 L360 200 L0 200 Z" fill="url(#garden-soil)" />
        {plants.map((plant, index) => (
          <Plant key={plant.category} plant={plant} x={34 + index * 58} />
        ))}
      </svg>
    </div>
  );
}

function Plant({ plant, x }: { plant: GardenPlant; x: number }) {
  const meta = CATEGORIES[plant.category];
  const height = plant.stage === 0 ? 0 : 16 + plant.stage * 14 + Math.min(12, plant.count);
  const base = 158;
  const top = base - height;
  const leaves = plant.stage >= 2;
  const bud = plant.stage === 3;
  const bloom = plant.stage === 4;
  return (
    <g transform={`translate(${x} ${base})`}>
      {plant.stage === 0 && <ellipse cx="0" cy="-4" rx="4" ry="2.4" fill="rgba(255,246,232,.18)" />}
      {plant.stage > 0 && (
        <>
          <path d={`M0 0 C -2 -${height * 0.45} 3 -${height * 0.7} 0 -${height}`} stroke={meta.color} strokeWidth="2.2" fill="none" strokeLinecap="round" />
          {leaves && (
            <>
              <ellipse cx="-7" cy={top + height * 0.42} rx="8" ry="3.4" fill={meta.color} opacity="0.55" transform={`rotate(-24 ${-7} ${top + height * 0.42})`} />
              <ellipse cx="7" cy={top + height * 0.62} rx="8" ry="3.4" fill={meta.color} opacity="0.4" transform={`rotate(24 ${7} ${top + height * 0.62})`} />
            </>
          )}
          {bud && <circle cx="0" cy={top - 2} r="4.6" fill={meta.color} opacity="0.7" />}
          {bloom && (
            <>
              {[0, 72, 144, 216, 288].map((angle) => (
                <ellipse
                  key={angle}
                  cx="0"
                  cy={top - 9}
                  rx="4.2"
                  ry="7"
                  fill={meta.color}
                  opacity="0.72"
                  transform={`rotate(${angle} 0 ${top - 3})`}
                />
              ))}
              <circle cx="0" cy={top - 3} r="3.2" fill="rgba(255,246,232,.85)" />
            </>
          )}
        </>
      )}
    </g>
  );
}
