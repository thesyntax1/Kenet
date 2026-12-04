import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  BookHeart,
  ChevronRight,
  Images,
  Maximize2,
  Mic,
  Printer,
  Share2,
  ShieldCheck,
  Sparkles,
  StickyNote,
  X,
} from 'lucide-react';
import { Button, Card, Chip, Progress, ScreenHeader, SectionTitle, Toggle } from '../components/ui';
import {
  BOOK_TEMPLATES,
  DEFAULT_BOOK_OPTIONS,
  buildBook,
  type BookOptions,
  type BookTemplateId,
} from '../engine/book';
import { loadBookAssets } from '../lib/bookAssets';
import { printBookHtml, shareBookFile } from '../lib/bookShare';
import { renderBookHtml, type BookAssets, type BookFormat } from '../lib/bookHtml';
import { useGame } from '../store/useGame';
import '../styles/book.css';

const EMPTY_ASSETS: BookAssets = { photos: {}, audios: {}, audioOmitted: 0, bytes: 0 };

export function BookScreen() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const state = useGame();
  const currentYear = new Date().getFullYear();
  const requested = Number(params.get('yil'));
  const years = useMemo(() => {
    const set = new Set(state.completions.map((completion) => Number(completion.day.slice(0, 4))));
    set.add(currentYear);
    return [...set].filter((year) => Number.isFinite(year) && year > 2000).sort((a, b) => b - a);
  }, [state.completions, currentYear]);
  const year = years.includes(requested) ? requested : years[0] ?? currentYear;
  const [template, setTemplate] = useState<BookTemplateId>('gece');
  const [options, setOptions] = useState<BookOptions>(DEFAULT_BOOK_OPTIONS);
  const [format, setFormat] = useState<BookFormat>('book');
  const [assets, setAssets] = useState<BookAssets>(EMPTY_ASSETS);
  const [loading, setLoading] = useState(true);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [busy, setBusy] = useState(false);
  const [full, setFull] = useState(false);
  const book = useMemo(() => buildBook(state, year, options), [state, year, options]);
  const empty = book.stats.total === 0;

  // Yalnızca kitaba giren anlar değiştiğinde dosyaları yeniden oku; her toast/bildirimde değil.
  const assetSignature = useMemo(
    () =>
      `${book.memories
        .map((memory) => `${memory.completionId}${memory.photo ? 'p' : ''}${memory.audio ? 'a' : ''}`)
        .join('|')}:${options.photos ? 1 : 0}:${options.audio ? 1 : 0}`,
    [book.memories, options.photos, options.audio],
  );

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setAssets(EMPTY_ASSETS);
    setProgress({ done: 0, total: 0 });
    if (!book.memories.length) {
      setLoading(false);
      return () => {
        cancelled = true;
      };
    }
    loadBookAssets(
      book.memories,
      { photos: options.photos, audio: options.audio },
      (done, total) => {
        if (!cancelled) setProgress({ done, total });
      },
    )
      .then((next) => {
        if (cancelled) return;
        setAssets(next);
        setLoading(false);
      })
      .catch(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // assetSignature kitaba giren anları ve ortam seçimini temsil eder.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assetSignature]);

  const previewHtml = useMemo(
    () => renderBookHtml(book, assets, template, { embed: true, format }),
    [book, assets, template, format],
  );
  const pageCount = format === 'book' ? book.pages.length : Math.max(1, book.memories.length);
  const sizeMb = (assets.bytes ?? 0) / (1024 * 1024);
  const sizeLabel = sizeMb < 0.1 ? '< 0,1 MB' : `${sizeMb.toFixed(1).replace('.', ',')} MB`;
  const title = format === 'book' ? `${year} Kutucuk Kitabım` : `${year} Kutucuk Kartpostalları`;

  const changeYear = (next: number) => {
    setParams({ yil: String(next) });
    setFull(false);
  };

  const share = async () => {
    setBusy(true);
    try {
      const html = renderBookHtml(book, assets, template, { format });
      const outcome = await shareBookFile(html, year, title, format === 'postcard' ? 'kartpostal' : 'kitap');
      if (outcome === 'shared') state.notify('Kitabın paylaşıma açıldı.', 'success');
      else if (outcome === 'downloaded') state.notify('Kitap indirildi. Tarayıcıda açıp yazdırabilirsin.', 'success');
      else if (outcome === 'cancelled') state.notify('Paylaşım iptal edildi.', 'soft');
      else state.notify('Paylaşım açılamadı. Yazdırmayı deneyebilirsin.', 'soft');
    } finally {
      setBusy(false);
    }
  };

  const print = async () => {
    setBusy(true);
    try {
      const html = renderBookHtml(book, assets, template, { print: true, format });
      const opened = await printBookHtml(html, format === 'postcard' ? 'A6' : 'A5');
      if (opened) {
        state.notify(
          format === 'postcard'
            ? 'A6 kartpostal baskısı hazırlandı. Yazdırma penceresinden PDF seçebilirsin.'
            : 'A5 kitap baskısı hazırlandı. Yazdırma penceresinden PDF seçebilirsin.',
          'success',
        );
      } else {
        state.notify('Yazdırma açılamadı. Dijital kitabı paylaşıp tarayıcıda yazdırmayı dene.', 'soft');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="screen screen--no-tabs book-screen">
      <ScreenHeader
        title="Kutu Kitabı"
        subtitle="Yılın küçük anları, tek kitapta"
        back={() => navigate('/profil')}
        right={
          years.length > 1 ? (
            <select className="wrap__year" value={year} onChange={(event) => changeYear(Number(event.target.value))} aria-label="Kitap yılı">
              {years.map((option) => (
                <option key={option} value={option}>{option}</option>
              ))}
            </select>
          ) : (
            <Chip tone="accent"><Sparkles size={11} /> {year}</Chip>
          )
        }
      />

      <Card glow className="book-hero">
        <div className="eyebrow">OTOMATİK ANI KİTABI · {year}</div>
        <h2 className="book-hero__title">{year} Kutucuk Kitabım</h2>
        <p className="book-hero__lead">
          Kartpostalların, fotoğrafların, notların ve seslerin kendi kendine sayfalara dönüştü. Seçmek zorunda değilsin.
        </p>
        <div className="row row--wrap" style={{ gap: 7, marginTop: 12 }}>
          <Chip tone="accent"><BookHeart size={12} /> {book.stats.selected} an</Chip>
          <Chip><Images size={12} /> {book.stats.photos} fotoğraf</Chip>
          <Chip><StickyNote size={12} /> {book.stats.notes} not</Chip>
          <Chip><Mic size={12} /> {book.stats.audio} ses</Chip>
        </div>
        <div className="book-hero__privacy">
          <ShieldCheck size={16} />
          <span><strong>Varsayılan cihazda.</strong> Kitap için hiçbir fotoğraf, not veya ses yüklenmez.</span>
        </div>
      </Card>

      {empty ? (
        <Card tight className="book-empty">
          <BookHeart size={28} color="var(--accent)" />
          <h3 className="h3">İlk anını ekleyince kitap dolmaya başlar.</h3>
          <p className="small muted">
            Fotoğraf, not ya da ses eklediğin ilk kartpostal burada kendiliğinden bir sayfa olur.
          </p>
          <Button variant="primary" onClick={() => navigate('/')}>Bugünün kutusunu aç <ChevronRight size={16} /></Button>
        </Card>
      ) : (
        <>
          <section style={{ marginTop: 18 }}>
            <SectionTitle title="Tasarım" action={<span className="tiny">3 şablon</span>} />
            <div className="book-templates">
              {BOOK_TEMPLATES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`book-template ${template === item.id ? 'is-active' : ''}`}
                  onClick={() => setTemplate(item.id)}
                  aria-pressed={template === item.id}
                >
                  <span className="book-template__paper" style={{ background: item.paper, color: item.ink }} aria-hidden="true">
                    <span className="book-template__line" style={{ background: item.accent }} />
                    <strong>Aa</strong>
                    <span className="book-template__dot" style={{ background: item.accent }} />
                  </span>
                  <span className="book-template__name">{item.name}</span>
                  <span className="book-template__hint">{item.hint}</span>
                </button>
              ))}
            </div>
          </section>

          <Card tight style={{ marginTop: 12 }}>
            <div className="eyebrow" style={{ paddingTop: 10 }}>Kitaba neler girsin</div>
            <Toggle
              checked={options.photos}
              onChange={(value) => setOptions((current) => ({ ...current, photos: value }))}
              label="Fotoğraflar"
              hint="Sayfaya tam sayfa gömülür"
            />
            <Toggle
              checked={options.notes}
              onChange={(value) => setOptions((current) => ({ ...current, notes: value }))}
              label="Kısa notlar"
              hint="Anın altında el yazısı gibi durur"
            />
            <Toggle
              checked={options.audio}
              onChange={(value) => setOptions((current) => ({ ...current, audio: value }))}
              label="Sesli anlar"
              hint="Dijital kitapta çalar; baskıda yalnızca rozet olur"
            />
          </Card>

          <section style={{ marginTop: 18 }}>
            <SectionTitle
              title="Önizleme"
              action={
                <button type="button" className="pill" onClick={() => setFull(true)}>
                  <Maximize2 size={13} /> Tam ekran
                </button>
              }
            />
            <div className="book-preview">
              <iframe title="Kutu Kitabı önizlemesi" srcDoc={previewHtml} sandbox="allow-scripts allow-same-origin allow-modals" />
              {loading && (
                <div className="book-preview__loading" role="status" aria-live="polite">
                  <span className="book-spinner" aria-hidden="true" />
                  <strong>Sayfalar hazırlanıyor</strong>
                  <span className="tiny">
                    {progress.total > 0 ? `${progress.done}/${progress.total} dosya` : 'anlar seçiliyor'}
                  </span>
                  <Progress value={progress.total ? progress.done / progress.total : 0.08} soft />
                </div>
              )}
            </div>
            <p className="tiny" style={{ marginTop: 8 }}>
              Gerçek A5 düzeni. {book.memories.length} an, {book.chapters.length} bölüm.
              {book.omitted > 0 ? ` ${book.omitted} an daha var; kitap en çok iz bırakanları seçti.` : ''}
            </p>
          </section>

          <Card glow style={{ marginTop: 18 }}>
            <SectionTitle title="Dışa aktar" action={<Chip tone="accent">{format === 'book' ? 'A5' : 'A6'}</Chip>} />
            <div className="book-formats" role="tablist" aria-label="Baskı biçimi">
              <button
                type="button"
                role="tab"
                aria-selected={format === 'book'}
                className={`book-format ${format === 'book' ? 'is-active' : ''}`}
                onClick={() => setFormat('book')}
              >
                <strong>A5 kitap</strong>
                <span>{book.pages.length} sayfa · sırt yapıştırmalı</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={format === 'postcard'}
                className={`book-format ${format === 'postcard' ? 'is-active' : ''}`}
                onClick={() => setFormat('postcard')}
              >
                <strong>A6 kartpostal</strong>
                <span>{book.memories.length} kart · arka yüz boş</span>
              </button>
            </div>
            <div className="book-export-meta">
              <span>{pageCount} sayfa</span>
              <span>·</span>
              <span>dijital dosya ~{sizeLabel}</span>
              <span>·</span>
              <span>{loading ? 'dosyalar hazırlanıyor' : 'hazır'}</span>
            </div>
            <div className="stack" style={{ gap: 8, marginTop: 12 }}>
              <Button variant="primary" block onClick={share} disabled={busy || loading}>
                <Share2 size={16} /> {busy ? 'Hazırlanıyor…' : format === 'book' ? 'Dijital kitabı paylaş' : 'Kartpostalları paylaş'}
              </Button>
              <Button variant="soft" block onClick={print} disabled={busy || loading}>
                <Printer size={16} /> Yazdır / PDF olarak kaydet
              </Button>
            </div>
            <p className="tiny" style={{ marginTop: 10 }}>
              Dijital dosya tek bir HTML'dir; fotoğraflar ve sesler içine gömülür. Tarayıcıda açıp yazdırma
              penceresinden PDF seçebilirsin. Paylaşmadığın sürece cihazından çıkmaz.
            </p>
          </Card>

          <Card tight style={{ marginTop: 12 }}>
            <div className="eyebrow">Bastırma rehberi</div>
            <h3 className="h3" style={{ marginTop: 4 }}>Matbaaya hazır sayfalar</h3>
            <div className="book-specs">
              {format === 'book' ? (
                <>
                  <div><span>Boyut</span><strong>A5 · 148 × 210 mm</strong></div>
                  <div><span>Kapak</span><strong>300 gr mat kuşe</strong></div>
                  <div><span>İç sayfa</span><strong>120 gr mat · sırt yapıştırmalı</strong></div>
                  <div><span>Sayfa</span><strong>{book.pages.length}</strong></div>
                </>
              ) : (
                <>
                  <div><span>Boyut</span><strong>A6 · 105 × 148 mm</strong></div>
                  <div><span>Kâğıt</span><strong>300 gr mat kartpostal</strong></div>
                  <div><span>Adet</span><strong>{book.memories.length} kart</strong></div>
                  <div><span>Arka yüz</span><strong>boş · elle yazılabilir</strong></div>
                </>
              )}
            </div>
            <p className="tiny" style={{ marginTop: 10 }}>
              Kutucuk bir matbaa değil; sipariş, adres ya da ödeme istemez. PDF'i dilediğin matbaaya götür.
              Android'de yazdırma ekranı A5/A6 ve 300 DPI olarak açılır.
            </p>
            <p className="tiny" style={{ marginTop: 6 }}>
              Fotoğraflar uygulamada 1400 px saklanır; A5'te yaklaşık 240 DPI eder. Tam 300 DPI için
              orijinal fotoğrafı ayrıca verebilirsin.
            </p>
          </Card>

          <Card tight className="book-privacy-card" style={{ marginTop: 12 }}>
            <div className="book-privacy-card__icon"><ShieldCheck size={18} /></div>
            <div>
              <strong>Gizlilik: varsayılan cihazda.</strong>
              <p className="tiny">
                Kitap oluşturulurken hiçbir fotoğraf, ses veya not sunucuya gönderilmez. Yalnızca sen
                “paylaş” ya da “yazdır” dediğinde dosya cihazdan çıkar; o zaman da seçtiğin uygulamaya gider.
                Günlük yazıların bu kitaba otomatik girmez; ayrı ve özel kalır. Seçimde yapay zekâ kullanılmaz.
              </p>
            </div>
          </Card>
        </>
      )}

      {full && (
        <div className="book-full" role="dialog" aria-modal="true" aria-label="Kutu Kitabı tam ekran önizleme">
          <div className="book-full__bar">
            <div>
              <strong>{title}</strong>
              <span className="tiny">Kapatmak için × · yazdırmak için dışa aktar</span>
            </div>
            <button type="button" className="btn btn--icon btn--ghost" onClick={() => setFull(false)} aria-label="Önizlemeyi kapat">
              <X size={19} />
            </button>
          </div>
          <iframe title="Kutu Kitabı tam ekran" srcDoc={previewHtml} sandbox="allow-scripts allow-same-origin allow-modals" />
        </div>
      )}
    </div>
  );
}
