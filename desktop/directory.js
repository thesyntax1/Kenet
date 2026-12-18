// Loaded only by the packaged panel. No URLs, credentials or command lines
// are submitted to Core. Network access is limited by the native worker.
import { localReader } from './read-ui.js';

const messages = {
  example_closed: 'Örnek sunucu çalışmıyor. Denemeyi baştan başlatabilirsin.',
  definition: 'Sunucu bilgisi veya araç listesi onaydan sonra değişti. İstek gönderilmedi.',
  unsupported: 'Bu araç için tanımlı bir okuma yok.',
  bad_result: 'Sunucunun yanıtı beklenen sonuçla eşleşmedi. İçerik gösterilmedi.',
  tool_error: 'Araç hata bildirdi. Yanıtın içeriği gösterilmedi.',
  uncertain: 'İstek sunucuya ulaşmış olabilir. Sonuç doğrulanamadı.',
  storage: 'Kişisel kayıtlara erişilemiyor. Diğer Kenet pencerelerini kapatıp uygulamayı yeniden aç.',
  invalid: 'Adı ve bağlantı bilgilerini kontrol et.', taken: 'Bu ad kullanılıyor. Farklı bir ad seç.',
  exists: 'Bu saat dilimi veya port zaten kayıtlı.', capacity: 'Kayıt sınırına ulaştın. Önce bir bağlantıyı kaldır.',
  clock_limit: 'En fazla beş şehir saati ekleyebilirsin. Önce birini kaldır.',
  granted: 'Bağlantı düzenlemeden önce açık izinleri kaldır.', stale: 'Bu onay artık geçerli değil. Yeniden sına veya araç listesini yenile.',
  offline: 'Bağlantı kurulamadı. Sunucunun çalıştığını ve portu kontrol et.',
  incompatible: 'Beklenen MCP yanıtı alınamadı. Sunucu Streamable HTTP ve araç listelemeyi desteklemeli.',
  too_large: 'Liste desteklenen boyutu aşıyor. Tek sayfada en fazla 128 araç gösterilebilir.',
  redirect: 'Adres yönlendirmesi engellendi. Doğrudan MCP sunucusunun portunu kullan.',
  auth: 'Bu sunucu giriş istiyor. Bu sürümde yalnızca giriş gerektirmeyen yerel sunucular destekleniyor.'
};
const address = item => `http://127.0.0.1:${item.port}/mcp`;

export function setupDirectory(ui) {
  const { $, el, icon, tile, button, facts, toast, normalize, explanations, render, setFilter, server, edit, show } = ui;
  const dialog = document.querySelector('dialog');
  const search = $('find-connection');
  let library, state, busy, onDirectory = false, mine = false;
  const message = error => messages[error] ?? explanations[error] ?? explanations.unverified;
  const location = item => item.kind === 'clock' ? `${library.cities[item.zone]} · ${item.zone}` : address(item);
  const find = id => library.items.find(item => item.id === id);
  const action = (label, handler, style = 'btn') => {
    const result = el('button', label, style);
    result.type = 'button';
    result.onclick = handler;
    return result;
  };
  const buttons = (...choices) => {
    const div = el('div', '', 'flex form-buttons');
    div.append(...choices);
    return div;
  };
  const note = (symbol, text, style = '') => {
    const info = el('div', '', `callout flex ${style}`);
    info.append(icon(symbol), el('p', text));
    return info;
  };
  const alert = () => {
    const error = el('p', '', 'inline-error');
    error.setAttribute('role', 'alert');
    return error;
  };

  const reader = localReader({
    ...ui, dialog, action, buttons, note, alert, message, address, reload: item => guard(() => inspect(item, true))
  });

  function select(value) {
    if (!state || value === onDirectory) return;
    onDirectory = value;
    render();
    window.scrollTo(0, 0);
  }
  function list() {
    const query = normalize(search.value);
    const builtins = state.sources.filter(s => !find(s.id));
    const saved = [...library.items].reverse();
    const rows = (mine ? saved : saved.concat(builtins)).filter(item =>
      normalize(`${item.title} ${item.kind ? location(item) : item.subtitle}`).includes(query));
    $('all-connections').setAttribute('aria-pressed', !mine);
    $('my-connections').setAttribute('aria-pressed', mine);
    $('connection-list').replaceChildren(...rows.map(item => {
      const local = item.kind === 'http';
      const profile = state.sources.find(s => s.id === item.id);
      const ok = profile?.health.status === 'ready';
      const row = el('li');
      const detail = button('book-line ' + (local ? 'http' : profile.icon), item.title + ' bağlantı ayrıntıları',
        () => local ? inspect(item) : server(item.id));
      detail.dataset.focus = 'book-' + item.id;
      const name = el('span', '', 'flex');
      const label = el('span', '', 'label');
      label.append(el('b', item.title), el('small', item.kind ? location(item) : item.subtitle));
      name.append(tile(local ? 'http' : profile.icon, 'mini'), label);
      detail.append(name, el('span', local ? 'Yerel HTTP' : item.kind ? 'Dünya saati' : 'Yerleşik'),
        el('span', local ? 'İsteğe bağlı' : ok ? 'Hazır' : 'Sorun var', 'pill ' + (local ? 'limited' : ok ? 'ok' : 'issue')),
        icon('chevron'));
      row.append(detail);
      return row;
    }));
    const empty = $('no-connections');
    empty.hidden = rows.length > 0;
    empty.querySelector('p').textContent = query ? 'Bu aramayla eşleşen bağlantı yok.' : 'Henüz bir bağlantı eklemedin.';
    const next = empty.querySelector('button');
    next.textContent = query ? 'Aramayı temizle' : 'İlk bağlantını ekle';
    next.onclick = () => { if (query) { search.value = ''; list(); search.focus(); } else startAdding(); };
  }

  function update(snapshot, working) {
    state = snapshot;
    busy = working;
    if (!state) onDirectory = false;
    $('views').hidden = $('new-connection').hidden = !state;
    $('new-connection').disabled = !state || busy;
    $('scan').hidden = onDirectory;
    $('directory').hidden = !onDirectory;
    document.querySelector('h1').textContent = onDirectory ? 'Bağlantılar' : 'Araç merkezi';
    if (!state) return;
    library = state.library;
    const builtins = state.sources.length - library.items.filter(r => r.kind === 'clock').length;
    $('view-count').textContent = builtins + library.items.length;
    $('hub-tab').setAttribute('aria-current', onDirectory ? 'false' : 'page');
    $('directory-tab').setAttribute('aria-current', onDirectory ? 'page' : 'false');
    $('servers').hidden = document.querySelector('.workspace').hidden = onDirectory;
    if (onDirectory) {
      $('clock').hidden = true;
      const saved = library.available ? ` · ${library.items.length} / ${library.max} kişisel kayıt` : '';
      $('summary').textContent = `${builtins} yerleşik${saved}`;
      const active = state.tools.filter(t => t.enabled).length;
      $('directory-status').hidden = !active && library.available;
      $('directory-revoke').hidden = !active;
      $('directory-revoke').disabled = $('revoke').disabled;
      $('directory-note').textContent = !library.available ? messages.storage :
        `${active} araç için okuma izni açık. Değişiklik yapmadan önce izinleri kaldır.`;
      $('add-clock').disabled = $('add-http').disabled = $('try-example').disabled = busy;
      list();
    }
  }

  // The worker repeats these checks. A permission is never revoked implicitly
  // and a click on “add” never performs a network request.
  function guard(next) {
    if (!library.available || busy) {
      show('Bağlantılar', el('p', message(busy ? 'busy' : 'storage')));
      return;
    }
    if (state.mode === 'free') return next();
    const error = alert();
    const revoke = action('İzinleri kaldır ve devam et', async () => {
      revoke.disabled = true;
      const reply = await edit('kapat', {});
      if (!reply || !revoke.isConnected) return;
      if (reply.error) { error.textContent = message(reply.error); revoke.disabled = false; }
      else next();
    }, 'btn primary');
    show('Açık izinlerin var', el('p', 'Devam etmek için önce mevcut oturumu kapatmalısın. Kayıtların silinmez.'),
      error, buttons(action('Vazgeç', () => dialog.close()), revoke));
  }

  function startAdding(kind) {
    if (library.items.length >= library.max) {
      show('Bağlantı sınırı', el('p', messages.capacity));
      return;
    }
    const full = library.items.filter(i => i.kind === 'clock').length >= library.maxClocks;
    guard(() => form(kind ?? (full ? 'http' : 'clock')));
  }

  function form(kind, previous) {
    const clock = kind === 'clock';
    const tabs = el('div', '', 'kind-picker flex');
    for (const [key, title] of [['clock', 'Dünya saati'], ['http', 'Yerel MCP']]) {
      const tab = action(title, () => { if (kind !== key) form(key); }, key);
      tab.prepend(icon(key));
      tab.setAttribute('aria-pressed', key === kind);
      tabs.append(tab);
    }
    const clocks = library.items.filter(i => i.kind === 'clock');
    if (clock && clocks.length >= library.maxClocks) {
      show('Bağlantı ekle', tabs, note('clock', messages.clock_limit));
      return;
    }
    const fields = el('form', '', 'connection-form');
    fields.autocomplete = 'off';
    const name = el('input');
    name.type = 'text'; name.id = 'connection-name'; name.maxLength = 24;
    name.placeholder = clock ? 'Örn. İstanbul ofisi' : 'Örn. Tasarım araçları';
    name.value = previous?.title ?? '';
    const nameLabel = el('label', 'Bağlantı adı');
    nameLabel.htmlFor = name.id;
    nameLabel.append(el('small', 'En fazla 24 karakter'));
    const setting = el('label', clock ? 'Şehir / saat dilimi' : 'MCP sunucusunun portu');
    const error = alert();
    let input, control;
    if (clock) {
      input = control = el('select');
      input.id = 'connection-zone';
      for (const [key, label] of Object.entries(library.cities)) {
        const option = new Option(`${label}  ·  ${key}`, key);
        option.disabled = clocks.some(item => item.zone === key);
        input.append(option);
      }
      input.value = previous?.zone ?? input.querySelector('option:enabled').value;
      let suggested;
      input.onchange = () => {
        if (!name.value || name.value === suggested) name.value = library.cities[input.value] + ' saati';
        suggested = library.cities[input.value] + ' saati';
      };
      input.onchange();
    } else {
      input = el('input');
      input.id = 'connection-port'; input.inputMode = 'numeric'; input.maxLength = 5;
      input.placeholder = '3000'; input.value = previous?.port ?? '';
      control = el('div', '', 'endpoint flex');
      control.append(el('code', 'http://127.0.0.1:'), input, el('code', '/mcp'));
    }
    setting.htmlFor = input.id;
    const scope = clock ? 'Kenet, saati bu bilgisayardan okur. İnternet gerekmez. Aracı çalıştırmak için kaydettikten sonra izin vermelisin.' :
      'Yalnızca güvendiğin, giriş gerektirmeyen bir Streamable HTTP sunucusu kullan. Sınama yalnızca araçları listeler.';
    const submit = action('Bağlantıyı sına', null, 'btn primary');
    submit.type = 'submit';
    fields.append(nameLabel, name, setting, control, note('shield', scope), error, submit);
    fields.onsubmit = async event => {
      event.preventDefault();
      if (submit.disabled) return;
      const title = name.value.trim().normalize();
      if (!/^[\p{Script=Latin}0-9][\p{Script=Latin}0-9 _.-]{0,23}$/u.test(title)) {
        error.textContent = 'Adı Latin harfi veya rakamla başlat. Boşluk, nokta, kısa çizgi ve alt çizgi de kullanabilirsin.';
        name.focus(); return;
      }
      if (!clock && (!/^[1-9]\d{3,4}$/.test(input.value) || +input.value < 1024 || +input.value > 65535)) {
        error.textContent = '1024 ile 65535 arasında bir port numarası gir.';
        input.focus(); return;
      }
      const config = clock ? { kind, title, zone: input.value } : { kind, title, port: +input.value };
      error.textContent = '';
      fields.querySelectorAll('button,input,select').forEach(item => item.disabled = true);
      for (const tab of tabs.children) tab.disabled = true;
      submit.classList.add('spinning');
      submit.replaceChildren(icon('refresh'), 'Sınanıyor…');
      const reply = await edit('baglanti_sina', { config });
      if (!reply || !fields.isConnected || !dialog.open) return;
      if (reply.error) {
        submit.textContent = 'Tekrar sına';
        submit.classList.remove('spinning');
        error.textContent = message(reply.error);
        fields.querySelectorAll('button,input,select').forEach(item => item.disabled = false);
        for (const tab of tabs.children) tab.disabled = false;
        error.scrollIntoView({ block: 'nearest' });
      } else review(config, reply.inspection, reply.ticket);
    };
    show('Bağlantı ekle', tabs, fields);
    name.select();
  }

  function review(item, inspection, ticket) {
    const { name, version, names } = inspection;
    const tools = el('ul', '', 'discovered');
    for (const label of names) {
      const row = el('li');
      row.append(icon('code'), el('code', label));
      tools.append(row);
    }
    const clock = item.kind === 'clock';
    const error = alert();
    const back = action('Geri', () => form(item.kind, item));
    const save = action('Bağlantıyı kaydet', async () => {
      save.disabled = true;
      back.disabled = true;
      const reply = await edit('baglanti_kaydet', { ticket });
      if (!reply || !save.isConnected || !dialog.open) return;
      if (reply.error) { error.textContent = message(reply.error); back.disabled = false; return; }
      dialog.close();
      if (clock) setFilter(reply.saved);
      else { search.value = ''; mine = false; select(true); list(); }
      toast(`${item.title} eklendi. ${clock ? 'Okuma izni kapalı.' : 'Henüz hiçbir araca izin verilmedi.'}`);
    }, 'btn primary');
    const description = clock ? 'Sınama geçti. Kaydettikten sonra araca ayrıca izin verebilirsin.' :
      inspection.compatible.length ? `Tek seferlik okumaya uygun ${inspection.compatible.length} araç var. Kaydetmek izin vermez.` :
        'Araç listesi alındı. Bu sunucu için yalnızca listeleme destekleniyor.';
    show('Bağlantıyı doğrula', note('tick', description, 'success'),
      facts([['Bağlantı adı', item.title], ['Hedef', location(item)], ['Sunucunun bildirdiği ad', `${name} · ${version}`]]),
      el('h3', `Keşfedilen araçlar · ${names.length}`), tools, error, buttons(back, save));
  }

  async function inspect(item, refresh = false) {
    const error = alert();
    const load = action('Araçları listele', () => guard(() => inspect(item, true)), 'btn primary');
    show(item.title, note('http', 'Yalnızca sen istediğinde bağlantı kurulur. Desteklenen bir aracı çalıştırmak için her seferinde ayrı onay gerekir.'),
      facts([['Tür', 'Streamable HTTP'], ['Adres', address(item)], ['Erişim', 'Kalıcı izin yok']]), error, load);
    if (refresh) {
      load.disabled = true;
      load.textContent = 'Listeleniyor…';
      const reply = await edit('baglanti_listele', { source: item.id });
      if (!reply || !load.isConnected || !dialog.open) return;
      if (!reply.error) return reader.list(item, reply, library.inputLimits);
      error.textContent = message(reply.error);
      load.disabled = false; load.textContent = 'Tekrar dene';
    }
    addRemoval(item.id);
  }

  function addRemoval(id) {
    const item = find(id);
    if (!item) return;
    const remove = action('Bağlantıyı kaldır', () => guard(() => {
      const error = alert();
      const confirm = action('Kaldır', async () => {
        confirm.disabled = true;
        const reply = await edit('baglanti_sil', { source: id });
        if (!reply || !confirm.isConnected || !dialog.open) return;
        if (reply.error) { error.textContent = message(reply.error); confirm.disabled = false; return; }
        dialog.close();
        search.value = '';
        select(true);
        list();
        toast(item.title + ' kaldırıldı.');
      }, 'btn danger');
      show('Bağlantı kaldırılsın mı?', el('p', `“${item.title}” kaydı bu bilgisayardaki Kenet listesinden silinecek. Sunucunun kendi dosyaları veya verileri değişmez.`),
        error, buttons(action('Vazgeç', () => dialog.close()), confirm));
    }), 'remove-connection');
    remove.prepend(icon('trash'));
    $('modal-body').append(remove);
  }

  $('scan').classList.remove('primary');
  $('hub-tab').onclick = () => select(false);
  $('directory-tab').onclick = () => select(true);
  $('directory-revoke').onclick = () => $('revoke').click();
  $('new-connection').onclick = () => startAdding();
  $('add-clock').onclick = () => startAdding('clock');
  $('add-http').onclick = () => startAdding('http');
  $('try-example').onclick = () => guard(() => reader.example(library.inputLimits));
  const clear = action('Tüm araçları göster', () => setFilter('all'), 'link show-all');
  clear.prepend(icon('grid'));
  $('tools').after(clear);
  $('all-connections').onclick = () => { mine = false; list(); };
  $('my-connections').onclick = () => { mine = true; list(); };
  search.oninput = list;
  return { update, select, addRemoval, dismiss: reader.dismiss };
}
