'use strict';
const $ = id => document.getElementById(id);
const root = document.documentElement;
const preview = root.dataset.mode === 'preview';
const defaultIntro = $('introLine').textContent;
const slots = document.querySelectorAll('.value b');
const key = 'kenet:trial:0';
const clock = new Intl.DateTimeFormat('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
const enc = new TextEncoder();
const hex = bytes => Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
const digest = async s => hex(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s))));
let session = null;
let until = 0;
let busy = false;
let later;
let nextAction;

function eventLine(text) {
  const row = document.createElement('li');
  const when = document.createElement('time');
  when.textContent = clock.format(new Date());
  row.append(when, document.createTextNode(text));
  $('log').append(row);
  if ($('log').childElementCount > 30) $('log').firstElementChild.remove();
}
function store() {
  // Third-party iframes can deny storage; the test still works within this page.
  try {
    if (session) sessionStorage.setItem(key, JSON.stringify({ ...session, until }));
    else sessionStorage.removeItem(key);
  } catch { /* in-memory only */ }
}
function setCode(value = '') {
  slots.forEach((node, index) => { node.textContent = value[index] ?? '–'; });
  const box = slots[0].parentNode;
  box.classList.toggle('set', !!value);
  box.setAttribute('aria-label', value ? 'Test kodu ' + value.split('').join(' ') : 'Henüz kod üretilmedi');
}
function stage(kind, status, label, icon, act) {
  root.dataset.stage = kind;
  $('introLine').textContent = kind === 'waiting' && preview ? 'Kodu paylaşma. Sohbete yalnızca “hazır” yaz ve okuma için bekle.' : defaultIntro;
  $('status').textContent = status;
  $('mainLabel').textContent = label;
  $('main').querySelector('use').setAttribute('href', '#' + icon);
  $('cancel').hidden = kind !== 'waiting';
  nextAction = act;
  $('main').disabled = !act;
}
function message(kind, title = '', body = '') {
  const box = $('notice');
  box.replaceChildren();
  box.hidden = !title;
  if (!title) return;
  box.dataset.kind = kind;
  const heading = document.createElement('strong');
  heading.textContent = title;
  box.append(heading, document.createTextNode(' ' + body));
}
function clear() {
  clearTimeout(later);
  $('timer').hidden = true;
  session = null;
  until = 0;
  setCode();
  store();
}
function stopped(reason, info) {
  clear();
  stage('stopped', reason, 'Yeni test', 'refresh', start);
  message('mute', reason + '.', info);
  eventLine(reason + '.');
}
function tick() {
  if (!until) return;
  const seconds = Math.max(0, Math.ceil((until - Date.now()) / 1000));
  if (!seconds && !busy) return stopped('Süre doldu', 'Önceki örnek artık kullanılmaz. Yeni bir kod oluşturabilirsin.');
  if (!session || root.dataset.stage === 'success') return;
  $('timer').hidden = false;
  $('timer').classList.toggle('ending', seconds < 60);
  $('left').textContent = [Math.floor(seconds / 60), seconds % 60].map(v => String(v).padStart(2, '0')).join(':');
}
function generate() {
  // Reject the partial range to avoid a modulo bias; preserve leading zeros.
  let n;
  do { n = crypto.getRandomValues(new Uint32Array(1))[0]; } while (n >= 4_200_000_000);
  return { ticket: hex(crypto.getRandomValues(new Uint8Array(24))), code: String(n % 100_000_000).padStart(8, '0') };
}
async function post(action, data) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 12_000);
  try {
    const response = await fetch('/api/' + action, {
      method: 'POST', cache: 'no-store', mode: 'same-origin', signal: ctrl.signal,
      headers: { 'Content-Type': 'application/json', 'X-Kenet-Test': '1' },
      body: JSON.stringify(data)
    });
    const payload = await response.json();
    if (![200,409,429].includes(response.status) || !payload.status) throw new Error('Sunucu yanıt veremedi.');
    return payload;
  } finally { clearTimeout(timer); }
}
function start() {
  if (busy) return;
  clear();
  if (!window.crypto?.subtle) {
    stage('error', 'Güvenli bağlam yok', 'Tekrar dene', 'refresh', start);
    message('bad', 'Tarayıcı güvenli kod üretimine izin vermedi.', 'HTTPS önizlemesini veya yerel geliştirme adresini kullan.');
    return;
  }
  session = generate();
  until = Date.now() + 900_000;
  store();
  eventLine('Tarayıcıda sentetik kod oluşturuldu.');
  stage('working', 'Gönderiliyor', 'Gönderiliyor', 'clock', null);
  message('');
  request('submit');
}
function checkLater() {
  clearTimeout(later);
  later = setTimeout(() => request('status'), document.hidden ? 6000 : 2200);
}
function awaiting() {
  if (root.dataset.stage !== 'waiting') {
    eventLine('Test kodu önizleme sunucusuna ulaştı. Tek okuma bekleniyor.');
    stage('waiting', 'Okuma bekleniyor', 'Sohbetsiz dene', 'terminal', () => request('try-locally'));
    if (preview) message('info', 'Kod sadece bir kez okunabilir.', '“Sohbetsiz dene”ye basarsan kodu asistan yerine test uygulaması okur.');
    else message('info', 'İkinci bir terminalde npm run read çalıştır.', 'Alternatif olarak “Sohbetsiz dene” ile MCP istemcisini buradan çalıştırabilirsin.');
  }
  checkLater();
}
async function result(payload) {
  if (payload.status === 'seen') {
    clearTimeout(later);
    const proof = await digest(`kenet:0:${await digest(session.ticket)}:${session.code}`);
    if (payload.proof !== proof || !['terminal','local'].includes(payload.via)) {
      stage('error','Eşleşmedi','Yeni test','refresh',start);
      message('bad', 'Özetler farklı.', 'Okuma doğrulanmadı.');
      eventLine('Özet uyuşmazlığı: test başarısız.');
      return;
    }
    setCode(session.code);
    $('timer').hidden = true;
    until = Date.now() + payload.leftMs;
    store();
    stage('success','Kod eşleşti','Yeni test','refresh',start);
    if (payload.via === 'local') {
      message('ok', 'Yerel test başarılı.', 'Sunucudaki MCP istemcisi kodun aynısını aldı. Bu denemede sohbet asistanı kodu okumadı.');
    } else {
      message('ok', 'Kod tek seferde okundu.', preview ? 'Sohbet yanıtındaki sekiz rakamı bu ekrandakilerle karşılaştır.' : 'Terminaldeki sekiz rakamı bu ekrandakilerle karşılaştır.');
    }
    eventLine('MCP yanıtı doğrulandı: ' + (payload.via === 'local' ? 'yerel otomatik test.' : 'terminal istemcisi.'));
    return;
  }
  if (payload.status === 'lost') return stopped('Okuma doğrulanamadı', 'İstemciden alındı kaydı gelmedi. Aynı kod tekrar okunmayacak.');
  if (payload.status === 'gone') return stopped('Test bulunamadı', 'Oturum kapatılmış veya kodun süresi dolmuş olabilir.');
  if (payload.status === 'cancelled') return stopped('İptal edildi', 'Bekleyen kod silindi.');
  if (payload.status === 'busy') return stopped('Test sürüyor', 'Diğer sekmedeki testi bitir veya en fazla 15 dakika sonra tekrar dene.');
  if (payload.status === 'limited') return stopped('Deneme sınırı', 'Kısa süre içinde çok fazla deneme yapıldı. Birkaç dakika bekle.');
  if (payload.status === 'replay') return checkLater();
  if (!['pending','taken'].includes(payload.status) || !Number.isFinite(payload.leftMs)) throw new Error('Bilinmeyen durum');
  until = Date.now() + payload.leftMs;
  store();
  tick();
  setCode(session.code);
  if (payload.status === 'pending') return awaiting();
  stage('working', 'Doğrulanıyor', 'Doğrulanıyor', 'clock', null);
  message('info', 'MCP aracı kodu aldı.', 'İstemcinin alındı kaydı bekleniyor.');
  checkLater();
}
async function request(action) {
  if (!session || busy) return;
  clearTimeout(later);
  busy = true;
  if (action === 'try-locally') {
    stage('working', 'Yerel test', 'Okunuyor', 'clock', null);
    message('info', 'Yerel MCP istemcisi okuma yapıyor…');
    eventLine('Yerel MCP testi kullanıcı tarafından seçildi.');
  }
  if (action === 'cancel') stage('working','İptal ediliyor','Bekle','clock',null);
  try {
    const body = action === 'submit' ? session : { ticket: session.ticket };
    await result(await post(action, body));
  } catch {
    stage('error', 'Bağlantı hatası', 'Durumu kontrol et', 'refresh', () => request('status'));
    message('bad', 'Sonuç doğrulanamadı.', 'Durumu kontrol etmek yeni bir okuma başlatmaz.');
    eventLine('Sunucu veya doğrulama hatası. Başarı kaydedilmedi.');
  } finally { busy = false; }
}
$('main').addEventListener('click', () => nextAction?.());
$('cancel').addEventListener('click', () => request('cancel'));
$('history').addEventListener('click', () => $('events').showModal());
$('explain').addEventListener('click', () => $('guide').showModal());
for (const modal of document.querySelectorAll('dialog')) {
  modal.querySelector('.dismiss').addEventListener('click', () => modal.close());
  modal.addEventListener('click', e => {
    if (e.target !== modal) return;
    const rect = modal.getBoundingClientRect();
    if (e.x < rect.left || e.x > rect.right || e.y < rect.top || e.y > rect.bottom) modal.close();
  });
}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && root.dataset.stage === 'waiting') request('status');
});
setInterval(tick, 1000);
eventLine('Deney ekranı hazır.');
stage('idle', 'Teste hazır', 'Testi başlat', 'arrow', start);
try {
  const old = JSON.parse(sessionStorage.getItem(key));
  if (old && /^[a-f0-9]{48}$/.test(old.ticket) && /^\d{8}$/.test(old.code) && old.until > Date.now()) {
    session = { ticket: old.ticket, code: old.code };
    until = old.until;
    stage('working','Kontrol ediliyor','Bekle','clock',null);
    request('status');
  } else store();
} catch { /* Session storage may not be available. */ }
