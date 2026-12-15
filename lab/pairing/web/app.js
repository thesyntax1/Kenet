const $ = id => document.getElementById(id);
const preview = document.body.dataset.mode === 'preview';
const steps = [...$('steps').children];
const actions = [...document.querySelectorAll('.actions .btn')];
const loading = document.querySelector('.loading');
const iconOf = item => item.querySelector('use');
const original = steps.map(step => ({ icon: iconOf(step).getAttribute('href'), text: step.querySelector('p').textContent }));
const complete = ['verified', 'declined', 'cancelled', 'expired', 'failed'];
const pending = { preparing: 'Hazırlanıyor…', reading: 'Okunuyor…', declining: 'Reddediliyor…', stopping: 'Durduruluyor…', checking: 'Kontrol ediliyor…' };
const screens = {
  ready: [$('badge').textContent, '', $('headline').textContent, $('description').textContent],
  preparing: ['Hazırlanıyor', 'live', 'İstek imzalanıyor', 'Geçici anahtarlar hazırlanıyor. Henüz okuma yapılmıyor.'],
  waiting: ['Onay bekliyor', 'ask', 'Açık görev sayısı okunsun mu?', preview
    ? 'Örnek sayı burada görünür. Asistan da deneme çıktısından okuyabilir.'
    : 'İzin verirsen örnek sayı burada ve provanın terminal çıktısında görünür.'],
  reading: ['Onay gönderildi', 'live', 'Atlas okunuyor', 'Tek seferlik okuma için imzalı yanıt bekleniyor.'],
  declining: ['Kapatılıyor', '', 'İstek reddediliyor', 'Okuma yapılmadan deneme sonlandırılıyor.'],
  stopping: ['Kapatılıyor', '', 'İptal bekleniyor', 'İşlemin durumu kontrol ediliyor. Otomatik tekrar yapılmaz.'],
  verified: ['Doğrulandı', 'ok', ' açık görev', preview
    ? 'İmza doğrulandı, izin kapandı. Sayı yerine sohbete “kontrol et” yazabilirsin.'
    : 'İmzalı yanıt bu istekle eşleşti. Tek kullanımlık izin kapandı.'],
  declined: ['Reddedildi', '', 'İstek reddedildi', 'Atlas okunmadı. Bu istekle tekrar izin alınamaz.'],
  cancelled: ['İptal edildi', '', 'Prova iptal edildi', 'İstek kapatıldı. Yeni bir okuma için yeni bir onay gerekir.'],
  expired: ['Süre doldu', 'ask', 'İstek süresi doldu', '60 saniye içinde izin verilmedi. Atlas okunmadı.'],
  failed: ['Doğrulanamadı', 'error', 'Sonuç alınamadı', 'İstek tamamlanamadı. Okuma otomatik olarak tekrarlanmadı.'],
  busy: ['Meşgul', 'ask', 'Başka bir prova sürüyor', 'Aynı anda tek istek işlenir. Açık provayı kapat veya bir dakika sonra tekrar dene.'],
  rate: ['Sınır doldu', 'ask', 'Kısa bir ara ver', 'Bir dakikada en fazla sekiz istek hazırlanabilir. Yeni bir istek oluşturulmadı.'],
  lost: ['Belirsiz', 'ask', 'Yanıt doğrulanamadı', 'Yalnızca bu isteğin durumunu kontrol edebilirsin. Araç yeniden çalıştırılmaz.'],
  gone: ['Kayıt yok', '', 'İstek artık bulunamıyor', 'Sonuç doğrulanamadı. Biten istekler iki dakika sonra sunucudan silinir.'],
  checking: ['Kontrol ediliyor', 'live', 'Durum kontrol ediliyor', 'Yalnızca mevcut isteğin durumu sorgulanıyor.']
};
const random = length => Array.from(crypto.getRandomValues(new Uint8Array(length)), n => n.toString(16).padStart(2, '0')).join('');
const owner = random(24);
let phase, job, version = 0, countdown, poll;

function progress() {
  const approved = job?.approved || phase === 'reading';
  const done = phase === 'verified' ? 4 : approved ? 2 : job?.reference ? 1 : 0;
  const stopped = complete.includes(phase) || phase === 'gone';
  const messages = ['İstek imzalandı ve denetlendi.', 'Bir kez izin verildi.', 'Örnek sayı bir kez okundu.', 'Yanıt doğru isteğe ait.'];
  const skipped = ['', 'İzin verilmedi.', 'Araç çağrılmadı.', 'Yanıt alınmadı.'];
  if (phase === 'waiting') messages[1] = 'Kararın bekleniyor.';
  if (phase === 'reading') messages[2] = 'Tek okuma için yanıt bekleniyor.';
  $('progress').textContent = `${done} / 4`;
  $('progress').setAttribute('aria-label', `${done} / 4 adım tamamlandı`);
  steps.forEach((step, i) => {
    const current = i === done;
    step.className = i < done ? 'done' : current && stopped ? 'stalled' : current ? 'current' : '';
    const icon = i < done ? '#check' : current && stopped ? '#x' : original[i].icon;
    iconOf(step).setAttribute('href', icon);
    if (step.className === 'current') step.setAttribute('aria-current', 'step');
    else step.removeAttribute('aria-current');
    let text = i < done || (current && ['waiting', 'reading'].includes(phase)) ? messages[i] : original[i].text;
    if (current && stopped) text = screens[phase][0] + '.';
    if (stopped && i > done) text = phase === 'gone' ? 'Kayıt bulunamadı.' : skipped[i];
    step.querySelector('p').textContent = text;
  });
}

function render(next, count) {
  clearInterval(countdown);
  clearTimeout(poll);
  phase = next;
  document.body.dataset.phase = phase;
  const [badge, tone, title, description] = screens[phase];
  $('badge').textContent = badge;
  $('badge').dataset.tone = tone;
  $('headline').textContent = title;
  if (phase === 'verified') {
    const value = document.createElement('strong');
    value.textContent = count;
    $('headline').prepend(value);
  }
  const afterApproval = job?.approved && ['cancelled', 'failed', 'expired'].includes(phase);
  let hint = description;
  if (afterApproval) hint = 'Okuma gönderilmiş olabilir. Sonuç yayımlanmadı ve istek tekrarlanmadı.';
  if (phase === 'verified' && job.cancelSent) hint = 'İptal ulaşmadan önce sonuç doğrulanmıştı. İzin kapandı.';
  $('description').textContent = hint;
  $('reference').textContent = job?.reference ? '#' + job.reference : '';
  $('detail-ref').textContent = job?.reference ?? 'Henüz yok';
  $('clock').textContent = '60 saniye';
  progress();
  for (const button of actions) button.hidden = true;
  if (phase === 'ready') $('prepare').hidden = false;
  else if (phase === 'waiting') {
    $('approve').hidden = $('decline').hidden = false;
    $('approve').disabled = true;
    const tick = () => {
      const now = performance.now();
      const seconds = Math.ceil(Math.max(0, job.deadline - now) / 1000);
      $('clock').textContent = seconds === 60 ? '01:00' : '00:' + String(seconds).padStart(2, '0');
      $('approve').disabled = now < job.canApprove || seconds === 0;
      if (!seconds) request('durum');
    };
    countdown = setInterval(tick, 200);
    tick();
  } else if (phase === 'lost') {
    $('recover').hidden = false;
    $('cancel').hidden = false;
  } else if (pending[phase]) {
    loading.hidden = false;
    $('working').textContent = pending[phase];
    $('cancel').hidden = !['preparing', 'reading'].includes(phase);
  } else $('reset').hidden = false;
}

function remember() {
  const item = document.createElement('li');
  const time = document.createElement('time');
  time.textContent = new Date().toLocaleTimeString('tr-TR');
  const code = document.createElement('code');
  code.textContent = job.reference ? '#' + job.reference : '—';
  const badge = $('badge').cloneNode(true);
  badge.removeAttribute('id');
  item.append(time, code, badge);
  const list = $('events');
  list.prepend(item);
  if (list.children.length > 8) list.lastElementChild.remove();
  $('empty').hidden = true;
}

function headers() {
  return { 'X-Kenet-Owner': owner, 'X-Kenet-Operation': job.id };
}

function receive(data, action) {
  if (typeof data.approved !== 'boolean' || (data.approved && !job.requested) ||
      (job.reference && job.reference !== data.reference) ||
      (data.reference !== undefined && (typeof data.reference !== 'string' || !/^[0-9A-F]{8}$/.test(data.reference)))) throw Error();
  job.reference = data.reference;
  job.approved = data.approved;
  if (complete.includes(data.status)) {
    if (data.status === 'verified' && (!job.reference || !job.approved || !Number.isInteger(data.openTasks) ||
        data.openTasks < 1 || data.openTasks > 99)) throw Error();
    job = { ended: true, approved: data.approved, reference: data.reference, cancelSent: job.cancelSent };
    render(data.status, data.openTasks);
    remember();
  } else if (data.status === 'waiting' && data.remainingMs > 0) {
    // A lost decision response must not turn into a second approval.
    if (job.decided) {
      if (action !== 'durum' || job.cancelSent) throw Error();
      return request('iptal');
    }
    if (!job.reference || !/^[a-f0-9]{32}$/.test(data.confirmation) ||
        !Number.isInteger(data.remainingMs) || data.remainingMs > 60_000) throw Error();
    job.confirmation = data.confirmation;
    job.deadline = performance.now() + data.remainingMs;
    job.canApprove = performance.now() + 350;
    render('waiting');
  } else if (['preparing', 'reading', 'declining', 'stopping', 'waiting'].includes(data.status)) {
    if (performance.now() >= job.pollUntil) throw Error();
    render(data.status === 'waiting' ? 'checking' : data.status);
    poll = setTimeout(() => request('durum'), 450);
  } else throw Error();
}

async function request(action) {
  if (!job || job.ended) return;
  const fields = headers();
  if (action === 'onay' || action === 'reddet') {
    if (!job.confirmation || phase !== 'waiting') return;
    fields['X-Kenet-Confirmation'] = job.confirmation;
    job.confirmation = undefined;
    job.requested = action === 'onay';
    job.decided = true;
  }
  const current = ++version;
  if (action === 'iptal') {
    job.decided = true;
    job.cancelSent = true;
    job.confirmation = undefined;
  }
  if (action !== 'durum' || phase === 'lost' || phase === 'waiting') {
    render({ istek: 'preparing', onay: 'reading', reddet: 'declining', iptal: 'stopping', durum: 'checking' }[action]);
  }
  try {
    const response = await fetch('/api/' + action, {
      method: action === 'durum' ? 'GET' : 'POST', headers: fields, mode: 'same-origin', cache: 'no-store',
      redirect: 'error', signal: AbortSignal.timeout(24_000)
    });
    const data = await response.json();
    if (version !== current) return;
    if (response.ok) receive(data, action);
    else if (action === 'istek' && ['busy', 'rate'].includes(data.error)) {
      job.ended = true;
      render(data.error);
    } else if (response.status === 410) {
      job.ended = true;
      render('gone');
    } else if (data.error === 'spent' && action !== 'durum') request('durum');
    else render('lost');
  } catch {
    if (current === version) render('lost');
  }
}

$('prepare').disabled = false;
$('prepare').onclick = () => {
  if (phase !== 'ready') return;
  job = { id: random(16), pollUntil: performance.now() + 80_000 };
  request('istek');
};
$('approve').onclick = event => {
  if (event.detail < 2 && phase === 'waiting' && performance.now() >= job.canApprove) {
    request(performance.now() < job.deadline ? 'onay' : 'durum');
  }
};
$('decline').onclick = () => request('reddet');
$('cancel').onclick = () => request('iptal');
$('recover').onclick = () => request('durum');
$('reset').onclick = () => {
  if (!job?.ended) return;
  job = undefined;
  render('ready');
  $('prepare').focus();
};
window.addEventListener('pagehide', () => {
  version++;
  clearInterval(countdown);
  clearTimeout(poll);
  if (job && !job.ended) fetch('/api/iptal', { method: 'POST', headers: headers(), keepalive: true, mode: 'same-origin', redirect: 'error' }).catch(() => {});
});
window.addEventListener('pageshow', event => { if (event.persisted) location.reload(); });

for (const button of document.querySelectorAll('[data-open]')) {
  button.onclick = () => $(button.dataset.open).showModal();
}
for (const dialog of document.querySelectorAll('dialog')) {
  dialog.querySelector('.close').onclick = () => dialog.close();
  dialog.onclick = event => {
    const r = dialog.getBoundingClientRect();
    if (event.target === dialog && (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom)) dialog.close();
  };
}
$('copy-mail').onclick = async () => {
  const message = $('mail-body');
  try {
    await navigator.clipboard.writeText(message.textContent);
    $('copy-status').textContent = 'Mesaj metni kopyalandı. Hiçbir şey gönderilmedi.';
  } catch {
    const range = document.createRange();
    range.selectNodeContents(message);
    const selection = getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    $('copy-status').textContent = 'Metin seçildi. Kopyalamak için cihazının kopyala komutunu kullan.';
  }
};
render('ready');
