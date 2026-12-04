import { moodById } from '../data/moods';
import { bookDate, categoryName, type BookMemory, type BookModel, type BookTemplateId } from '../engine/book';

export interface BookAssets {
  /** completionId → data:image/... URL */
  photos: Record<string, string>;
  /** completionId → data:audio/... URL */
  audios: Record<string, string>;
  audioOmitted?: number;
  bytes?: number;
}

export type BookFormat = 'book' | 'postcard';

export interface BookRenderOptions {
  /** Uygulama içi önizleme: araç çubuğunu gizle. */
  embed?: boolean;
  /** Baskı/PDF için sesleri gömme; yalnızca rozet kalsın. */
  print?: boolean;
  /** A5 kitap veya A6 kartpostal destesi. */
  format?: BookFormat;
}

const THEMES: Record<BookTemplateId, { paper: string; ink: string; soft: string; line: string; accent: string; accentSoft: string }> = {
  gece: { paper: '#0b0910', ink: '#f4f1ea', soft: '#aaa2b6', line: 'rgba(255,255,255,.14)', accent: '#f5b942', accentSoft: 'rgba(245,185,66,.12)' },
  sade: { paper: '#f7f3ea', ink: '#1e1b17', soft: '#6d655a', line: 'rgba(30,27,23,.15)', accent: '#b45f3f', accentSoft: 'rgba(180,95,63,.10)' },
  sicak: { paper: '#f3dfcf', ink: '#38241a', soft: '#7a5a47', line: 'rgba(56,36,26,.18)', accent: '#9c4a2f', accentSoft: 'rgba(156,74,47,.12)' },
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeDataUrl(value: string | undefined, kind: 'image' | 'audio'): string | null {
  if (!value || !value.startsWith(`data:${kind}/`)) return null;
  const comma = value.indexOf(',');
  if (comma < 0) return null;
  const header = value.slice(0, comma);
  const payload = value.slice(comma + 1);
  if (!header.endsWith(';base64') || !payload) return null;
  return /^[A-Za-z0-9+/=]+$/.test(payload) ? value : null;
}

function audioBadge(memory: BookMemory): string {
  return memory.audio ? '<span class="badge">♪ sesli an</span>' : '';
}

function photoBlock(memory: BookMemory, assets: BookAssets): string {
  const photo = safeDataUrl(assets.photos[memory.completionId], 'image');
  if (!photo) return '';
  return `<div class="memory-photo"><img src="${photo}" alt="${escapeHtml(`${categoryName(memory.category)} · ${bookDate(memory.day)}`)}" /></div>`;
}

function audioBlock(memory: BookMemory, assets: BookAssets, print: boolean): string {
  if (!memory.audio) return '';
  const audio = print ? null : safeDataUrl(assets.audios[memory.completionId], 'audio');
  if (!audio) {
    return '<p class="audio-note">♪ Bu anın sesi dijital kitapta dinlenebilir; baskıda yer almaz.</p>';
  }
  return `<div class="audio-player"><audio controls preload="none" src="${audio}"></audio><span>yalnızca bu dijital kitapta</span></div>`;
}

function memoryPage(memory: BookMemory, assets: BookAssets, pageNo: number, print: boolean): string {
  const mood = memory.mood ? moodById(memory.mood) : null;
  const hasPhoto = Boolean(safeDataUrl(assets.photos[memory.completionId], 'image'));
  return `<section class="page page--memory ${hasPhoto ? 'page--with-photo' : ''} ${memory.audio ? 'has-audio' : ''}">
  ${photoBlock(memory, assets)}
  <div class="memory-body">
    <div class="meta"><span>${escapeHtml(bookDate(memory.day))}</span><span class="dot">·</span><span>${escapeHtml(categoryName(memory.category))}</span>${audioBadge(memory)}</div>
    <p class="task">“${escapeHtml(memory.text)}”</p>
    ${memory.note ? `<p class="note">${escapeHtml(memory.note)}</p>` : ''}
    ${audioBlock(memory, assets, print)}
    <div class="memory-foot">
      <span>${mood ? `${mood.emoji} ${escapeHtml(mood.label)}` : 'küçük bir an'}</span>
      <span>${memory.sparks ? `+${memory.sparks} kıvılcım` : ''}</span>
    </div>
  </div>
  <div class="page-no">${String(pageNo).padStart(2, '0')}</div>
</section>`;
}

function coverPage(book: BookModel): string {
  const stats = [
    `${book.stats.total} an`,
    book.stats.photos ? `${book.stats.photos} fotoğraf` : '',
    book.stats.notes ? `${book.stats.notes} not` : '',
    book.stats.audio ? `${book.stats.audio} ses` : '',
  ].filter(Boolean);
  return `<section class="page page--cover">
  <div class="cover-top">
    <div class="kicker">KUTUCUK · YILLIK ANI KİTABI</div>
    <div class="cover-year">${book.year}</div>
    <h1 class="cover-title">Kutucuk<br />Kitabım</h1>
    <p class="cover-sub">küçük cesaretlerin kitabı</p>
  </div>
  <div class="cover-orbit" aria-hidden="true"><span></span><span></span><span></span></div>
  <div class="cover-bottom">
    <div class="cover-stats">${stats.map((item) => `<span>${escapeHtml(item)}</span>`).join('')}</div>
    <div class="cover-author">${escapeHtml(book.author)}</div>
  </div>
</section>`;
}

function introPage(book: BookModel, assets: BookAssets): string {
  const top = book.stats.topCategory ? categoryName(book.stats.topCategory) : null;
  const words = book.stats.topWords.slice(0, 3);
  return `<section class="page page--intro">
  <div class="kicker">BU KİTAP NASIL OLUŞTU</div>
  <h2>${book.year} boyunca biriken küçük şeyler.</h2>
  <p class="lead">${escapeHtml(book.oneLine)}</p>
  <div class="stat-grid">
    <div><strong>${book.stats.total}</strong><span>kartpostal</span></div>
    <div><strong>${book.stats.activeDays}</strong><span>aktif gün</span></div>
    <div><strong>${book.stats.photos}</strong><span>fotoğraf</span></div>
    <div><strong>${book.stats.notes}</strong><span>not</span></div>
    <div><strong>${book.stats.audio}</strong><span>ses kaydı</span></div>
    <div><strong>${book.stats.selected}</strong><span>bu kitapta</span></div>
  </div>
  ${top ? `<p class="soft-line">Yılın en çok işlediğin alan: <strong>${escapeHtml(top)}</strong>.</p>` : ''}
  ${words.length ? `<p class="words">Yılın kelimeleri: ${words.map((word) => `<span>${escapeHtml(word)}</span>`).join(' ')}</p>` : ''}
  ${book.omitted > 0 ? `<p class="small-note">${book.omitted} an daha var; kitap en çok iz bırakan ${book.stats.selected} anı seçti.</p>` : ''}
  ${assets.audioOmitted ? `<p class="small-note">${assets.audioOmitted} ses kaydı dosya boyutu için eklenmedi; uygulamada dinlenebilir.</p>` : ''}
  <p class="privacy">Bu kitap yalnızca cihazında üretildi. Fotoğrafların, notların ve seslerin hiçbir sunucuya gönderilmedi.</p>
  <div class="page-no">02</div>
</section>`;
}

function chapterPage(book: BookModel, chapterIndex: number, pageNo: number): string {
  const chapter = book.chapters[chapterIndex];
  return `<section class="page page--chapter">
  <div class="chapter-no">${String(chapter.index).padStart(2, '0')}</div>
  <div class="chapter-body">
    <div class="kicker">BÖLÜM ${String(chapter.index).padStart(2, '0')}</div>
    <h2>${escapeHtml(chapter.range)}</h2>
    <p>${escapeHtml(chapter.title)} · ${chapter.memories.length} an</p>
    <div class="chapter-rule"></div>
  </div>
  <div class="page-no">${String(pageNo).padStart(2, '0')}</div>
</section>`;
}

function closingPage(book: BookModel): string {
  return `<section class="page page--closing">
  <div class="closing-mark">✦</div>
  <div class="kicker">KAPANIŞ</div>
  <h2>Küçük şeyler birikti.</h2>
  <p class="closing-line">${escapeHtml(book.oneLine)}</p>
  <div class="closing-stats">${book.stats.selected} an · ${book.stats.activeDays} gün · ${book.stats.photos} fotoğraf</div>
  <div class="signature">
    <span>${escapeHtml(book.author)}</span>
    <span>Kutucuk · ${book.year}</span>
  </div>
  <p class="privacy">Bu kitabı paylaşmak istersen yalnızca sen başlatırsın. Cihazındaki başka hiçbir şey yüklenmez.</p>
</section>`;
}

function postcardPage(memory: BookMemory, assets: BookAssets): string {
  const mood = memory.mood ? moodById(memory.mood) : null;
  const photo = safeDataUrl(assets.photos[memory.completionId], 'image');
  return `<section class="page page--postcard ${photo ? 'page--card-photo' : 'page--card-text'}">
  ${photo ? `<div class="memory-photo"><img src="${photo}" alt="${escapeHtml(`${categoryName(memory.category)} · ${bookDate(memory.day)}`)}" /></div>` : '<div class="card-mark">“</div>'}
  <div class="postcard-body">
    <div class="meta"><span>${escapeHtml(bookDate(memory.day))}</span><span class="dot">·</span><span>${escapeHtml(categoryName(memory.category))}</span>${audioBadge(memory)}</div>
    <p class="task">“${escapeHtml(memory.text)}”</p>
    ${memory.note ? `<p class="note">${escapeHtml(memory.note)}</p>` : ''}
    <div class="postcard-foot"><span>${mood ? `${mood.emoji} ${escapeHtml(mood.label)}` : 'küçük bir an'}</span><span>Kutucuk · ${escapeHtml(memory.day.slice(0, 4))}</span></div>
  </div>
</section>`;
}

function emptyPostcard(book: BookModel): string {
  return `<section class="page page--postcard page--card-text">
  <div class="card-mark">“</div>
  <div class="postcard-body">
    <div class="meta">KUTUCUK · ${book.year}</div>
    <p class="task">Bu yıl için henüz kartpostal yok.</p>
    <p class="note">İlk kutunu açtığında burada senin bir anın olacak.</p>
    <div class="postcard-foot"><span>küçük bir an</span><span>Kutucuk · ${book.year}</span></div>
  </div>
</section>`;
}

const POSTCARD_STYLE = `
body.format-postcard { --page-w: min(calc(100vw - 24px), 360px); }
body.format-postcard .page { height: calc(var(--page-w) * 148 / 105); font-size: calc(var(--page-w) * 0.044); }
.page--postcard { padding: 0; }
.page--postcard .memory-photo { margin: 0; height: 54%; flex: none; }
.page--postcard .postcard-body { padding: 7% 8% 6%; flex: 1; display: flex; flex-direction: column; min-height: 0; }
.page--postcard .meta { display: flex; flex-wrap: wrap; gap: .4em; align-items: center; font-size: .55em; letter-spacing: .08em; text-transform: uppercase; color: var(--soft); }
.page--postcard .meta .dot { color: var(--accent); }
.page--postcard .task { font-size: 1.18em; line-height: 1.3; margin: .5em 0 .32em; }
.page--postcard .note { font-size: .67em; line-height: 1.5; color: var(--soft); margin: 0; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
.page--postcard .postcard-foot { margin-top: auto; display: flex; justify-content: space-between; gap: .8em; border-top: 1px solid var(--line); padding-top: .55em; font-size: .55em; color: var(--soft); letter-spacing: .04em; }
.page--card-text { justify-content: center; }
.page--card-text .postcard-body { flex: none; padding: 12% 10%; }
.page--card-text .task { font-size: 1.5em; line-height: 1.25; margin-top: .7em; }
.page--card-text .note { -webkit-line-clamp: 5; }
.theme-sade .page--postcard .memory-photo { margin: 4%; height: 48%; padding: 2.5%; border: 1px solid var(--line); background: var(--paper); }
.theme-sade .page--postcard .postcard-body { padding-top: 4%; }
.card-mark { font-family: Georgia, serif; font-size: 8em; line-height: .7; color: var(--accent); opacity: .35; padding: 12% 10% 0; }
@media print {
  @page { size: A6; margin: 0; }
  :root { --page-w: 105mm; }
  body.format-postcard .page { width: 105mm; height: 148mm; font-size: calc(105mm * 0.044); }
  body.format-postcard .note { display: -webkit-box; overflow: hidden; -webkit-line-clamp: 4; -webkit-box-orient: vertical; }
  .card-mark { padding-top: 10%; }
}
`;

const STYLE = `
:root { --page-w: min(calc(100vw - 24px), 430px); }
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; }
body {
  --paper: var(--theme-paper); --ink: var(--theme-ink); --soft: var(--theme-soft);
  --line: var(--theme-line); --accent: var(--theme-accent); --accent-soft: var(--theme-accent-soft);
  background: ${'#100e16'};
  color: var(--ink);
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
  -webkit-print-color-adjust: exact;
  print-color-adjust: exact;
}
.book { display: flex; flex-direction: column; align-items: center; gap: 18px; padding: 18px 0 40px; }
.page {
  position: relative;
  width: var(--page-w);
  height: calc(var(--page-w) * 210 / 148);
  overflow: hidden;
  background: var(--paper);
  color: var(--ink);
  font-size: calc(var(--page-w) * 0.036);
  line-height: 1.45;
  box-shadow: 0 18px 50px rgba(0,0,0,.36);
  border-radius: 3px;
  display: flex;
  flex-direction: column;
}
.kicker { font-size: .62em; letter-spacing: .22em; text-transform: uppercase; color: var(--accent); font-weight: 700; }
h1, h2, .task, .closing-line { font-family: "Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif; font-weight: 600; }
.page-no { position: absolute; right: 7%; bottom: 4.2%; font-size: .58em; letter-spacing: .14em; color: var(--soft); }
.badge { display: inline-block; margin-left: .7em; padding: .16em .55em; border: 1px solid var(--line); border-radius: 999px; font-size: .86em; color: var(--accent); white-space: nowrap; }

/* Kapak */
.page--cover { padding: 9% 9% 8%; justify-content: space-between; }
.cover-top { position: relative; z-index: 2; }
.cover-year { font-family: "Iowan Old Style", "Palatino Linotype", Georgia, serif; font-size: 5.6em; line-height: .88; color: var(--accent); margin: .22em 0 .05em; letter-spacing: -.04em; }
.cover-title { font-size: 2.35em; line-height: 1.02; margin: 0; letter-spacing: -.02em; }
.cover-sub { font-size: .8em; color: var(--soft); margin: .7em 0 0; }
.cover-orbit { position: absolute; inset: 0; z-index: 1; pointer-events: none; }
.cover-orbit span { position: absolute; border: 1px solid var(--line); border-radius: 50%; }
.cover-orbit span:nth-child(1) { width: 78%; aspect-ratio: 1; right: -24%; top: 16%; }
.cover-orbit span:nth-child(2) { width: 54%; aspect-ratio: 1; right: -10%; top: 30%; border-color: var(--accent); opacity: .55; }
.cover-orbit span:nth-child(3) { width: 8%; aspect-ratio: 1; right: 20%; top: 24%; background: var(--accent-soft); border-color: var(--accent); }
.cover-bottom { position: relative; z-index: 2; border-top: 1px solid var(--line); padding-top: .9em; }
.cover-stats { display: flex; flex-wrap: wrap; gap: .5em 1.1em; font-size: .68em; color: var(--soft); letter-spacing: .04em; }
.cover-author { margin-top: .8em; font-size: .8em; color: var(--accent); letter-spacing: .12em; text-transform: uppercase; }

/* Giriş */
.page--intro { padding: 10% 9% 8%; }
.page--intro h2 { font-size: 1.75em; line-height: 1.14; margin: .45em 0 .45em; letter-spacing: -.015em; }
.lead { font-size: .82em; color: var(--soft); margin: 0 0 1.2em; line-height: 1.55; }
.stat-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: .55em; margin: 0 0 1.1em; }
.stat-grid > div { border: 1px solid var(--line); border-radius: .55em; padding: .65em .55em; background: var(--accent-soft); display: flex; flex-direction: column; gap: .1em; }
.stat-grid strong { font-family: Georgia, serif; font-size: 1.5em; line-height: 1; color: var(--accent); }
.stat-grid span { font-size: .58em; color: var(--soft); letter-spacing: .04em; }
.soft-line { font-size: .72em; color: var(--soft); margin: 0 0 .65em; }
.words { display: flex; flex-wrap: wrap; gap: .4em; align-items: center; font-size: .68em; color: var(--soft); margin: 0 0 .8em; }
.words span { border: 1px solid var(--line); border-radius: 999px; padding: .15em .6em; color: var(--ink); }
.small-note { font-size: .62em; color: var(--soft); margin: .2em 0 .55em; }
.privacy { margin-top: auto; font-size: .6em; line-height: 1.5; color: var(--soft); border-top: 1px solid var(--line); padding-top: .75em; }

/* Bölüm */
.page--chapter { justify-content: center; padding: 10%; }
.chapter-no { font-family: Georgia, serif; font-size: 7.5em; line-height: .8; color: var(--accent-soft); position: absolute; top: 12%; left: 9%; -webkit-text-stroke: 1px var(--accent); opacity: .7; }
.chapter-body { position: relative; z-index: 2; margin-top: 18%; }
.chapter-body h2 { font-size: 2.35em; line-height: 1.05; margin: .28em 0 .3em; }
.chapter-body p { font-size: .76em; color: var(--soft); margin: 0; }
.chapter-rule { width: 34%; height: 1px; background: var(--accent); margin-top: 1.3em; }

/* Şablon farkları: renk değil, sayfa düzeni de değişir. */
.theme-sade .page--with-photo .memory-photo {
  margin: 0 0 5%;
  height: 42%;
  padding: 3%;
  border: 1px solid var(--line);
  background: var(--paper);
}
.theme-sade .cover-title { font-weight: 500; }
.theme-sade .cover-year { font-size: 5.1em; }
.theme-sicak .cover-year { font-style: italic; }
.theme-sicak .memory-photo img { filter: sepia(.14) saturate(.96) contrast(1.02); }
.theme-sicak .page--cover .cover-top { padding-top: 2%; }

/* Anı sayfası */
.page--memory { padding: 8% 9% 7%; }
.memory-photo { margin: -8% -9% 6%; height: 46%; overflow: hidden; background: var(--accent-soft); }
.memory-photo img { width: 100%; height: 100%; object-fit: cover; display: block; }
.memory-body { display: flex; flex-direction: column; flex: 1; min-height: 0; }
.memory-body .meta { display: flex; flex-wrap: wrap; align-items: center; gap: .4em; font-size: .58em; letter-spacing: .08em; text-transform: uppercase; color: var(--soft); }
.memory-body .meta .dot { color: var(--accent); }
.memory-body .task { font-size: 1.32em; line-height: 1.28; margin: .55em 0 .42em; letter-spacing: -.01em; }
.page--with-photo .memory-body .task { font-size: 1.12em; }
.page--with-photo.has-audio .memory-body .note { -webkit-line-clamp: 4; }
.page--memory:not(.page--with-photo)::before {
  content: '“';
  position: absolute;
  top: 5%;
  left: 7%;
  font-family: Georgia, serif;
  font-size: 3.8em;
  line-height: 1;
  color: var(--accent-soft);
  pointer-events: none;
}
.page--memory:not(.page--with-photo) .memory-body { padding-top: 12%; }
.memory-body .note { font-size: .76em; line-height: 1.55; color: var(--soft); margin: 0; white-space: pre-wrap; display: -webkit-box; -webkit-line-clamp: 7; -webkit-box-orient: vertical; overflow: hidden; }
.memory-foot { margin-top: auto; display: flex; justify-content: space-between; gap: 1em; border-top: 1px solid var(--line); padding-top: .6em; font-size: .58em; color: var(--soft); letter-spacing: .04em; }
.audio-player { margin-top: .7em; display: flex; flex-direction: column; gap: .25em; }
.audio-player audio { width: 100%; height: 2.1em; }
.audio-player span { font-size: .52em; color: var(--soft); letter-spacing: .04em; }
.audio-note { font-size: .58em; color: var(--soft); margin: .6em 0 0; }

/* Kapanış */
.page--closing { justify-content: center; align-items: center; text-align: center; padding: 10%; }
.closing-mark { font-size: 1.6em; color: var(--accent); margin-bottom: .6em; }
.page--closing h2 { font-size: 2.1em; line-height: 1.1; margin: .35em 0 .5em; }
.closing-line { font-size: .9em; line-height: 1.55; color: var(--soft); margin: 0 auto 1.3em; max-width: 86%; }
.closing-stats { font-size: .62em; letter-spacing: .08em; color: var(--accent); text-transform: uppercase; }
.signature { margin-top: 2.4em; display: flex; flex-direction: column; gap: .25em; font-size: .68em; color: var(--soft); border-top: 1px solid var(--line); padding-top: .9em; width: 55%; }
.page--closing .privacy { margin-top: 2em; }

/* Araç çubuğu */
.toolbar { position: sticky; top: 0; z-index: 10; display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 12px 16px; background: rgba(16,14,22,.92); color: #f4f1ea; border-bottom: 1px solid rgba(255,255,255,.1); backdrop-filter: blur(10px); }
.toolbar strong { display: block; font-size: 14px; }
.toolbar span { display: block; font-size: 11px; color: #aaa2b6; margin-top: 2px; }
.toolbar button { border: 1px solid #f5b942; background: #f5b942; color: #17130c; border-radius: 999px; padding: 9px 14px; font-size: 12px; font-weight: 700; cursor: pointer; white-space: nowrap; }
body.embed .toolbar { display: none; }
body.embed .book { padding-top: 0; }

@media print {
  :root { --page-w: 148mm; }
  @page { size: A5; margin: 0; }
  html, body { background: #fff; }
  .toolbar { display: none !important; }
  .book { gap: 0; padding: 0; display: block; }
  .page { width: 148mm; height: 210mm; border-radius: 0; box-shadow: none; break-after: page; page-break-after: always; }
  .page:last-child { break-after: auto; page-break-after: auto; }
  .audio-player, .audio-note, audio { display: none !important; }
  .memory-body .note, .memory-body .task { display: block; overflow: visible; -webkit-line-clamp: unset; }
}
`;

export function renderBookHtml(
  book: BookModel,
  assets: BookAssets,
  templateId: BookTemplateId,
  options: BookRenderOptions = {},
): string {
  const theme = THEMES[templateId] ?? THEMES.gece;
  const print = Boolean(options.print);
  const format: BookFormat = options.format ?? 'book';
  const isPostcard = format === 'postcard';
  let pageHtml: string[] = [];
  if (isPostcard) {
    pageHtml = book.memories.length
      ? book.memories.map((memory) => postcardPage(memory, assets))
      : [emptyPostcard(book)];
  } else {
    pageHtml = [coverPage(book)];
    if (book.stats.total > 0) {
      pageHtml.push(introPage(book, assets));
      let pageNo = 3;
      for (let index = 0; index < book.chapters.length; index += 1) {
        pageHtml.push(chapterPage(book, index, pageNo));
        pageNo += 1;
        for (const memory of book.chapters[index].memories) {
          pageHtml.push(memoryPage(memory, assets, pageNo, print));
          pageNo += 1;
        }
      }
      pageHtml.push(closingPage(book));
    }
  }
  const title = escapeHtml(isPostcard ? `${book.year} Kutucuk Kartpostalları` : book.title);
  const subtitle = isPostcard
    ? `${book.memories.length} A6 kartpostal · cihazda üretildi`
    : book.stats.total
      ? `${book.stats.total} an · ${book.stats.selected} sayfa anı · cihazda üretildi`
      : 'Bu yıl için henüz an yok';
  return `<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="color-scheme" content="light dark" />
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; media-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'" />
<title>${title}</title>
<style>
body { --theme-paper: ${theme.paper}; --theme-ink: ${theme.ink}; --theme-soft: ${theme.soft}; --theme-line: ${theme.line}; --theme-accent: ${theme.accent}; --theme-accent-soft: ${theme.accentSoft}; }
${STYLE}
${isPostcard ? POSTCARD_STYLE : ''}
</style>
</head>
<body class="${options.embed ? 'embed' : ''} ${isPostcard ? 'format-postcard' : ''} theme-${templateId}">
${options.embed ? '' : `<header class="toolbar"><div><strong>${title}</strong><span>${escapeHtml(subtitle)}</span></div><button type="button" onclick="window.print()">Yazdır / PDF olarak kaydet</button></header>`}
<main class="book">
${pageHtml.join('\n')}
</main>
</body>
</html>`;
}
