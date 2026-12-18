import { desktop, request } from './transport.js';

const $ = id => document.getElementById(id);
const dialog = document.querySelector('dialog');
const clock = new Intl.DateTimeFormat('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
const number = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 1 });
const normalize = text => text.trim().toLocaleLowerCase('tr-TR').replaceAll('ı', 'i').normalize('NFD').replace(/\p{M}/gu, '');
const random = size => [...crypto.getRandomValues(new Uint8Array(size))].map(x => x.toString(16).padStart(2, '0')).join('');
const owner = random(24); // Per page, never in storage, URL, markup or the MCP connection.
const explanations = {
  runtime: 'Bu sunucu Node.js 24 gerektiriyor.', package: 'Memory paketi kurulu değil.',
  incompatible: 'Sunucu kimliği veya araç tanımı beklenenle eşleşmedi.',
  offline: 'Sunucuya ulaşılamadı.', timeout: 'Süre doldu. Çağrı tekrarlanmadı.',
  unverified: 'Yanıt doğrulanamadı. Çağrı tekrarlanmadı.', unavailable: 'Önce sunucuyu yeniden tara.',
  locked: 'İzinler başka bir sekmeden yönetiliyor.', busy: 'Bir işlem sürüyor. Bitmesini bekle.',
  changed: 'İzin değişti veya süresi doldu. İşlem durduruldu.', cancelled: 'İşlem iptal edildi.',
  forbidden: 'Bu araç için izin yok.', duplicate: 'Aynı istek tekrar çalıştırılmadı.',
  rate: 'İstek sınırına ulaşıldı. Bir dakika bekle.', limit: 'Çağrı hakkı bitti.'
};
let state, received, pending, generation = 0, online = true, timer, notice, modal, directory;
const source = id => state.sources.find(s => s.id === id);
const lookup = route => state.tools.find(t => t.route === route);
const active = () => state.tools.filter(t => t.enabled);
const available = id => source(id).health.status === 'ready';
const working = () => pending?.route || (pending?.action === 'tara' && 'scan') || state?.busy;

function el(tag, text, cls) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}
function icon(id) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  const use = document.createElementNS(ns, 'use');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('aria-hidden', 'true');
  use.setAttribute('href', '#i-' + id);
  svg.append(use);
  return svg;
}
function tile(id, color) {
  const node = el('span', '', 'tile ' + color);
  node.append(icon(id));
  return node;
}
function button(cls, label, action) {
  const b = el('button', '', cls);
  b.setAttribute('aria-label', label);
  b.onclick = action;
  return b;
}
function toast(text) {
  clearTimeout(notice);
  $('toast').textContent = text;
  notice = setTimeout(() => { $('toast').textContent = ''; }, 3200);
}
function warning(text) {
  $('warning').textContent = text;
  $('warning').hidden = !text;
}
function servers() {
  const ready = state.sources.filter(s => available(s.id));
  const count = ready.reduce((sum, s) => sum + s.health.discovered, 0);
  $('summary').textContent = `${ready.length} bağlantı hazır · ${count} araç kaydı`;
  $('clock').hidden = !state.scannedAt;
  if (state.scannedAt) $('time').textContent = 'Son tarama ' + clock.format(state.scannedAt);
  $('servers').replaceChildren(...state.sources.map(s => {
    const ok = available(s.id);
    const card = button(`panel server ${s.icon}`, s.title + ' bağlantı ayrıntıları', () => open('server', s.id));
    card.dataset.focus = s.id;
    const heading = el('span', '', 'server-title flex');
    const label = el('span', '', 'label');
    label.append(el('b', s.title), el('small', s.subtitle));
    heading.append(tile(s.icon, 'avatar'), label, el('span', ok ? 'Hazır' : 'Sorun var', 'pill ' + (ok ? 'ok' : 'issue')));
    const sub = el('span', '', 'sub flex');
    const allowed = state.tools.filter(t => t.source === s.id).length;
    if (ok) {
      const excluded = s.health.discovered - allowed;
      sub.append(el('span', `${allowed} araç`, 'long-count'));
      if (excluded) sub.append(el('span', `${excluded} kapsam dışı`, 'excluded'));
      sub.append(el('span', `${allowed} / ${s.health.discovered} araç`, 'short-count'));
      const latency = el('span', '', 'ping flex');
      latency.title = 'MCP ping yanıt süresi';
      latency.append(icon('pulse'), `${number.format(s.health.ping)} ms`);
      sub.append(latency);
    } else sub.append(el('span', explanations[s.health.status] || 'Bağlantıyı kontrol et.'));
    sub.append(icon('chevron'));
    card.append(heading, sub);
    return card;
  }));
}

function permission(tool) {
  const title = `${source(tool.source).title} · ${tool.title} izni`;
  const control = button('switch', title, () => action(tool.enabled ? 'kaldir' : 'izin', tool.route));
  control.dataset.focus = 'permission-' + tool.route;
  control.setAttribute('role', 'switch');
  control.setAttribute('aria-checked', tool.enabled);
  control.title = tool.enabled ? 'İzni kaldır' : 'Geçici okuma izni ver';
  const interrupt = tool.enabled && ['tara', 'cagir'].includes(pending?.action);
  control.disabled = !online || state.mode === 'other' || (!!pending && !interrupt) || !available(tool.source) || (!tool.enabled && !!working());
  control.append(el('span'));
  return control;
}
function runButton(tool) {
  const running = pending?.action === 'cagir' && pending.route === tool.route;
  const run = button('run' + (running ? ' spinning' : ''), `${source(tool.source).title} · ${tool.title} çalıştır`, () => action('cagir', tool.route));
  run.dataset.focus = 'run-' + tool.route;
  run.disabled = !online || !tool.enabled || !!pending || !!working();
  run.title = tool.enabled ? 'Bir kez çalıştır' : 'Önce okuma iznini aç';
  run.append(icon(running ? 'refresh' : 'play'), el('span', running ? 'İşlemde' : 'Çalıştır'));
  return run;
}
function rows() {
  if (!state) return;
  const filter = $('filter').value;
  const query = normalize($('query').value);
  const tools = state.tools.filter(t => {
    const matches = filter === 'all' || (filter === 'enabled' && t.enabled) ||
      (filter === 'disabled' && !t.enabled) || filter === t.source;
    return matches && normalize(`${t.route} ${t.title} ${source(t.source).title} ${t.description}`).includes(query);
  });
  $('filter-label').textContent = $('filter').selectedOptions[0].text;
  $('filter').parentNode.classList.toggle('selected', filter !== 'all');
  $('count').textContent = tools.length;
  $('empty').hidden = !!tools.length;
  $('tools').replaceChildren(...tools.map(tool => {
    const server = source(tool.source);
    const row = el('li', '', 'row ' + server.icon);
    const detail = button('info', `${server.title} · ${tool.title} ayrıntıları`, () => open('tool', tool.route));
    detail.dataset.focus = 'detail-' + tool.route;
    const label = el('span', '', 'label');
    label.append(el('b', tool.title), el('code', tool.name));
    detail.append(tile(tool.id, 'mini'), label);
    const connection = button('source', server.title + ' ayrıntıları', () => open('server', server.id));
    connection.dataset.focus = 'source-' + tool.route;
    connection.append(icon(server.icon), el('span', server.title));
    row.append(detail, connection, permission(tool), runButton(tool));
    return row;
  }));
}
function countdown() {
  if (!state) return;
  const ms = state.remainingMs - (performance.now() - received);
  const left = Math.max(0, Math.ceil(ms / 1000));
  const duration = [Math.floor(left / 60), left % 60].map(n => String(n).padStart(2, '0')).join(':');
  $('left').textContent = state.mode === 'other' ? '—' : state.mode === 'mine' ? duration : state.limits.minutes + ' dakika';
}
function session() {
  const mine = state.mode === 'mine', other = state.mode === 'other';
  const allowed = active();
  $('access-badge').textContent = other ? 'Meşgul' : mine ? `${allowed.length} açık` : 'Kapalı';
  $('access-badge').classList.toggle('on', mine);
  $('duration').textContent = mine ? 'Kalan süre' : 'İzin süresi';
  $('quota').textContent = other ? '—' : `${state.used} / ${state.limits.calls}`;
  if (desktop) {
    document.title = mine ? 'Kenet · İzin açık' : 'Kenet · Araç merkezi';
    $('hint').textContent = mine ? 'Yalnız bu pencereden okuma yapabilirsin. Pencereyi kapatınca tüm izinler kalkar.' :
      'İzin verdiğin aracı yalnız bu pencerede çalıştırabilirsin. Arena’ya veri gönderilmez.';
  } else {
    $('hint').textContent = other ? 'Başka bir sekme izinleri yönetiyor. İzinler kapandığında buradan yeni bir oturum açabilirsin.' :
      mine ? 'Panel ve yerel MCP istemcileri izinli araçları kullanabilir. Sekmeyi açık tut.' :
        'Açtığın araçları bu panel ve aynı çalışma alanındaki MCP istemcileri kullanabilir.';
  }
  $('revoke').disabled = !mine || pending?.action === 'kapat';
  for (const line of document.querySelectorAll('[data-wire]')) {
    line.classList.toggle('lit', allowed.some(t => line.dataset.wire === 'out' || source(t.source).icon === line.dataset.wire));
  }
  countdown();
}
function render() {
  const focus = document.activeElement?.dataset.focus;
  $('scan').disabled = !!pending || state?.mode === 'other' || !!working();
  $('scan').classList.toggle('spinning', working() === 'scan');
  $('scan').querySelector('span').textContent = working() === 'scan' ? 'Taranıyor…' : online ? 'Yeniden tara' : 'Bağlan';
  $('history').disabled = !state || state.mode === 'other' || (desktop && !online);
  if (desktop) {
    // Do not present a stale green health check or a stale grant after losing
    // contact with the local process. Only a fresh state can restore the view.
    $('servers').hidden = document.querySelector('.workspace').hidden = !online;
    if (!online) {
      $('clock').hidden = true;
      $('summary').textContent = 'Yerel bağlantı kesildi';
      document.title = 'Kenet · Bağlantı kesildi';
      directory?.update(null, false);
      dialog.close();
      return;
    }
  }
  if (!state) return;
  const filter = $('filter').value;
  $('names').replaceChildren(...state.sources.map(s => new Option(s.title, s.id)));
  $('filter').value = ['all', 'enabled', 'disabled'].includes(filter) || source(filter) ? filter : 'all';
  servers();
  rows();
  session();
  directory?.update(state, !!working() || !!pending);
  if (focus) document.querySelector(`[data-focus="${CSS.escape(focus)}"]`)?.focus({ preventScroll: true });
  if (dialog.open && modal?.type === 'history') historyView();
}

// Never retry a mutation, including on timeout. Only a read can reconcile an
// uncertain result. A concurrent revoke takes precedence over any earlier UI response.
async function action(kind, route, edit) {
  if (pending && !['kapat', 'kaldir'].includes(kind)) return;
  const read = kind === 'durum';
  const version = ++generation;
  if (!read) {
    pending = { action: kind, route };
    warning('');
    render();
  }
  try {
    const result = await request({
      action: desktop && read && !state ? 'baslat' : kind, owner, route,
      revision: route || kind.startsWith('baglanti_') ? state.revision : undefined,
      operation: kind === 'cagir' ? random(16) : undefined, ...edit
    });
    if (version !== generation) return;
    const next = result.state;
    if (!Array.isArray(next?.tools) || !Array.isArray(next.sources) || !next.limits || !Array.isArray(next.events)) throw Error();
    const refresh = !state || !online || !read || next.revision !== state.revision || state.busy !== next.busy ||
      next.events[0]?.at !== state.events[0]?.at || next.mode !== state.mode || next.used !== state.used;
    if (!online) warning('');
    if (read && state?.mode === 'mine' && next.mode === 'free') toast('Oturum kapandı. Yeni çağrılar için izin gerekiyor.');
    else if (read && refresh && next.events[0]?.via === 'mcp' && next.events[0]?.at !== state?.events[0]?.at) toast('MCP istemcisi · ' + eventLabel(next.events[0]));
    received = performance.now();
    state = next;
    online = true;
    pending = null;
    if (refresh) render();
    if (edit) return result; // The desktop form owns its inline validation and errors.
    if (result.error) return warning(explanations[result.error] ?? explanations.unverified);
    if (kind === 'cagir') {
      if (result.report?.route !== route || typeof result.report.review !== 'boolean') throw Error();
      open('result', result.report);
    }
    if (kind === 'tara') toast(state.sources.every(s => available(s.id)) ? 'Tarama tamamlandı. Tüm sunucular hazır.' : 'Tarama tamamlandı. Bazı sunucular yanıt vermedi.');
    if (kind === 'izin') toast(`${source(lookup(route).source).title} · Okuma izni açıldı.`);
    if (kind === 'kaldir' || kind === 'kapat') toast(kind === 'kapat' ? 'Tüm izinler kaldırıldı.' : 'Okuma izni kaldırıldı.');
  } catch {
    if (version !== generation) return;
    online = false;
    pending = null;
    render();
    warning(desktop ? 'Kenet Core yanıt vermedi. İşlem tekrarlanmadı. Bağlantı düzelmezse uygulamayı kapatıp yeniden aç.' :
      'Sunucu durumu doğrulanamadı. İşlem tekrarlanmadı. Bağlantı yeniden kontrol edilecek.');
  } finally {
    if (version === generation) {
      clearTimeout(timer);
      // A free desktop session has no other clients to poll for.
      if (!desktop || !online || state?.mode !== 'free' || state?.busy) {
        const delay = !online || state?.busy ? 3000 : desktop ? 12_000 : state?.mode === 'free' ? 15_000 : 3000;
        timer = setTimeout(() => action('durum'), delay);
      }
    }
  }
}

function modalContent(title, ...items) {
  $('modal-title').textContent = title;
  $('modal-body').replaceChildren(...items);
}
function facts(entries) {
  const list = el('dl');
  for (const [key, value] of entries) {
    const item = el('div');
    item.append(el('dt', key), el('dd', value));
    list.append(item);
  }
  return list;
}
function linkAction(text, perform) {
  const b = button('btn primary', text, () => { dialog.close(); perform(); });
  b.textContent = text;
  return b;
}
function eventLabel(event) {
  return ({
    scan: `Tarama · ${event.ready}/${event.total} bağlantı hazır`, grant: 'İzin açıldı', revoke: 'İzin kaldırıldı',
    released: 'Tüm izinler kaldırıldı', verified: 'Sonuç doğrulandı', review: 'İnceleme gerekli',
    isolated: 'Sunucunun izinleri kaldırıldı', stopped: 'İşlem durduruldu',
    added: 'Bağlantı kaydedildi', removed: 'Bağlantı kaldırıldı',
    local_result: 'Yerel MCP yanıtı alındı', local_skipped: 'Yerel araç çağrılmadı',
    local_unknown: 'Yerel MCP sonucu doğrulanamadı',
    expired: 'İzin süresi doldu', idle: desktop ? 'Pencereyle iletişim kesildi' : 'Sekme bağlantısı kesildi', limit: 'Çağrı sınırına ulaşıldı'
  })[event.type] ?? 'Oturum kapandı';
}
function historyView() {
  const list = el('ol', '', 'events');
  for (const event of state.events) {
    const row = el('li');
    const detail = el('div');
    detail.append(el('b', eventLabel(event)));
    if (event.route) detail.append(el('code', event.route));
    if (event.method) detail.append(el('code', event.method));
    if (event.source) detail.append(el('small', source(event.source)?.title ??
      state.library?.items.find(item => item.id === event.source)?.title ??
      (event.source === 'example' ? 'Kenet örneği' : 'Kaldırılan bağlantı')));
    if (event.via) detail.append(el('small', (event.via === 'mcp' ? 'MCP istemcisi' : 'Panel') +
      (event.ms !== undefined ? ` · ${event.ms} ms` : ' · ' + (explanations[event.reason] ?? explanations.unverified))));
    row.append(el('time', clock.format(event.at)), detail);
    list.append(row);
  }
  modalContent('İşlem günlüğü', el('p', `En yeni işlem üstte. Son ${state.limits.history} olay bellekte tutulur. Günlüğe sonuç değerleri yazılmaz.`), list);
}
function open(type, data) {
  modal = { type, data };
  if (type === 'history') historyView();
  if (type === 'guide') modalContent('Nasıl çalışır?',
    el('h3', '1. Bağlantıyı incele'), el('p', desktop ?
      'Bağlantılar → Örnekle dene ile başlayabilirsin. Kendi yerel HTTP MCP sunucunu eklediğinde Araçları listele ile uygun bir araç seç. Her çağrıya ayrı onay vermen gerekir.' :
      'Kartlar son MCP kontrolünü gösterir. Yeniden tara, sunuculara ping gönderir ve araç listesini yeniler. Hiçbir aracı çalıştırmaz.'),
    el('h3', '2. Bir araca izin ver'), el('p', desktop ?
      'Studio yalnızca uygulamayla gelen Kenet örneğini inceler. Atlas ve Pusula iki ayrı örnek projedir. Anahtarı açmak yalnızca seçtiğin araç için okuma izni verir.' :
      'Anahtarı açınca yalnız o araç yerel MCP listesine eklenir. Bu çalışma alanındaki MCP istemcileri de onu kullanabilir. Açık görevler iki kez görünür: Atlas ve Pusula ayrı örnek projelerdir.'),
    el('h3', '3. Çalıştır veya izni kaldır'), el('p', 'Çalıştır, tek bir okuma yapar. Araç merkezindeki izinler birlikte en fazla 15 dakika ve 20 deneme içindir. ' +
      (desktop ? 'Pencereyi' : 'Sekmeyi') + ' kapatınca veya 60 saniye temas kesilince erişim kapanır. İptal, teslim edilmiş bir sonucu geri alamaz.'),
    el('p', desktop ? 'Kenet Masaüstü · Alfa. Bu sürüm harici istemcilere açılmaz. Arena Agent veya gerçek bir hizmet hesabı bağlı değil.' :
      'Bu deney bilgisayarına veya hesaplarına bağlanmaz. Arena menüsüne uygulama eklemez ve sohbeti kendiliğinden başlatmaz.'));
  if (type === 'server') {
    const s = source(data), ok = available(data);
    const tools = state.tools.filter(t => t.source === data);
    modalContent(s.title, el('p', s.scope), facts([
      ['MCP sunucusu', s.identity.name], ['Beklenen sürüm', s.identity.version],
      ['Son kontrol', ok ? clock.format(s.health.at) : 'Doğrulanamadı'],
      ['Keşfedilen araç', ok ? s.health.discovered : '—'], ['İzin verilebilir', ok ? tools.length : 0],
      ['Kapsam dışı', ok ? s.health.discovered - tools.length : '—']
    ]), el('p', ok ? 'Her kontrolde ayrı süreç açılır ve iş bitince kapanır. Karttaki süre yalnızca MCP ping yanıtıdır.' : explanations[s.health.status] ?? explanations.unavailable),
    linkAction('Araçları göster', () => setFilter(data)));
    directory?.addRemoval(data);
  }
  if (type === 'tool') {
    const tool = lookup(data);
    const s = source(tool.source);
    modalContent(tool.title, el('p', tool.description), el('code', tool.route, 'route'),
      facts([['Bağlantı', s.title], ['Araç adı', tool.name], ['Okuma izni', tool.enabled ? 'Açık' : 'Kapalı']]),
      el('p', s.scope), el('p', 'İzin anahtarı yalnız bu bağlantıyı açar. Dışarıdan argüman kabul edilmez.'));
  }
  if (type === 'result') {
    const tool = lookup(data.route);
    const status = el('span', data.review ? 'Bulgu var' : 'Doğrulandı', 'pill ' + (data.review ? 'issue' : 'ok'));
    const heading = el('div', '', 'flex between');
    heading.append(el('b', source(tool.source).title), status);
    modalContent(tool.title, heading, el('code', tool.route, 'route'),
      data.values ? facts(Object.entries(tool.fields).map(([key, label]) => {
        const value = data.values[key];
        return [label, typeof value === 'number' ? number.format(value) : value];
      })) : el('p', 'Paket kayıtları okunamadı.'), el('p', tool.description),
      el('small', `${clock.format(data.at)} · Süreç açılışı ve doğrulama dahil ${data.ms} ms`));
  }
  toast('');
  if (!dialog.open) dialog.showModal();
}
function setFilter(value) {
  directory?.select(false);
  $('filter').value = value;
  $('query').value = '';
  rows();
  $('query').focus();
}
$('close').onclick = () => dialog.close();
dialog.onclick = event => {
  if (event.target !== dialog) return;
  const r = dialog.getBoundingClientRect();
  if (event.x < r.left || event.x > r.right || event.y < r.top || event.y > r.bottom) dialog.close();
};
dialog.onclose = () => {
  if (dialog.open) return;
  const cancel = directory?.dismiss() || ['baglanti_sina', 'baglanti_listele', 'baglanti_ornek', 'baglanti_hazirla', 'baglanti_cagir'].includes(pending?.action);
  if (online && cancel) action('kapat', undefined, {});
  modal = null;
  $('modal-body').replaceChildren();
};
$('query').oninput = rows;
$('filter').onchange = rows;
$('reset').onclick = () => setFilter('all');
$('scan').onclick = () => action(online ? 'tara' : 'durum');
$('history').onclick = () => open('history');
$('guide').onclick = () => open('guide');
$('revoke').onclick = () => action('kapat');
document.addEventListener('keydown', event => {
  const search = desktop && !$('directory').hidden ? $('find-connection') : $('query');
  if (event.key === '/' && !dialog.open && !event.ctrlKey && !event.altKey && event.target !== search) {
    event.preventDefault(); search.focus();
  }
});
if (desktop) {
  const { setupDirectory } = await import('./directory.js');
  directory = setupDirectory({
    $, el, icon, tile, button, facts, toast, normalize, explanations, render, setFilter,
    server: id => open('server', id), edit: (kind, fields) => action(kind, undefined, fields),
    show(title, ...content) {
      modal = { type: 'directory' };
      modalContent(title, ...content);
      $('modal-body').scrollTop = 0;
      toast('');
      if (!dialog.open) dialog.showModal();
    }
  });
}
addEventListener('pagehide', () => {
  clearTimeout(timer);
  generation++;
  if (directory?.dismiss() || state?.mode === 'mine' || pending?.action === 'izin' || pending?.action?.startsWith('baglanti_')) {
    request({ action: 'kapat', owner }, true).catch(() => {});
  }
});
addEventListener('pageshow', event => { if (event.persisted) location.reload(); });
setInterval(() => { if (state?.mode === 'mine') countdown(); }, 1000);
action('durum');
