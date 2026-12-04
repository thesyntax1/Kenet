import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Download, Share2, Sparkles, TrendingUp } from 'lucide-react';
import { Button, Card, Chip, Progress, ScreenHeader, Segmented, Stat } from '../components/ui';
import { CATEGORIES, CATEGORY_ORDER } from '../data/tasks';
import { THEME_BY_ID } from '../data/boxes';
import { MOODS, moodSentence } from '../data/moods';
import { Heatmap } from '../components/Heatmap';
import { dayKey, formatDateTR, monthLabel, weekdayTR, weekStartKey } from '../lib/date';
import { shareOrCopy } from '../lib/share';
import { categorySentence, countByCategory, moodAverage, moodCounts, weeklyReport } from '../engine/stats';
import { useGame } from '../store/useGame';

type Mode = 'hafta' | 'ay';

export function SummaryScreen() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const state = useGame();
  const initialMode: Mode = params.get('donem') === 'ay' ? 'ay' : 'hafta';
  const [mode, setMode] = useState<Mode>(initialMode);
  const [image, setImage] = useState<string | null>(null);
  const theme = state.inventory.equipped.theme;
  const accent = THEME_BY_ID[theme]?.accent ?? '#F5B942';

  useEffect(() => {
    const next: Mode = params.get('donem') === 'ay' ? 'ay' : 'hafta';
    setMode(next);
  }, [params]);

  const changeMode = (next: Mode) => {
    setMode(next);
    setParams(next === 'ay' ? { donem: 'ay' } : {}, { replace: true });
  };

  const report = useMemo(() => {
    const now = new Date();
    if (mode === 'hafta') {
      const week = weeklyReport(state.completions, now);
      return {
        title: 'Haftalık Kutu Raporu',
        range: `${formatDateTR(week.weekKey)} – ${formatDateTR(week.days[6].key)}`,
        total: week.total,
        sparks: week.sparks,
        activeDays: week.activeDays,
        days: week.days.map((d) => ({ key: d.key, count: d.count })),
        byCategory: week.byCategory,
        bestDay: week.bestDay,
      };
    }
    const monthKey = dayKey(now).slice(0, 7);
    const items = state.completions.filter((c) => c.day.startsWith(monthKey));
    const byCat = countByCategory(items);
    const active = new Set(items.map((c) => c.day));
    const totalDays = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const days = Array.from({ length: totalDays }, (_, index) => {
      const key = dayKey(new Date(now.getFullYear(), now.getMonth(), index + 1));
      return { key, count: items.filter((c) => c.day === key).length };
    });
    return {
      title: 'Aylık Kutu Raporu',
      range: `${monthLabel(now.getMonth())} ${now.getFullYear()}`,
      total: items.length,
      sparks: items.reduce((sum, c) => sum + c.sparks, 0),
      activeDays: active.size,
      days,
      byCategory: byCat,
      bestDay: [...active].sort((a, b) => items.filter((c) => c.day === b).length - items.filter((c) => c.day === a).length)[0] ?? null,
    };
  }, [mode, state.completions]);

  const topCategory = useMemo(() => {
    const entries = Object.entries(report.byCategory) as [string, number][];
    const sorted = entries.sort((a, b) => b[1] - a[1]);
    return sorted[0]?.[1] ? (sorted[0][0] as keyof typeof CATEGORIES) : null;
  }, [report]);

  const maxCount = Math.max(1, ...report.days.map((d) => d.count));
  const sentence = useMemo(() => categorySentence(report.byCategory, mode), [report.byCategory, mode]);

  const periodItems = useMemo(() => {
    if (mode === 'hafta') {
      const week = weeklyReport(state.completions);
      const keys = new Set(week.days.map((d) => d.key));
      return state.completions.filter((c) => keys.has(c.day));
    }
    const monthKey = dayKey().slice(0, 7);
    return state.completions.filter((c) => c.day.startsWith(monthKey));
  }, [mode, state.completions]);
  const moods = useMemo(() => moodCounts(periodItems), [periodItems]);
  const moodedTotal = Object.values(moods).reduce((sum, value) => sum + (value ?? 0), 0);
  const averageMood = moodAverage(periodItems);

  const insights = useMemo(() => {
    const list: string[] = [];
    if (report.total === 0) return ['Bu dönemde henüz bir görev yok. İlk kutu seni bekliyor.'];
    if (topCategory) list.push(`En çok ${CATEGORIES[topCategory].name} görevlerine yöneldin.`);
    list.push(`${report.activeDays} gün kutucuk açtın; ${report.total} küçük eylem biriktirdin.`);
    if (state.streak.current >= 3) list.push(`Şu anki serin ${state.streak.current} gün. Seri bir yarış değil, bir ritim.`);
    if (report.sparks > 0) list.push(`Bu dönemde ${report.sparks} kıvılcım topladın.`);
    if (state.profile.socialEnabled === false) list.push('Sosyal görevler kapalı; tek başına oynuyorsun ve hiçbir şey kaybetmiyorsun.');
    return list.slice(0, 4);
  }, [report, topCategory, state.streak.current, state.profile.socialEnabled]);

  useEffect(() => {
    const canvas = document.createElement('canvas');
    const W = 1080;
    const H = 1350;
    canvas.width = W;
    canvas.height = H;
    let ctx: CanvasRenderingContext2D | null = null;
    try {
      ctx = canvas.getContext('2d');
    } catch {
      // Canvas desteklenmeyen ortamlarda (ör. test) kart üretimi sessizce durur.
      return;
    }
    if (!ctx) return;

    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#141020');
    bg.addColorStop(0.55, '#0d0a14');
    bg.addColorStop(1, '#08060c');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const glow = ctx.createRadialGradient(W / 2, -80, 0, W / 2, -80, 620);
    glow.addColorStop(0, `${accent}55`);
    glow.addColorStop(1, 'transparent');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, 700);

    ctx.strokeStyle = 'rgba(255,255,255,.12)';
    ctx.lineWidth = 2;
    ctx.strokeRect(44, 44, W - 88, H - 88);

    ctx.fillStyle = accent;
    ctx.font = '700 26px system-ui, sans-serif';
    ctx.fillText('◈  K U T U C U K', 96, 136);

    ctx.fillStyle = 'rgba(255,255,255,.6)';
    ctx.font = '24px system-ui, sans-serif';
    ctx.fillText(report.title, 96, 206);

    ctx.fillStyle = '#F6F2EA';
    ctx.font = '600 74px Georgia, serif';
    ctx.fillText(report.range, 96, 300);

    ctx.fillStyle = accent;
    ctx.font = '600 210px Georgia, serif';
    ctx.fillText(String(report.total), 92, 546);
    const numberWidth = ctx.measureText(String(report.total)).width;
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    ctx.font = '30px system-ui, sans-serif';
    ctx.fillText('küçük eylem', 120 + numberWidth, 540);

    const stats = [
      { label: 'kıvılcım', value: String(report.sparks) },
      { label: 'aktif gün', value: String(report.activeDays) },
      { label: 'seri', value: `${state.streak.current} gün` },
    ];
    stats.forEach((stat, i) => {
      const x = 96 + i * 300;
      ctx.fillStyle = 'rgba(255,255,255,.1)';
      roundRect(ctx, x, 630, 268, 150, 24);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = '600 56px Georgia, serif';
      ctx.fillText(stat.value, x + 26, 706);
      ctx.fillStyle = 'rgba(255,255,255,.5)';
      ctx.font = '24px system-ui, sans-serif';
      ctx.fillText(stat.label, x + 26, 748);
    });

    ctx.fillStyle = 'rgba(255,255,255,.55)';
    ctx.font = '24px system-ui, sans-serif';
    ctx.fillText('KATEGORİLER', 96, 866);

    const cats = (Object.entries(report.byCategory) as [keyof typeof CATEGORIES, number][])
      .filter(([, count]) => count > 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4);
    const maxCat = Math.max(1, ...cats.map(([, c]) => c));
    cats.forEach(([id, count], i) => {
      const y = 920 + i * 82;
      const cat = CATEGORIES[id];
      ctx.fillStyle = cat.color;
      ctx.beginPath();
      ctx.arc(104, y - 8, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.85)';
      ctx.font = '600 30px system-ui, sans-serif';
      ctx.fillText(cat.name, 128, y);
      ctx.fillStyle = 'rgba(255,255,255,.1)';
      roundRect(ctx, 128, y + 18, 780, 12, 6);
      ctx.fill();
      ctx.fillStyle = accent;
      roundRect(ctx, 128, y + 18, Math.max(12, (count / maxCat) * 780), 12, 6);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.55)';
      ctx.font = '24px system-ui, sans-serif';
      ctx.fillText(String(count), 928, y);
    });

    if (!cats.length) {
      ctx.fillStyle = 'rgba(255,255,255,.4)';
      ctx.font = '30px system-ui, sans-serif';
      ctx.fillText('Henüz kategori verisi yok.', 128, 936);
    }

    ctx.fillStyle = 'rgba(255,255,255,.82)';
    ctx.font = 'italic 36px Georgia, serif';
    const quote = topCategory
      ? `“Bu dönem en çok ${CATEGORIES[topCategory].short} görevlerinde cesaret gösterdin.”`
      : '“Bugün küçük bir şey yeter.”';
    wrapText(ctx, quote, 96, 1240, 860, 46);

    ctx.fillStyle = 'rgba(255,255,255,.35)';
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText('kutucuk · her gün küçük bir cesaret', 96, 1290);

    setImage(canvas.toDataURL('image/png'));
  }, [report, accent, topCategory, state.streak.current]);

  const download = () => {
    if (!image) return;
    const a = document.createElement('a');
    a.href = image;
    a.download = `kutucuk-${mode}-${dayKey()}.png`;
    a.click();
  };

  const share = async () => {
    if (!image) return;
    try {
      const blob = await (await fetch(image)).blob();
      const file = new File([blob], `kutucuk-${mode}.png`, { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: mode === 'ay' ? 'Kutucuk aylık kartım' : 'Kutucuk haftalık özetim', text: 'Kutucuk’ta bu dönem ne yaptım?' });
        return;
      }
    } catch {
      /* dosya paylaşımı yoksa metne düş */
    }
    const outcome = await shareOrCopy({ title: 'Kutucuk özetim', text: `Bu dönem ${report.total} küçük eylem yaptım. Sen de kendi kutunu aç.`, url: window.location.origin });
    state.notify(outcome === 'copied' ? 'Paylaşım metni kopyalandı.' : outcome === 'failed' ? 'Paylaşım açılamadı.' : 'Paylaşıldı.', 'soft');
  };

  return (
    <div className="screen screen--no-tabs">
      <ScreenHeader title="Kutu Raporu" subtitle="Kendi ritmini gör" back={() => navigate('/')} />

      <Segmented
        value={mode}
        onChange={(next) => changeMode(next as Mode)}
        items={[
          { id: 'hafta', label: 'Bu hafta' },
          { id: 'ay', label: 'Bu ay' },
        ]}
        label="Rapor dönemi"
      />

      <Card glow style={{ marginTop: 14, padding: 20 }}>
        <div className="row row--between">
          <Chip tone="accent">{report.title}</Chip>
          <span className="tiny">{report.range}</span>
        </div>
        <div className="display" style={{ fontSize: '3.4rem', margin: '14px 0 2px' }}>{report.total}</div>
        <div className="small muted">küçük eylem</div>
        <div className="stats-row" style={{ marginTop: 14 }}>
          <Stat value={report.sparks} label="kıvılcım" />
          <Stat value={report.activeDays} label="aktif gün" />
          <Stat value={state.streak.current} label="seri" />
        </div>
      </Card>

      <Card tight style={{ marginTop: 12 }}>
        <div className="row" style={{ gap: 10 }}>
          <span className="mission__icon" style={{ background: 'color-mix(in srgb, var(--good) 14%, transparent)' }}>📊</span>
          <div className="grow">
            <div className="small strong" style={{ lineHeight: 1.45 }}>{sentence}</div>
            <div className="tiny" style={{ marginTop: 3 }}>
              {mode === 'hafta' ? 'Haftalık özet' : 'Aylık kart'} · yalnızca cihazında hesaplanır
            </div>
          </div>
        </div>
      </Card>

      <Card tight style={{ marginTop: 12 }}>
        <div className="row row--between" style={{ marginBottom: 12 }}>
          <span className="label">Gün gün</span>
          <span className="tiny">{mode === 'hafta' ? `${weekStartKey(dayKey())} haftası` : report.range}</span>
        </div>
        <div className={mode === 'hafta' ? 'week-bars' : 'week-bars week-bars--month'}>
          {report.days.map((d) => (
            <div key={d.key} className="week-bar" title={`${formatDateTR(d.key)} · ${d.count} görev`}>
              <span className="tiny" style={{ opacity: d.count ? 1 : 0.4 }}>{d.count || ''}</span>
              <div className="week-bar__fill" style={{ height: `${8 + (d.count / maxCount) * 74}%`, opacity: d.count ? 1 : 0.18 }} />
              <span className="week-bar__label">{mode === 'hafta' ? weekdayTR(d.key).slice(0, 3) : d.key.slice(-2)}</span>
            </div>
          ))}
        </div>
      </Card>

      <Card tight style={{ marginTop: 12 }}>
        <div className="row row--between" style={{ marginBottom: 10 }}>
          <span className="label">Kategori dağılımı</span>
          <span className="tiny">{CATEGORY_ORDER.filter((c) => report.byCategory[c]).length} kategori</span>
        </div>
        {CATEGORY_ORDER.map((id) => {
          const count = report.byCategory[id] ?? 0;
          return (
            <div key={id} className="row" style={{ gap: 8, marginBottom: 8 }}>
              <span className="tiny" style={{ width: 70, color: CATEGORIES[id].color }}>{CATEGORIES[id].short}</span>
              <div className="grow"><Progress value={count / Math.max(1, report.total)} soft /></div>
              <span className="tiny mono" style={{ width: 22, textAlign: 'right' }}>{count}</span>
            </div>
          );
        })}
      </Card>

      <Card tight style={{ marginTop: 12 }}>
        <div className="row row--between" style={{ marginBottom: 10 }}>
          <span className="label">Duygular</span>
          <span className="tiny">{moodedTotal ? `ortalama ${averageMood}/5` : 'henüz işaret yok'}</span>
        </div>
        {moodedTotal === 0 ? (
          <p className="tiny" style={{ margin: 0 }}>
            Görev sonrası “nasıl hissettin?” sorusunu yanıtladıkça burada gerçek bir duygu haritan oluşur.
          </p>
        ) : (
          <>
            <div className="stack gap-8">
              {MOODS.map((mood) => {
                const count = moods[mood.id] ?? 0;
                if (!count) return null;
                return (
                  <div key={mood.id} className="row" style={{ gap: 8 }}>
                    <span className="tiny" style={{ width: 128 }}>{mood.emoji} {mood.label}</span>
                    <div className="grow">
                      <div className="wrap__bar">
                        <span className="wrap__bar-fill" style={{ width: `${Math.max(5, (count / moodedTotal) * 100)}%`, background: mood.color }} />
                      </div>
                    </div>
                    <span className="tiny mono" style={{ width: 20, textAlign: 'right' }}>{count}</span>
                  </div>
                );
              })}
            </div>
            <p className="small muted" style={{ margin: '10px 0 0', lineHeight: 1.45 }}>
              {moodSentence(moods, moodedTotal)}
            </p>
          </>
        )}
      </Card>

      <Card tight style={{ marginTop: 12 }}>
        <div className="row row--between" style={{ marginBottom: 10 }}>
          <div>
            <div className="eyebrow">Ritim</div>
            <div className="h3">Son 12 hafta</div>
          </div>
          <button type="button" className="pill" onClick={() => navigate('/yil')}>
            Yıl özeti
          </button>
        </div>
        <Heatmap completions={state.completions} />
      </Card>

      <Card tight style={{ marginTop: 12 }}>
        <div className="row" style={{ gap: 8, marginBottom: 10 }}>
          <TrendingUp size={16} color="var(--accent)" />
          <span className="label">Bu dönemin küçük notları</span>
        </div>
        <div className="stack gap-8">
          {insights.map((text) => (
            <div key={text} className="row" style={{ gap: 8, alignItems: 'flex-start' }}>
              <Sparkles size={13} color="var(--accent)" style={{ marginTop: 3, flex: 'none' }} />
              <span className="small" style={{ lineHeight: 1.45 }}>{text}</span>
            </div>
          ))}
        </div>
      </Card>

      <div style={{ marginTop: 16 }}>
        <div className="row row--between" style={{ marginBottom: 8 }}>
          <span className="label">Paylaşılabilir kart</span>
          <span className="tiny">yalnızca senin cihazında oluşturulur</span>
        </div>
        {image ? (
          <img src={image} alt="Kutucuk dönem özeti" style={{ width: '100%', borderRadius: 18, border: '1px solid var(--line)' }} />
        ) : (
          <div className="empty">Kart hazırlanıyor…</div>
        )}
        <div className="row" style={{ gap: 8, marginTop: 10 }}>
          <Button variant="primary" block onClick={share}>
            <Share2 size={16} /> Paylaş
          </Button>
          <Button variant="ghost" block onClick={download}>
            <Download size={16} /> İndir
          </Button>
        </div>
        <p className="tiny center-text" style={{ marginTop: 10 }}>
          Fotoğrafların ve notların bu karta hiçbir zaman eklenmez.
        </p>
      </div>

      {report.bestDay && (
        <span className="tiny center-text" style={{ marginTop: 16, opacity: 0.6 }}>
          En verimli günün: {formatDateTR(report.bestDay, { weekday: true })}
        </span>
      )}
    </div>
  );
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxWidth: number, lineHeight: number) {
  const words = text.split(' ');
  let line = '';
  let cursor = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, cursor);
      line = word;
      cursor += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, cursor);
}
