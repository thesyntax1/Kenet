import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, BookOpen, Flame, Sparkles } from 'lucide-react';
import { Button, Card, Chip, ScreenHeader, SectionTitle } from '../components/ui';
import { usePhoto } from '../components/Postcard';
import { lanternDate, lanternMemory, lanternMeta } from '../engine/lantern';
import { moodById } from '../data/moods';
import { dayKey, formatDateTR } from '../lib/date';
import { useGame } from '../store/useGame';
import type { Completion } from '../types';

function MemoryPhoto({ completion }: { completion: Completion }) {
  const photo = usePhoto(completion);
  if (!photo) return null;
  return <div className="lantern-photo" role="img" aria-label="Anıya ait fotoğraf" style={{ backgroundImage: `url(${photo})` }} />;
}

export function LanternScreen() {
  const navigate = useNavigate();
  const state = useGame();
  const today = dayKey();
  const memory = useMemo(() => lanternMemory(state), [state]);
  const litToday = (state.lanternNights ?? []).includes(today);
  const [revealed, setRevealed] = useState(litToday);

  const light = () => {
    const outcome = state.lightLantern();
    if (outcome.ok) setRevealed(true);
    state.notify(outcome.message, outcome.ok ? 'success' : 'soft');
  };

  return (
    <div className="screen screen--no-tabs lantern-screen">
      <ScreenHeader
        title="Anı Feneri"
        subtitle="Geçmişten küçük bir ışık"
        back={() => navigate('/')}
        right={<Chip tone={litToday ? 'accent' : 'soft'}>{litToday ? `${(state.lanternNights ?? []).length} gece` : 'kapalı'}</Chip>}
      />

      <Card glow className="lantern-hero">
        <div className={`lantern ${revealed ? 'is-lit' : ''}`} aria-hidden>
          <span className="lantern__handle" />
          <span className="lantern__glow" />
          <span className="lantern__body"><Flame className="lantern__flame" size={26} /></span>
        </div>

        {!memory ? (
          <>
            <div className="eyebrow">bu gece</div>
            <h2 className="h2" style={{ margin: '3px 0 6px' }}>Fener henüz boş.</h2>
            <p className="small muted" style={{ margin: '0 auto', maxWidth: 300 }}>
              Bir hafta önce yazdığın bir not ya da notlu bir görev birikince burada parlar. Bugün küçük bir şey yaz; yarın fener onu hatırlar.
            </p>
            <Button variant="soft" style={{ marginTop: 14 }} onClick={() => navigate('/gunluk')}>
              <BookOpen size={15} /> Bugünü yaz
            </Button>
          </>
        ) : !revealed ? (
          <>
            <div className="eyebrow">bu gece</div>
            <h2 className="h2" style={{ margin: '3px 0 6px' }}>Fenerde bir anı var.</h2>
            <p className="small muted" style={{ margin: '0 auto', maxWidth: 300 }}>
              Eski bir günden seçilmiş küçük bir an. Yakınca yalnızca sana görünür.
            </p>
            <Button variant="primary" style={{ marginTop: 14 }} onClick={light}>
              <Sparkles size={15} /> Feneri yak · +5
            </Button>
          </>
        ) : (
          <>
            <div className="eyebrow">bu gece yandı</div>
            <h2 className="h2" style={{ margin: '3px 0 6px' }}>Işık geldi.</h2>
            <p className="small muted" style={{ margin: '0 auto', maxWidth: 300 }}>
              {memory.relative} bir an geri geldi. Aşağıda seni bekliyor.
            </p>
            <div className="tiny" style={{ marginTop: 12 }}>
              <Chip tone="soft"><Sparkles size={11} /> +5 kıvılcım · yarın yeni bir anı</Chip>
            </div>
          </>
        )}
      </Card>

      {revealed && memory ? (
        <>
          <SectionTitle title="Bu geceki anı" action={<span className="tiny">{lanternMeta(memory)}</span>} />
          <Card className={`lantern-memory lantern-memory--${memory.kind}`}>
            <div className="row row--between" style={{ alignItems: 'flex-start', gap: 10 }}>
              <div>
                <div className="eyebrow">{memory.relative} · {lanternDate(memory)}</div>
                <h2 className="lantern-memory__title">{memory.title}</h2>
              </div>
              <span className="lantern-memory__mark" aria-hidden><Flame size={16} /></span>
            </div>
            {memory.hasPhoto && memory.completion ? <MemoryPhoto completion={memory.completion} /> : null}
            {memory.body ? <p className="lantern-memory__body">“{memory.body}”</p> : null}
            <div className="lantern-memory__meta">
              <Chip tone="soft">{lanternMeta(memory)}</Chip>
              {memory.mood ? <Chip tone="soft">{moodById(memory.mood)?.label ?? 'Duygu'}</Chip> : null}
              <span className="tiny">{formatDateTR(memory.day, { weekday: true })}</span>
            </div>
          </Card>

          <div className="row" style={{ gap: 8, marginTop: 12 }}>
            <Button variant="soft" onClick={() => navigate('/anilar')}>
              Anılarda gez <ArrowRight size={13} />
            </Button>
            <Button variant="quiet" onClick={() => navigate('/gunluk')}>
              Bugünü yaz
            </Button>
          </div>
        </>
      ) : null}

      <Card className="lantern-note">
        <p className="tiny" style={{ margin: 0 }}>
          Fener son yedi günden daha eski notlarına, notlu görevlerine ve açtığın zaman kapsüllerine bakar.
          Her gece bir anı seçer; beğenmezsen yarın başka bir anı gelir. Hiçbir anı paylaşılmaz, hiçbir yere
          gönderilmez.
        </p>
      </Card>
    </div>
  );
}
