import { useNavigate } from 'react-router-dom';
import { Check, Crown, Gift, Heart, ShieldCheck, Sparkles } from 'lucide-react';
import { Card, Chip, ScreenHeader } from '../components/ui';

const FEATURES = [
  { icon: Gift, title: 'İkinci günlük kutu', text: 'Canın isterse aynı gün ikinci bir görev seçeneği.' },
  { icon: Sparkles, title: '3 değiştirme hakkı', text: 'Ücretsizde 1, premiumda 3 kez görev değiştir.' },
  { icon: ShieldCheck, title: 'Seri dondurma ×3', text: 'Her ay üç gün serini koru; ceza yok.' },
  { icon: Crown, title: 'Tüm temalar ve çerçeveler', text: 'Yeni temalar çıktığında otomatik açılır.' },
  { icon: Heart, title: 'Detaylı aylık rapor', text: 'Kategori, alışkanlık ve seri analizleri.' },
];

export function PremiumScreen() {
  const navigate = useNavigate();

  return (
    <div className="screen screen--no-tabs">
      <ScreenHeader title="Kutucuk+" subtitle="Destekle, daha fazla alan aç" back={() => navigate('/profil')} />

      <Card glow style={{ padding: 22, textAlign: 'center' }}>
        <div style={{ fontSize: 46 }}>👑</div>
        <h1 className="h1" style={{ marginTop: 10, fontSize: '1.9rem' }}>Daha fazla kutu,<br />daha az karar.</h1>
        <p className="small muted" style={{ marginTop: 8 }}>
          Ücretsiz sürüm asla yarım kalmaz. Premium sadece daha fazla seçenek ve daha sakin bir deneyim ekler.
        </p>
        <div className="row center" style={{ gap: 6, marginTop: 12 }}>
          <Chip tone="accent"><Sparkles size={11} /> Reklamsız</Chip>
          <Chip tone="live">İstediğin an iptal</Chip>
        </div>
      </Card>

      <div className="stack gap-8" style={{ marginTop: 14 }}>
        {FEATURES.map((feature) => (
          <Card key={feature.title} tight>
            <div className="row" style={{ gap: 12 }}>
              <div className="list-row__icon" style={{ width: 38, height: 38 }}>
                <feature.icon size={17} />
              </div>
              <div className="grow">
                <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>{feature.title}</div>
                <div className="tiny">{feature.text}</div>
              </div>
              <Check size={16} color="var(--good)" />
            </div>
          </Card>
        ))}
      </div>

      <Card tight style={{ marginTop: 16 }}>
        <div className="eyebrow">Yakında</div>
        <div className="small strong" style={{ marginTop: 4 }}>Kutucuk+ henüz satışta değil.</div>
        <p className="tiny" style={{ margin: '6px 0 0', lineHeight: 1.55 }}>
          Ödeme altyapısı ve mağaza aboneliği hazır olduğunda bu ekran gerçek fiyatlarla açılacak. Kutucuk+
          satışa çıkana kadar premium ekstralar kapalı; ücretsiz deneyim eksiksiz çalışmaya devam ediyor.
        </p>
      </Card>

      <Card tight style={{ marginTop: 16 }}>
        <div className="label" style={{ marginBottom: 8 }}>İlkeler</div>
        <div className="checklist">
          <div className="checklist__item"><Check size={13} /><span>Ücretsiz kullanıcı temel deneyimden mahrum kalmaz.</span></div>
          <div className="checklist__item"><Check size={13} /><span>Kıvılcım satın alınamaz; rekabet avantajı yok.</span></div>
          <div className="checklist__item"><Check size={13} /><span>Reklam yok, veri satışı yok.</span></div>
          <div className="checklist__item"><Check size={13} /><span>Aboneliği uygulama içinden tek dokunuşla iptal edebilirsin.</span></div>
        </div>
      </Card>

      <p className="legal center-text" style={{ marginTop: 16 }}>
        Kutucuk bir terapi aracı değildir. Zorlandığın konularda profesyonel destek alabilirsin.
      </p>
    </div>
  );
}
