import { tools, findTool, groups, scripts, inputs } from '/catalog.mjs';

const $ = id => document.getElementById(id);
const dialog = document.querySelector('dialog');
const tabs = [...document.querySelectorAll('[role=tab]')];
const time = new Intl.DateTimeFormat('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
const number = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 1 });
const size = n => n === null ? 'Okunamadı' : `${number.format(n / 1024)} KiB`;
const share = (n, total) => total ? '%' + number.format(n / total * 100) : '—';
const nameOf = file => file.replace(/^fonts\//, '');
let current = 'boyut', snapshot, busy = false, toast;

function el(tag, text, cls) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}
function svg(tag, attrs) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  return node;
}
function checked(label, review) {
  const status = el('span', '', 'badge');
  status.dataset.review = review;
  if (review) status.append('! ');
  else {
    const tick = svg('svg', { class: 'icon', 'aria-hidden': true });
    tick.append(svg('use', { href: '#i-tick' }));
    status.append(tick);
  }
  status.append(label);
  return status;
}
function metrics(rows) {
  $('metrics').replaceChildren(...rows.map(([label, text]) => {
    const cell = el('div');
    cell.append(el('dt', label), el('dd', text));
    return cell;
  }));
}
function table(headers, values) {
  const t = el('table');
  const head = t.createTHead().insertRow();
  for (const h of headers) head.append(el('th', h));
  const body = t.createTBody();
  for (const items of values) {
    const row = body.insertRow();
    for (const value of items) {
      const cell = row.insertCell();
      if (typeof value === 'string' && value.startsWith('@') && value.includes('/')) {
        const split = value.indexOf('/') + 1;
        cell.append(value.slice(0, split), el('wbr'), value.slice(split));
      } else cell.textContent = value;
    }
  }
  return t;
}

function drawSizes({ data, summary: s }) {
  $('context').textContent = s.review ? `${s.missing.length} dosya okunamadı. Dağılım yalnızca ölçülenleri kapsar.` :
    'Arayüz dosyalarının sıkıştırılmadan önceki boyut dağılımı.';
  const chart = el('div', '', 'donut');
  const ring = svg('svg', { viewBox: '0 0 220 220', 'aria-hidden': true });
  ring.append(svg('circle', { cx: 110, cy: 110, r: 103, class: 'ticks' }));
  const legend = el('ul', '', 'legend');
  let start = 0;
  groups.forEach((group, index) => {
    const bytes = s.distribution[index];
    const arc = s.bytes ? 100 * bytes / s.bytes : 0;
    const gap = Math.min(.9, arc / 4);
    if (arc) ring.append(svg('circle', { cx: 110, cy: 110, r: 85, pathLength: 100, class: 'slice c' + index,
      transform: 'rotate(-90 110 110)', 'stroke-dasharray': `${arc - gap} ${100 - arc + gap}`,
      'stroke-dashoffset': -(start + gap / 2) }));
    start += arc;
    const item = el('li');
    item.append(el('i', '', 'c' + index), el('span', group.title), el('b', size(bytes)), el('span', share(bytes, s.bytes), 'percent'));
    legend.append(item);
  });
  const total = el('div');
  total.append(el('small', s.review ? 'Ölçülen' : 'Toplam boyut'), el('strong', number.format(s.bytes / 1024)), el('span', 'KiB'));
  chart.append(ring, total);
  $('visual').append(chart, legend);
  metrics([['Dosya sayısı', data.files.length - s.missing.length], ['Gzip tahmini', size(s.packed)], ['Olası azalma', share(s.bytes - s.packed, s.bytes)]]);
}

function drawGraph({ data, summary: s }) {
  $('context').textContent = s.review ? 'Tamamlanamayan veya incelenmesi gereken bağlantılar var.' :
    'İki giriş dosyasından ortak modüllere giden statik bağlantılar.';
  const map = svg('svg', { viewBox: '0 0 620 218', class: 'map', role: 'group', 'aria-label': 'Bağlantıları vurgulamak için modül seç' });
  const original = $('context').textContent;
  const wires = [], nodes = new Map();
  let selected;
  function highlight(name) {
    selected = name === selected ? undefined : name;
    let incoming = 0, outgoing = 0;
    for (const { wire, from, to } of wires) {
      if (from === selected) outgoing++;
      if (to === selected) incoming++;
      wire.classList.toggle('faint', !!selected && from !== selected && to !== selected);
      wire.classList.toggle('lit', from === selected || to === selected);
    }
    for (const [id, node] of nodes) node.setAttribute('aria-pressed', selected === id);
    $('context').textContent = selected ? `${selected} · Giden bağlantı: ${outgoing} · Gelen bağlantı: ${incoming}` : original;
  }
  const positions = [[4, 63], [4, 160], [239, 27], [239, 149], [474, 10], [474, 89], [474, 168]];
  const point = name => positions[scripts.indexOf(name)];
  for (const row of data.files) {
    const [x, y] = point(row.file);
    for (const target of row.imports) {
      const [tx, ty] = point(target);
      const [a, b, end] = [x + 142, y + 20, ty + 20];
      const lane = 80 + (scripts.indexOf(target) - 4) * 10 + (row.file === 'once.js' ? 28 : 0);
      const d = tx - x > 300 ? `M${a} ${b}C210 ${b} 186 ${lane} 245 ${lane}H370Q412 ${lane} 422 ${(lane + end) / 2}T${tx} ${end}` :
        `M${a} ${b}C${a + 48} ${b} ${tx - 48} ${end} ${tx} ${end}`;
      const wire = svg('path', { d });
      wires.push({ wire, from: row.file, to: target });
      map.append(wire);
    }
  }
  for (const row of data.files) {
    const [x, y] = point(row.file);
    const issue = row.state !== 'ok' || row.outside || s.cycles.includes(row.file) || s.unused.includes(row.file);
    const node = svg('g', { transform: `translate(${x} ${y})`, class: issue ? 'issue' : 'c' + Math.round(x / 235) });
    node.setAttribute('role', 'button');
    node.setAttribute('tabindex', 0);
    node.setAttribute('aria-pressed', false);
    node.onclick = () => highlight(row.file);
    node.onkeydown = event => {
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); highlight(row.file); }
    };
    nodes.set(row.file, node);
    const label = svg('text', { x: 28, y: 25 });
    label.textContent = row.file;
    node.append(svg('rect', { width: 142, height: 40, rx: 10 }), svg('circle', { r: 4, cx: 16, cy: 20 }), label);
    map.append(node);
  }
  $('visual').append(map, table(['Modül', 'İçe aktarımlar'], data.files.map(row => [row.file, row.imports.length])));
  metrics([['Modül', data.files.length], ['Bağlantı', s.links], ['Döngüdeki modül', s.cycles.length]]);
}
function drawLock({ data: { lock }, summary }) {
  $('context').textContent = summary.review ? 'Paket ve kilit kayıtları incelenmeli.' : 'Kök projenin sürüm ve kilit kayıtları birbiriyle uyumlu.';
  if (!lock) {
    $('visual').append(el('p', 'İki geçerli paket dosyası okunamadı.'));
    metrics([]);
    return;
  }
  const rows = lock.known.map(p => [p.name, p.declared ?? 'Sabit değil', p.locked ?? 'Bulunamadı']);
  $('visual').append(table(['Paket', 'İstenen', 'Kilitli'], rows));
  metrics([['Sabit sürüm', `${lock.matched} / ${lock.direct}`], ['npm adresi', `${lock.registry} / ${lock.total}`], ['SHA-512 alanı', `${lock.integrity} / ${lock.total}`]]);
}
function log(target, rows) {
  target.replaceChildren(...rows.map(row => {
    const item = el('li');
    item.append(el('time', time.format(row.at)), el('code', row.name), el('span', number.format(row.ms) + ' ms', 'duration'),
      checked(row.review ? 'Bulgu var' : 'Doğrulandı', row.review));
    return item;
  }));
}
function showTab() {
  tabs.forEach(button => {
    const active = current === button.dataset.id;
    button.setAttribute('aria-selected', active);
    button.tabIndex = active ? 0 : -1;
  });
  $('report').setAttribute('aria-labelledby', 'tab-' + current);
  $('title').textContent = findTool(current).title;
  if (!snapshot) return;
  const report = snapshot.reports.find(r => r.id === current);
  const review = report.summary.review;
  $('badge').hidden = false;
  $('badge').replaceChildren(checked(review ? 'Bulgu var' : 'Tamamlandı', review));
  $('context').classList.toggle('attention', review);
  $('visual').className = current;
  $('visual').replaceChildren();
  ({ boyut: drawSizes, modul: drawGraph, kilit: drawLock })[current](report);
  $('time').textContent = 'Son ölçüm ' + time.format(report.at);
}
function render() {
  for (const { id, data, summary } of snapshot.reports) {
    const label = $('tab-' + id).querySelector('small');
    label.textContent = summary.review ? 'İnceleme gerekli' : id === 'boyut' ? `${data.files.length} dosya` :
      id === 'modul' ? `${scripts.length} modül` : `${data.lock.total} paket`;
    label.classList.toggle('attention', summary.review);
  }
  log($('log'), snapshot.activity.slice(0, 3));
  showTab();
}
function message(text) {
  clearTimeout(toast);
  $('notice').textContent = text;
  toast = setTimeout(() => { $('notice').textContent = ''; }, 2800);
}
async function load(id) {
  if (busy) return;
  busy = true;
  message('');
  $('warning').hidden = true;
  $('report').setAttribute('aria-busy', true);
  for (const key of ['all', 'refresh', 'details', 'more', 'save']) $(key).disabled = true;
  const action = id === 'hepsi' ? $('all') : $('refresh');
  if (id) action.classList.add('running');
  try {
    const res = await fetch(id ? '/api/kontrol/' + id : '/api/rapor', {
      ...(id && { method: 'POST', headers: { 'X-Kenet-Studio': '1' } }), signal: AbortSignal.timeout(13_000)
    });
    if (!res.ok) throw res.status;
    const data = await res.json();
    if (!Array.isArray(data.activity) || !data.activity.length || data.activity.length > 12 ||
        !Array.isArray(data.reports) || data.reports.length !== tools.length ||
        tools.some(t => !data.reports.some(r => r.id === t.id && r.name === t.name && r.data &&
          Number.isSafeInteger(r.at) && typeof r.summary?.review === 'boolean'))) throw 503;
    const previous = snapshot;
    snapshot = data;
    try { render(); }
    catch (error) {
      snapshot = previous;
      if (snapshot) render();
      throw error;
    }
    if (id) {
      const review = data.reports.some(r => (id === 'hepsi' || id === r.id) && r.summary.review);
      message(review ? 'İncelemen gereken bulgular var.' : id === 'hepsi' ? 'Üç kontrol de tamamlandı.' : findTool(id).title + ' yenilendi.');
    }
  } catch (error) {
    const text = error === 409 ? 'Devam eden bir kontrol var.' : error === 429 ? 'İstek sınırına ulaşıldı. Bir dakika bekle.' : 'Yeni ölçüm doğrulanamadı.';
    $('warning').textContent = text + (snapshot ? ' Son doğrulanmış raporu görüyorsun.' : ' Tümünü çalıştır ile tekrar dene.');
    $('warning').hidden = false;
    if (!snapshot) $('time').textContent = 'Rapor alınamadı';
  } finally {
    action.classList.remove('running');
    $('report').setAttribute('aria-busy', false);
    $('all').disabled = false;
    for (const key of ['refresh', 'details', 'more', 'save']) $(key).disabled = !snapshot;
    busy = false;
  }
}

function show(title, ...children) {
  $('dialogTitle').textContent = title;
  dialog.querySelector('.dialog-body').replaceChildren(...children);
  dialog.showModal();
}
function details() {
  const { data, summary: s } = snapshot.reports.find(r => r.id === current);
  if (current === 'boyut') {
    const rows = [...data.files].sort((a, b) => b.bytes - a.bytes).map(f => [nameOf(f.file), size(f.bytes), size(f.packed)]);
    show('Dosya dökümü', el('p', 'Her dosya için ham boyut ile gzip boyutunun küçüğü kullanılır. Toplam bir sayfa yükleme ölçümü değildir.'),
      table(['Kaynak', 'Ham', 'Tahmin'], rows));
  } else if (current === 'modul') {
    const rows = data.files.map(f => {
      const bits = [...f.imports];
      if (f.state !== 'ok') bits.push(f.state === 'syntax' ? 'Sözdizimi hatası' : 'Okunamadı');
      if (f.outside) bits.push(`${f.outside} kapsam dışı`);
      if (s.cycles.includes(f.file)) bits.push('Döngüde');
      if (s.unused.includes(f.file)) bits.push('Girişten ulaşılamıyor');
      return [f.file, bits.join(' · ') || '—'];
    });
    show('Modül bağlantıları', el('p', 'Yalnızca statik içe ve yeniden dışa aktarımlar sayılır. Modül kodu çalıştırılmaz. Dinamik bağlantılar kapsam dışıdır.'), table(['Modül', 'Hedefler ve bulgular'], rows));
  } else {
    const lock = data.lock;
    show('Kilit denetimi', el('p', 'package.json ve package-lock.json karşılaştırılır. Paket indirilmez. Bu kontrol, kurulu kodu veya paketlerin güvenliğini doğrulamaz.'), lock ?
      table(['Kontrol', 'Sonuç'], [['Kök kayıt ve kilit biçimi', lock.aligned ? 'Uyumlu' : 'Uyumsuz'],
        ['Sabit ve eşleşen doğrudan sürüm', `${lock.matched} / ${lock.direct}`], ['npm kayıt adresi', `${lock.registry} / ${lock.total}`],
        ['SHA-512 özeti biçimi', `${lock.integrity} / ${lock.total}`]]) : el('p', 'Kayıt okunamadı.'));
  }
}
$('guide').onclick = () => show('Nasıl çalışır?',
  el('h3', '1. Bir araç seç'), el('p', 'Ekranda Kenet Faz 0 için son doğrulanan ölçümler var. Araç değiştirmek yeni istek başlatmaz. Ayrıntılar ile tek tek kayıtları görebilirsin.'),
  el('h3', '2. Yeniden ölç'), el('p', 'Yenile, seçili aracı çalıştırır. Tümünü çalıştır, üç aracı sırayla çağırır. Studio, bu çalışma alanındaki MCP sunucusundan gelen her yanıtı denetler.'),
  el('h3', '3. Raporu indir'), el('p', 'JSON dosyasında ölçümler ve son 12 doğrulanmış işlem bulunur. Süre, yalnızca ilgili MCP çağrısını ve sonuç kontrolünü kapsar.'),
  el('p', 'Bu panel bilgisayarına veya hesaplarına bağlanmaz. Arena’nın bağlantılar menüsüne uygulama eklemez.'));
$('scope').textContent = `${inputs.length} proje dosyası`;
$('access').onclick = () => {
  const list = el('ul', '', 'scope');
  list.append(...inputs.map(name => el('li', name)));
  show('Salt okunur erişim', el('p', 'Üç araç için izin verilen proje girdileri aşağıda. Dosya yolu, komut veya adres eklenemez. Kaynak metni rapora alınmaz. Hesaplara ve tarayıcı izinlerine erişilmez.'), list);
};
$('more').onclick = () => {
  const full = el('ol', '', 'all-log');
  log(full, snapshot.activity);
  show('İşlem günlüğü', el('p', 'Bu panelde doğrulanan son 12 araç çağrısı. En yenisi üstte. Kayıtlar sunucu kapanınca silinir.'), full);
};
$('details').onclick = details;
$('close').onclick = () => dialog.close();
dialog.onclick = event => {
  if (event.target !== dialog) return;
  const { left, right, top, bottom } = dialog.getBoundingClientRect();
  if (event.x < left || event.x > right || event.y < top || event.y > bottom) dialog.close();
};
$('save').onclick = () => {
  const url = URL.createObjectURL(new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' }));
  const anchor = el('a');
  anchor.href = url;
  anchor.download = 'Kenet-kontrol.json';
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
};
for (const button of tabs) {
  button.onclick = () => { current = button.dataset.id; showTab(); };
  button.onkeydown = event => {
    const delta = { ArrowDown: 1, ArrowUp: -1, ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!delta) return;
    event.preventDefault();
    const target = tabs[(tabs.indexOf(button) + delta + tabs.length) % tabs.length];
    target.focus();
    target.click();
  };
}
$('all').onclick = () => load('hepsi');
$('refresh').onclick = () => load(current);
load();
