import { useNavigate } from 'react-router-dom';
import { Compass, Share2, Sparkles, Wind } from 'lucide-react';
import { Button, Card, Chip, Progress, ScreenHeader, SectionTitle, Stat } from '../components/ui';
import { formatDateTR, relativeTimeTR } from '../lib/date';
import { journeyMilestones, journeyProgress } from '../engine/journey';
import { useGame } from '../store/useGame';
import { shareOrCopy } from '../lib/share';

export function JourneyScreen() {
  const navigate = useNavigate();
  const state = useGame();
  const milestones = journeyMilestones(state);
  const progress = journeyProgress(state);
  const earned = milestones.filter((m) => m.earned);
  const locked = milestones.filter((m) => !m.earned);

  return (
    <div className="screen screen--no-tabs">
      <ScreenHeader
        title="Yolculuk"
        subtitle="İlk günden bugüne"
        back={() => navigate('/profil')}
        right={<Chip tone="accent"><Compass size={11} /> {progress.earned}/{progress.total}</Chip>}
      />

      <div className="stats-row" style={{ marginBottom: 14 }}>
        <Stat value={state.completions.length} label="kartpostal" />
        <Stat value={progress.earned} label="eşik" />
        <Stat value={progress.total - progress.earned} label="sırada" />
      </div>

      <Card glow style={{ padding: 18 }}>
        <div className="row row--between">
          <div>
            <div className="eyebrow">Sıradaki eşik</div>
            <div className="h3" style={{ marginTop: 4, fontSize: '1.1rem' }}>
              {progress.next ? progress.next.title : 'Hepsi açıldı'}
            </div>
            <p className="tiny" style={{ margin: '4px 0 0' }}>
              {progress.next ? progress.next.desc : 'Yeni eşikler yeni sezonlarla gelecek.'}
            </p>
          </div>
          <span style={{ fontSize: 30 }}>{progress.next?.icon ?? '👑'}</span>
        </div>
        {progress.next && (
          <div style={{ marginTop: 12 }}>
            <div className="row row--between" style={{ marginBottom: 6 }}>
              <span className="tiny">{progress.next.current} / {progress.next.target}</span>
              <span className="tiny">%{Math.round((progress.next.current / progress.next.target) * 100)}</span>
            </div>
            <Progress value={progress.next.current / progress.next.target} />
          </div>
        )}
      </Card>

      {earned.length > 0 && (
        <section style={{ marginTop: 22 }}>
          <SectionTitle title="Açılan eşikler" />
          <div className="timeline">
            {earned.map((m) => (
              <div key={m.id} className="timeline__item timeline__item--done">
                <span className="timeline__dot">{m.icon}</span>
                <div className="grow">
                  <div className="row row--between">
                    <span className="small strong">{m.title}</span>
                    {m.at && <span className="tiny">{relativeTimeTR(m.at)}</span>}
                  </div>
                  <div className="tiny">{m.desc}</div>
                  {m.at && <div className="tiny" style={{ opacity: 0.7 }}>{formatDateTR(m.at.slice(0, 10), { year: true })}</div>}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {locked.length > 0 && (
        <section style={{ marginTop: 22 }}>
          <SectionTitle title="Yolda" />
          <div className="timeline timeline--muted">
            {locked.map((m) => (
              <div key={m.id} className="timeline__item">
                <span className="timeline__dot">{m.icon}</span>
                <div className="grow">
                  <div className="row row--between">
                    <span className="small strong">{m.title}</span>
                    <span className="tiny">{m.current}/{m.target}</span>
                  </div>
                  <div className="tiny">{m.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <Card tight style={{ marginTop: 18 }}>
        <div className="row" style={{ gap: 10 }}>
          <Sparkles size={16} color="var(--accent)" />
          <div className="tiny grow">Eşikler geriye dönük hesaplanır: uygulamayı yeni kursan bile geçmiş görevlerin sayılır.</div>
        </div>
        <div className="row" style={{ gap: 8, marginTop: 12 }}>
          <Button variant="soft" block onClick={() => navigate('/nefes')}><Wind size={15} /> Nefes molası</Button>
          <Button variant="soft" block onClick={() => navigate('/analiz')}>Analiz</Button>
        </div>
        <Button
          variant="ghost"
          block
          style={{ marginTop: 8 }}
          onClick={async () => {
            const outcome = await shareOrCopy({
              title: 'Kutucuk yolculuğum',
              text: `${progress.earned}/${progress.total} eşik açtım, ${state.completions.length} küçük adım attım. Sen de kendi kutunu aç.`,
              url: window.location.origin,
            });
            state.notify(outcome === 'copied' ? 'Metin kopyalandı.' : outcome === 'share' ? 'Paylaşım açıldı.' : 'Paylaşılamadı.', 'soft');
          }}
        >
          <Share2 size={15} /> Yolculuğumu paylaş
        </Button>
      </Card>
    </div>
  );
}
