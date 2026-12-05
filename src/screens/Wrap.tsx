import { useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, BookOpen, Download, Share2, Sparkles } from 'lucide-react';
import { Button, Card, Chip, ScreenHeader } from '../components/ui';
import { CATEGORIES, CATEGORY_ORDER } from '../data/tasks';
import { MOODS, moodById } from '../data/moods';
import { formatDateTR } from '../lib/date';
import { SITE_HOST } from '../lib/appInfo';
import { nativeShare } from '../lib/native';
import { shareOrCopy } from '../lib/share';
import { yearlyWrap } from '../engine/stats';
import { useGame } from '../store/useGame';

const TOTAL_SLIDES = 7;

export function WrapScreen() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const state = useGame();
  const currentYear = new Date().getFullYear();
  const requested = Number(params.get('yil'));
  const years = useMemo(() => {
    const set = new Set(state.completions.map((c) => Number(c.day.slice(0, 4))));
    set.add(currentYear);
    return [...set].filter((y) => Number.isFinite(y) && y > 2000).sort((a, b) => b - a);
  }, [state.completions, currentYear]);
  const year = years.includes(requested) ? requested : years[0] ?? currentYear;
  const wrap = useMemo(() => yearlyWrap(state, year), [state, year]);
  const [slide, setSlide] = useState(0);
  const [busy, setBusy] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const maxMonth = Math.max(1, ...wrap.months.map((m) => m.count));
  const maxCat = Math.max(1, ...CATEGORY_ORDER.map((id) => wrap.byCategory[id] ?? 0));
  const moodTotal = Object.values(wrap.moods).reduce((sum, n) => sum + (n ?? 0), 0);

  const share = async () => {
    setBusy(true);
    try {
      const blob = await renderCard(wrap);
      const fileName = `kutucuk-${wrap.year}-ozet.png`;
      if (blob) {
        const file = new File([blob], fileName, { type: 'image/png' });
        const nav = navigator as Navigator & { canShare?: (data: { files: File[] }) => boolean };
        if (nav.canShare?.({ files: [file] }) && nav.share) {
          await nav.share({
            files: [file],
            title: `Kutucuk ${wrap.year}`,
            text: wrap.oneLine,
          });
          setBusy(false);
          return;
        }
        const url = URL.createObjectURL(blob);
        const shared = await nativeShare({ title: `Kutucuk ${wrap.year}`, text: wrap.oneLine, url });
        if (!shared) {
          const anchor = document.createElement('a');
          anchor.href = url;
          anchor.download = fileName;
          anchor.click();
          state.notify('Yıllık kartın indirildi.', 'success');
        }
        setTimeout(() => URL.revokeObjectURL(url), 4000);
        setBusy(false);
        return;
      }
    } catch {
      /* paylaşım iptal edilmiş olabilir */
    }
    const outcome = await shareOrCopy({
      title: `Kutucuk ${wrap.year}`,
      text: `${wrap.oneLine} #Kutucuk`,
      url: window.location.origin,
    });
    state.notify(outcome === 'failed' ? 'Paylaşım açılamadı.' : 'Paylaşıldı.', 'soft');
    setBusy(false);
  };

  const next = () => setSlide((s) => Math.min(TOTAL_SLIDES - 1, s + 1));
  const prev = () => setSlide((s) => Math.max(0, s - 1));

  return (
    <div className="screen screen--no-tabs wrap">
      <ScreenHeader
        title={`${wrap.year} özeti`}
        subtitle="Küçük şeylerin birikimi"
        back={() => navigate('/profil')}
        right={
          years.length > 1 ? (
            <select
              className="wrap__year"
              value={year}
              onChange={(e) => {
                setParams({ yil: e.target.value });
                setSlide(0);
              }}
              aria-label="Yıl seç"
            >
              {years.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          ) : (
            <Chip tone="accent"><Sparkles size={11} /> {wrap.total} küçük cesaret</Chip>
          )
        }
      />

      <div className="wrap__track" aria-live="polite">
        {slide === 0 && (
          <section className="wrap__slide wrap__slide--cover">
            <div className="eyebrow">Yıllık hikâye</div>
            <h1 className="display" style={{ fontSize: '3rem', margin: '10px 0 4px' }}>{wrap.year}</h1>
            <p className="small muted" style={{ maxWidth: 300, margin: '0 auto 20px' }}>{wrap.oneLine}</p>
            <div className="wrap__big">
              <span className="wrap__big-num">{wrap.total}</span>
              <span className="wrap__big-label">küçük cesaret</span>
            </div>
            {wrap.change !== null && (
              <div className="wrap__compare">
                <strong>{wrap.change >= 0 ? '+' : ''}{wrap.change}%</strong>
                <span>{wrap.year - 1} yılına göre · {wrap.previousTotal} kartpostal</span>
              </div>
            )}
            <div className="wrap__mini-stats">
              <div><strong>{wrap.activeDays}</strong><span>aktif gün</span></div>
              <div><strong>{wrap.longestStreak}</strong><span>en uzun seri</span></div>
              <div><strong>{wrap.distinctTasks}</strong><span>farklı görev</span></div>
            </div>
            <p className="tiny" style={{ marginTop: 18 }}>
              {wrap.firstDay ? `${formatDateTR(wrap.firstDay, { year: true })} ile başladı` : 'Henüz başlamadı'}
              {wrap.lastDay ? ` · son kartpostal ${formatDateTR(wrap.lastDay, { year: true })}` : ''}
            </p>
          </section>
        )}

        {slide === 1 && (
          <section className="wrap__slide">
            <div className="eyebrow">Nereye gittin</div>
            <h2 className="h1" style={{ margin: '6px 0 16px' }}>Cesaretin dağılımı</h2>
            <div className="stack gap-10">
              {CATEGORY_ORDER.map((id) => {
                const count = wrap.byCategory[id] ?? 0;
                return (
                  <div key={id} className="wrap__bar-row">
                    <span className="wrap__bar-label">
                      <span className="dot" style={{ background: CATEGORIES[id].color }} /> {CATEGORIES[id].name}
                    </span>
                    <span className="wrap__bar" aria-hidden="true">
                      <span
                        className="wrap__bar-fill"
                        style={{ width: `${Math.max(count ? 4 : 0, (count / maxCat) * 100)}%`, background: CATEGORIES[id].color }}
                      />
                    </span>
                    <strong className="mono">{count}</strong>
                  </div>
                );
              })}
            </div>
            {wrap.topCategory && (
              <Card tight style={{ marginTop: 18 }}>
                <div className="tiny">
                  Yılın en çok işlediğin alan: <strong>{CATEGORIES[wrap.topCategory].name}</strong>. Bu, kim olduğunun bir
                  parçası; ama tek parçası değil.
                </div>
              </Card>
            )}
          </section>
        )}

        {slide === 2 && (
          <section className="wrap__slide">
            <div className="eyebrow">Aylar</div>
            <h2 className="h1" style={{ margin: '6px 0 14px' }}>Bir yılın ritmi</h2>
            <div className="wrap__months">
              {wrap.months.map((m) => (
                <div key={m.month} className="wrap__month">
                  <span className="wrap__month-bar" aria-hidden="true">
                    <span style={{ height: `${Math.max(m.count ? 6 : 2, (m.count / maxMonth) * 100)}%` }} />
                  </span>
                  <span className="wrap__month-count mono">{m.count || ''}</span>
                  <span className="wrap__month-label">{m.label.slice(0, 3)}</span>
                </div>
              ))}
            </div>
            {wrap.bestMonth ? (
              <p className="small muted" style={{ marginTop: 16 }}>
                En yoğun ayın <strong>{wrap.bestMonth.label}</strong> ({wrap.bestMonth.count} kartpostal).{' '}
                {wrap.activeWeeks ? `${wrap.activeWeeks} haftada kutu açtın.` : ''}
              </p>
            ) : (
              <p className="small muted" style={{ marginTop: 16 }}>Bu yıl için henüz bir ay kaydı yok.</p>
            )}
          </section>
        )}

        {slide === 3 && (
          <section className="wrap__slide">
            <div className="eyebrow">Senin kelimelerin</div>
            <h2 className="h1" style={{ margin: '6px 0 14px' }}>Yılın üç kelimesi</h2>
            {wrap.topWords.length === 0 ? (
              <p className="small muted">
                Bu yıl not ya da günlük yazmamışsın. Bir cümle bile yeter; kelimelerin burada birikir.
              </p>
            ) : (
              <>
                <div className="wrap__words">
                  {wrap.topWords.map((item, index) => (
                    <div key={item.word} className={`wrap__word wrap__word--${index + 1}`}>
                      <strong>{item.word}</strong>
                      <span>{item.count} kez</span>
                    </div>
                  ))}
                </div>
                <Card tight style={{ marginTop: 18 }}>
                  <div className="tiny">
                    Bu kelimeler yalnızca cihazındaki {wrap.notes} not ve {wrap.journalEntries} günlük yazısından çıkarıldı.
                    Hiçbiri sunucuya gitmedi.
                  </div>
                </Card>
              </>
            )}
            <p className="tiny" style={{ marginTop: 14, opacity: 0.8 }}>
              {wrap.notes + wrap.journalEntries > 0
                ? `${wrap.notes + wrap.journalEntries} yazıda en çok tekrar ettiğin kelimeler.`
                : 'Kelime analizi için tek bir not yeterli.'}
            </p>
          </section>
        )}

        {slide === 4 && (
          <section className="wrap__slide">
            <div className="eyebrow">Nasıl hissettin</div>
            <h2 className="h1" style={{ margin: '6px 0 14px' }}>Duyguların izi</h2>
            {moodTotal === 0 ? (
              <p className="small muted">
                Bu yıl duygu etiketi işaretlememişsin. Görev sonrası “nasıl hissettin?” sorusu, önerileri sana daha da
                yaklaştırır.
              </p>
            ) : (
              <>
                <div className="stack gap-10">
                  {MOODS.map((mood) => {
                    const count = wrap.moods[mood.id] ?? 0;
                    if (!count) return null;
                    return (
                      <div key={mood.id} className="wrap__bar-row">
                        <span className="wrap__bar-label">{mood.emoji} {mood.label}</span>
                        <span className="wrap__bar" aria-hidden="true">
                          <span
                            className="wrap__bar-fill"
                            style={{ width: `${Math.max(4, (count / moodTotal) * 100)}%`, background: mood.color }}
                          />
                        </span>
                        <strong className="mono">{count}</strong>
                      </div>
                    );
                  })}
                </div>
                <Card tight style={{ marginTop: 18 }}>
                  <div className="tiny">
                    Ortalama his puanın <strong>{wrap.moodAverage ?? '—'}/5</strong>
                    {wrap.topMood ? ` · en sık: ${moodById(wrap.topMood)?.label}` : ''}.
                  </div>
                </Card>
              </>
            )}
          </section>
        )}

        {slide === 5 && (
          <section className="wrap__slide">
            <div className="eyebrow">Küçük anlar</div>
            <h2 className="h1" style={{ margin: '6px 0 14px' }}>Aklında kalanlar</h2>
            <div className="wrap__memories">
              <div className="wrap__memory">
                <span>🖼️</span>
                <strong>{wrap.photos}</strong>
                <span>fotoğraflı an</span>
              </div>
              <div className="wrap__memory">
                <span>✍️</span>
                <strong>{wrap.notes}</strong>
                <span>not</span>
              </div>
              <div className="wrap__memory">
                <span>🏅</span>
                <strong>{wrap.badges}</strong>
                <span>rozet</span>
              </div>
              <div className="wrap__memory">
                <span>🤝</span>
                <strong>{wrap.challenges}</strong>
                <span>topluluk hedefi</span>
              </div>
              <div className="wrap__memory">
                <span>🪶</span>
                <strong>{wrap.journalEntries}</strong>
                <span>günlük yazısı</span>
              </div>
            </div>
            {wrap.favoriteTask && (
              <Card tight style={{ marginTop: 16 }}>
                <div className="label" style={{ marginBottom: 4 }}>En çok tekrarladığın davet</div>
                <p className="small" style={{ margin: 0 }}>“{wrap.favoriteTask}”</p>
              </Card>
            )}
            <p className="tiny" style={{ marginTop: 14, opacity: 0.8 }}>
              {wrap.sparks} kıvılcım · {wrap.xp} XP · {wrap.favoritesCount} favori kartpostal
            </p>
          </section>
        )}

        {slide === 6 && (
          <section className="wrap__slide wrap__slide--final">
            <div className="eyebrow">Kapanış</div>
            <h2 className="h1" style={{ margin: '6px 0 10px' }}>{wrap.year} senin için neydi?</h2>
            <p className="small muted" style={{ maxWidth: 320, margin: '0 auto 18px' }}>{wrap.oneLine}</p>
            <div className="wrap__final-grid">
              <div><strong>{wrap.total}</strong><span>küçük cesaret</span></div>
              <div><strong>{wrap.activeDays}</strong><span>gün</span></div>
              <div><strong>{wrap.longestStreak}</strong><span>en uzun seri</span></div>
              <div><strong>{wrap.topWords[0]?.word ?? '—'}</strong><span>yılın kelimesi</span></div>
            </div>
            {wrap.previousTotal > 0 && (
              <Card tight style={{ marginTop: 16 }}>
                <div className="tiny">
                  {wrap.year - 1} yılında {wrap.previousTotal}, bu yıl {wrap.total} küçük cesaret.
                  {wrap.change !== null
                    ? ` ${wrap.change >= 0 ? 'Daha fazla' : 'Daha az'} görünse de önemli olan durmamış olman.`
                    : ''}
                </div>
              </Card>
            )}
            <Button variant="soft" block style={{ marginTop: 14 }} onClick={() => navigate(`/kitap?yil=${wrap.year}`)}>
              <BookOpen size={16} /> Kutu Kitabımı aç
            </Button>
            <div className="wrap__final-note">
              <Sparkles size={14} />
              <span>Bu hikâye cihazında kaldı. Paylaşmak istersen yalnızca kartı sen seçersin.</span>
            </div>
          </section>
        )}
      </div>

      <div className="wrap__dots" aria-hidden="true">
        {Array.from({ length: TOTAL_SLIDES }).map((_, index) => (
          <button
            key={index}
            type="button"
            className={`wrap__dot ${index === slide ? 'wrap__dot--on' : ''}`}
            onClick={() => setSlide(index)}
            tabIndex={-1}
          />
        ))}
      </div>

      <div className="wrap__controls">
        <Button variant="ghost" onClick={prev} disabled={slide === 0} aria-label="Önceki">
          <ArrowLeft size={17} />
        </Button>
        {slide < TOTAL_SLIDES - 1 ? (
          <Button variant="primary" block onClick={next}>
            Devam <ArrowRight size={17} />
          </Button>
        ) : (
          <Button variant="primary" block onClick={share} disabled={busy}>
            <Share2 size={17} /> {busy ? 'Hazırlanıyor…' : 'Yıllık kartı paylaş'}
          </Button>
        )}
        <Button variant="ghost" onClick={() => setSlide(TOTAL_SLIDES - 1)} aria-label="Sona git">
          <Download size={17} />
        </Button>
      </div>

      <p className="legal" style={{ marginTop: 12 }}>
        Bu özet yalnızca cihazındaki verilerden üretilir. Kimseyle paylaşılmaz; paylaş dersen görseli sen seçersin.
      </p>

      <canvas ref={canvasRef} width={1080} height={1350} style={{ display: 'none' }} />
    </div>
  );
}

/** 1080×1350 paylaşım kartı. Tüm metinler cihazda üretilir. */
async function renderCard(wrap: ReturnType<typeof yearlyWrap>): Promise<Blob | null> {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#08070d';
  ctx.fillRect(0, 0, 1080, 1350);

  const glow = ctx.createRadialGradient(540, 360, 40, 540, 360, 660);
  glow.addColorStop(0, 'rgba(245,185,66,0.20)');
  glow.addColorStop(0.55, 'rgba(233,130,75,0.06)');
  glow.addColorStop(1, 'rgba(8,7,13,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 1080, 900);

  ctx.fillStyle = '#f5b942';
  ctx.font = '600 30px Georgia, serif';
  ctx.fillText('KUTUCUK', 90, 130);

  ctx.fillStyle = '#a9a3b8';
  ctx.font = '400 28px Arial, sans-serif';
  ctx.fillText('YILLIK HİKÂYE', 90, 176);

  ctx.fillStyle = '#f4f1ea';
  ctx.font = '700 150px Georgia, serif';
  ctx.fillText(String(wrap.year), 86, 330);

  ctx.fillStyle = '#f5b942';
  ctx.font = '700 190px Georgia, serif';
  ctx.fillText(String(wrap.total), 86, 540);
  ctx.fillStyle = '#a9a3b8';
  ctx.font = '400 34px Arial, sans-serif';
  ctx.fillText('küçük cesaret', 300, 540);

  ctx.fillStyle = '#EDE7DC';
  ctx.font = '400 34px Georgia, serif';
  wrapText(ctx, wrap.oneLine, 90, 620, 880, 46, 2);

  const rows: [string, string][] = [
    ['Aktif gün', String(wrap.activeDays)],
    ['En uzun seri', `${wrap.longestStreak} gün`],
    ['Farklı görev', String(wrap.distinctTasks)],
    ['Yılın kelimesi', wrap.topWords[0]?.word ?? '—'],
  ];
  rows.forEach(([label, value], index) => {
    const x = 90 + (index % 2) * 460;
    const y = 780 + Math.floor(index / 2) * 120;
    ctx.fillStyle = '#8d8697';
    ctx.font = '400 24px Arial, sans-serif';
    ctx.fillText(label.toUpperCase(), x, y);
    ctx.fillStyle = '#f4f1ea';
    ctx.font = '700 48px Arial, sans-serif';
    ctx.fillText(value, x, y + 52);
  });

  const top = wrap.topCategory;
  if (top) {
    const count = wrap.byCategory[top] ?? 0;
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.beginPath();
    ctx.roundRect(90, 1050, 900, 130, 24);
    ctx.fill();
    ctx.fillStyle = '#f5b942';
    ctx.font = '600 26px Arial, sans-serif';
    ctx.fillText('YILIN ALANI', 120, 1096);
    ctx.fillStyle = '#f4f1ea';
    ctx.font = '700 38px Georgia, serif';
    ctx.fillText(`${CATEGORIES[top].name} · ${count}`, 120, 1148);
  }

  ctx.fillStyle = '#6d6779';
  ctx.font = '400 24px Arial, sans-serif';
  ctx.fillText(
    wrap.change !== null ? `${wrap.change >= 0 ? '+' : ''}${wrap.change}% · ${wrap.year - 1} yılına göre` : 'her gün küçük bir cesaret',
    90,
    1250,
  );
  ctx.fillText(SITE_HOST, 90, 1290);

  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png', 0.95);
  });
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxWidth: number, lineHeight: number, maxLines: number) {
  const words = text.split(' ');
  let line = '';
  let lines = 0;
  for (let i = 0; i < words.length; i += 1) {
    const test = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, y + lines * lineHeight);
      lines += 1;
      line = words[i];
      if (lines === maxLines - 1) {
        line = `${line}…`;
        break;
      }
    } else {
      line = test;
    }
  }
  if (line && lines < maxLines) ctx.fillText(line, x, y + lines * lineHeight);
}
