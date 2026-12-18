// The list, configuration and review screens never invoke an MCP tool.
// Only the final button can submit the opaque, single-use confirmation.
const labels = {
  status: 'Sunucu durumu', version: 'Sunucu sürümü', sum: 'İki sayıyı topla', weather: 'Örnek hava durumu'
};

export function localReader({ el, icon, action, buttons, note, alert, message, address, dialog, show, edit, reload, toast }) {
  let reviewing = false, timer, sending = false;
  const cancel = () => action('Vazgeç', () => dialog.close());
  const done = item => {
    const close = action('Kapat', () => dialog.close());
    return item.id === 'example' ? close : buttons(close, action('Yeniden listele', () => reload(item)));
  };

  function example(limits) {
    const error = alert();
    const start = action('Örneği başlat', async () => {
      start.disabled = true;
      start.classList.add('spinning');
      start.replaceChildren(icon('refresh'), 'Başlatılıyor…');
      const reply = await edit('baglanti_ornek', {});
      if (!reply || !start.isConnected || !dialog.open) return;
      if (!reply.error) return list(reply.sample, reply, limits);
      error.textContent = message(reply.error);
      start.disabled = false;
      start.classList.remove('spinning');
      start.textContent = 'Tekrar dene';
    }, 'btn primary');
    show('Yerel MCP’yi dene', el('p', 'İki sayı toplayabilir, sunucunun durumunu veya sürümünü okuyabilirsin. Hesap ve ek kurulum gerekmez.'),
      note('http', 'Kenet’in örnek MCP sunucusu yalnızca bu bilgisayarda geçici bir port açar. Bir çağrıdan sonra, vazgeçtiğinde veya en geç üç dakika içinde kapanır.'),
      el('p', 'Bağlantı kaydedilmez. Örneği başlatmak araçları listeler, çalıştırmaz.'), error, buttons(cancel(), start));
  }

  function dismiss() {
    clearInterval(timer);
    const pending = reviewing;
    if (sending) toast('Bekleme durduruldu. Gönderilmiş bir istek geri alınamaz.');
    sending = reviewing = false;
    return pending;
  }

  function target(item, info) {
    const box = el('div', '', 'read-target http flex');
    const title = el('div');
    title.append(el('b', item.title), el('code', address(item)),
      el('small', `Sunucu beyanı: ${info.name} · ${info.version}`));
    const tile = el('span', '', 'tile mini');
    tile.append(icon('http'));
    box.append(tile, title);
    return box;
  }

  function list(item, reply, limits) {
    const { inspection: info, listing } = reply;
    reviewing = !!listing;
    const count = info.compatible.length;
    const choices = el('ul', '', 'compatible');
    for (const tool of info.compatible) {
      const row = el('li');
      const pick = action('', () => configure(item, reply, limits, tool), 'pick-read');
      const text = el('span');
      text.append(el('b', labels[tool.kind]), el('code', tool.name));
      pick.append(icon('code'), text, icon('chevron'));
      row.append(pick);
      choices.append(row);
    }
    const locked = info.names.filter(n => !info.compatible.some(tool => tool.name === n));
    const section = el('details', '', 'unsupported');
    section.open = !count;
    section.hidden = !locked.length;
    const summary = el('summary');
    summary.append(icon('lock'), `Yalnızca listelenebilir · ${locked.length}`, icon('chevron'));
    const others = el('ul', '', 'discovered');
    for (const name of locked) {
      const row = el('li');
      row.append(icon('code'), el('code', name));
      others.append(row);
    }
    section.append(summary, others);
    const description = count ? 'Bir araç seç. Onay vermeden çağrı gönderilmez.' :
      'Bu listede Kenet’in desteklediği ad, şema ve okuma koşullarını birlikte karşılayan araç yok.';
    show('Yerel MCP araçları', target(item, info), el('h3', `Tek seferlik okumaya uygun · ${count} / ${info.names.length}`),
      el('p', description, 'read-intro'), choices, section);
  }

  function configure(item, reply, limits, tool) {
    const form = el('form', '', 'connection-form read-form');
    form.autocomplete = 'off';
    const error = alert();
    const preview = action('İsteği incele', null, 'btn primary');
    preview.type = 'submit';
    const back = action('Geri', () => list(item, reply, limits));
    let values = () => ({});
    if (tool.kind === 'sum') {
      const fields = el('div', '', 'operands');
      const inputs = ['a', 'b'].map((key, i) => {
        const part = el('div');
        const input = el('input');
        input.id = 'operand-' + key;
        input.inputMode = 'numeric';
        input.maxLength = 16;
        input.placeholder = i ? 'Örn. 25' : 'Örn. 17';
        const label = el('label', i ? 'İkinci sayı (b)' : 'İlk sayı (a)');
        label.htmlFor = input.id;
        part.append(label, input);
        fields.append(part);
        return input;
      });
      form.append(fields, el('small', 'En fazla altı basamaklı iki tam sayı gir.'));
      values = () => {
        const invalid = inputs.find(i => !/^-?(0|[1-9]\d*)$/.test(i.value) || Math.abs(Number(i.value)) > limits.max);
        if (invalid) { invalid.focus(); return null; }
        return { a: Number(inputs[0].value), b: Number(inputs[1].value) };
      };
    } else if (tool.kind === 'weather') {
      const label = el('label', 'Örnek şehir');
      const select = el('select');
      select.id = label.htmlFor = 'sample-city';
      for (const city of limits.cities) select.append(new Option(city, city));
      form.append(label, select, el('small', 'Bu bir MCP örneğidir. Gerçek hava verisi sağlamaz.'));
      values = () => ({ location: select.value });
    } else {
      form.append(note('shield', 'Bu araç giriş değeri istemiyor. İsteği incelemek sunucuya çağrı göndermez.'));
    }
    form.append(error, buttons(back, preview));
    form.onsubmit = async event => {
      event.preventDefault();
      if (preview.disabled) return;
      const args = values();
      if (!args) { error.textContent = 'Her iki sayı da −999999 ile 999999 arasında bir tam sayı olmalı.'; return; }
      preview.disabled = back.disabled = true;
      const check = await edit('baglanti_hazirla', { source: item.id, listing: reply.listing, tool: tool.name, values: args });
      if (!check || !form.isConnected || !dialog.open) return;
      if (check.error) return failure(item, check.error);
      confirm(item, check.confirmation);
    };
    show(labels[tool.kind], target(item, reply.inspection), el('code', tool.name, 'route'), form);
    form.querySelector('input, select')?.focus();
  }

  function failure(item, code) {
    reviewing = false;
    const sent = ['uncertain', 'bad_result', 'tool_error'].includes(code);
    show(sent ? 'Sonuç alınamadı' : 'Araç çağrılmadı', note('shield', message(code), 'caution'),
      el('p', item.id === 'example' ? 'Örnek durduruldu. Otomatik tekrar yapılmadı.' :
        'Otomatik tekrar yapılmadı. Yeni bir çağrı için araçları yeniden listeleyip onay vermen gerekir.'), done(item));
  }

  function confirm(item, preview) {
    const { ticket, source, name, kind, args, ttl } = preview;
    const details = el('div', '', 'read-request');
    details.append(el('b', labels[kind]), el('code', name), el('small', 'Gönderilecek değerler'), el('code', JSON.stringify(args)));
    const left = el('small', '', 'proof-time');
    const reject = cancel();
    const run = action('Bir kez çalıştır', async () => {
      if (run.disabled || sending) return;
      run.disabled = sending = true;
      clearInterval(timer);
      run.classList.add('spinning');
      run.replaceChildren(icon('refresh'), 'Bekleniyor…');
      reject.textContent = 'Durdur';
      left.textContent = 'İstek bir kez gönderilebilir. Durdurmak iletilen isteği geri alamaz.';
      const answer = await edit('baglanti_cagir', { source, ticket });
      if (!answer || !run.isConnected || !dialog.open) return;
      sending = reviewing = false;
      if (answer.error) return failure(item, answer.error);
      const read = answer.reading;
      if (read?.name !== name || read.source !== source || read.kind !== kind) return failure(item, 'uncertain');
      receipt(item, preview, read);
    }, 'btn primary');
    const end = performance.now() + ttl;
    const tick = () => {
      const seconds = Math.ceil((end - performance.now()) / 1000);
      if (seconds <= 0) {
        clearInterval(timer);
        run.disabled = true;
        left.textContent = 'Onay süresi doldu. Burayı kapatıp yeniden başla.';
      } else left.textContent = `Onay için ${seconds} sn · İzin kaydedilmez`;
    };
    tick();
    timer = setInterval(tick, 1000);
    show('Tek seferlik izin', target(preview, { name: preview.server, version: preview.version }), details,
      source === 'example' ? note('shield', 'Yalnızca bu istek gönderilir. Ardından geçici örnek sunucu kapatılır.') :
        note('shield', 'Yalnızca güvendiğin sunucuda çalıştır. Kenet araç tanımını yeniden denetler, ancak sunucunun gerçekte ne yaptığını garanti edemez.', 'caution'),
      left, buttons(reject, run));
    reject.focus({ preventScroll: true });
  }

  function receipt(item, preview, reading) {
    const { result, kind, name, ms, at } = reading;
    const box = el('div', '', 'read-result');
    const value = kind === 'sum' ? result.total : kind === 'weather' ? `${result.temperature} °C` : result[kind];
    const summary = kind === 'weather' ? `${preview.args.location} · ${result.condition} · Nem %${result.humidity}` :
      kind === 'sum' ? `${preview.args.a} ${preview.args.b < 0 ? '−' : '+'} ${Math.abs(preview.args.b)}` : labels[kind];
    box.append(el('code', name), el('strong', value), el('span', summary));
    const explanation = kind === 'weather' ? 'Sunucunun örnek verisi; gerçek hava durumu değil.' :
      kind === 'sum' ? 'Sonuç Kenet’in yaptığı hesapla eşleşti.' : 'Değer sunucunun beyanıdır; bağımsız bir sağlık veya kimlik doğrulaması değildir.';
    const time = new Date(at).toLocaleTimeString('tr-TR');
    const end = item.id === 'example' ? 'Örnek kapatıldı' : 'İzin sona erdi';
    show('Yerel MCP yanıtı', target(item, { name: preview.server, version: preview.version }), box,
      el('p', explanation, 'read-intro'), el('small', `${time} · ${ms} ms · 1 çağrı · ${end}`), done(item));
  }

  return { list, dismiss, example };
}
