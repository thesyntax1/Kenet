import { $, root, preview, digest, newTicket, eventLine, stage, message, countdown } from './app.js';
import { sampleById, validSelection } from './samples.js';
import { createChoices, selectedTools, lockSelection, display, generate } from './choices.js';
import { post } from './transport.js';
import { createExchange } from './session.js';

const allowLabel = $('mainLabel').textContent;
const quotaLabel = $('quota').textContent;
const limit = Number(root.dataset.limit);
const offlineMs = Number(root.dataset.offline) * 1000;
const offlineInfo = `Son bağlantıdan ${root.dataset.offline} saniye sonra izin kendiliğinden kapanır.`;
let active = null;

function detach() {
  const previous = active;
  active = null;
  previous?.controller.abort();
  clearTimeout(previous?.timer);
  delete root.dataset.allowed;
  delete root.dataset.listed;
  $('timer').hidden = true;
  $('quota').textContent = quotaLabel;
  $('contact').textContent = 'Kapalı';
  $('simulate').disabled = false;
  $('simulate').checked = false;
  lockSelection(null);
  return previous;
}
function stop(title, info, error = false) {
  detach();
  stage(error ? 'error' : 'stopped', title, allowLabel, 'arrow', allow);
  message(error ? 'bad' : 'mute', title + '.', info);
  eventLine(title + '.');
}
function release(session) {
  return post('link/revoke', { ticket: session.ticket }, { keepalive: true, timeout: 3500 });
}
async function revoke() {
  if (!active) return;
  // Stop producing answers immediately, even if a poll or hash is in flight.
  const previous = detach();
  stage('working', 'Kapatılıyor', 'Kapatılıyor', 'clock', null);
  message('');
  try {
    const reply = await release(previous);
    if (reply.status !== 'closed') throw new Error('İzin durumu belirsiz');
    stop('İzin kaldırıldı', 'Sonuçlar temizlendi. İstersen farklı araçlar seçebilirsin.');
  } catch {
    stop('Sekme durdu', 'Sunucudan onay alınamadı. ' + offlineInfo, true);
  }
}
function end(title, info, error = false) {
  release(active).catch(() => {});
  stop(title, info, error);
}
function tick() {
  if (!active?.until) return;
  const left = Math.ceil((active.until - Date.now()) / 1000);
  if (left <= 0) return end('Süre doldu', 'Yeni istekler için tekrar izin vermen gerekir.');
  countdown(left);
  const age = Math.max(0, Date.now() - active.contact);
  $('contact').textContent = age < 1000 ? 'Şimdi' : `${Math.floor(age / 1000)} sn önce`;
}
function allow() {
  const tools = selectedTools();
  if (active || !validSelection(tools)) return;
  if (!window.crypto?.subtle) return stop('Güvenli bağlantı yok', 'HTTPS önizlemesini veya yerel geliştirme adresini kullan.', true);
  const controller = new AbortController();
  const ticket = newTicket();
  const simulate = $('simulate').checked;
  const step = createExchange({ ticket, tools, simulate, generate, digest, limit, offlineMs, signal: controller.signal });
  active = { ticket, tools, controller, step, simulate, recoveries: 0 };
  $('simulate').disabled = true;
  $('contact').textContent = 'Bekliyor';
  $('verified').textContent = '0 / 0';
  $('recovered').textContent = '0';
  lockSelection(tools);
  stage('working', 'Bağlanıyor', 'Bağlanıyor', 'clock', null);
  message('');
  exchange(active);
}
function show(kind, status) {
  stage(kind, status, 'İzni kaldır', 'close', revoke);
}
function waiting(session) {
  show('waiting', 'İzin açık');
  if (session.listed) {
    const alias = { code: 'kod', color: 'renk', dice: 'zar' }[session.tools[0]];
    message('info', `İstemci ${session.tools.length} aracı keşfetti.`, preview
      ? 'İstek bekleniyor. Sonucu sohbete yazmana gerek yok.' : `Örnek çağrı: npm run request -- ${alias}`);
  } else {
    message('info', 'İzinli liste hazır.', preview
      ? 'Bu sekmeyi açık bırak. MCP istemcisinin listeyi alması bekleniyor.'
      : 'Başka bir terminalde npm run tools çalıştır. Listeleme istek hakkından düşmez.');
  }
}
function render(session, state) {
  const { status, sequence, tool, result } = state;
  if (status === 'recovering') {
    show('recovering', 'Kontrol ediliyor');
    if (state.simulated) {
      session.dropped = session.sequence;
      eventLine('Kesinti testi: İlk onay yanıtı yok sayıldı.');
    } else if (state.attempt === 1) eventLine('Sunucudan yanıt alınamadı. Durum kontrol ediliyor.');
    message('warn', state.simulated ? 'Kesinti testi sürüyor.' : 'Bağlantı bekleniyor.',
      'Aynı iznin durumu kontrol ediliyor. Araç yeniden çalıştırılmayacak.');
    return;
  }
  session.until = state.until;
  session.contact = state.contact;
  session.sequence = sequence;
  tick();
  if (active !== session) return;
  if (!root.dataset.allowed) {
    root.dataset.allowed = 'true';
    eventLine('İzin verildi: ' + session.tools.map(id => sampleById(id).title).join(', ') + '.');
    if (session.simulate) eventLine('Kesinti testi açık. İlk onay yanıtı yok sayılacak.');
  }
  if (state.listed && !session.listed) {
    session.listed = true;
    root.dataset.listed = 'true';
    eventLine('MCP istemcisi izinli araç listesini aldı.');
  }
  if (state.recovered) {
    $('recovered').textContent = String(++session.recoveries);
    eventLine('Bağlantı geri geldi. Sunucudaki istek durumu kontrol edildi.');
  }
  if (state.resending) eventLine(`${sequence}. istek: Aynı ${status === 'requested' ? 'yanıt' : 'özet'} yeniden gönderiliyor.`);
  if (result) {
    display(result.tool, result.verified ? 'matched' : 'failed', result.value);
    eventLine(`${result.sequence}. istek: “${sampleById(result.tool).title}” sonucu ${result.verified ? 'doğrulandı' : 'doğrulanamadı'}.`);
    if (result.verified && result.sequence === session.dropped) {
      session.testPassed = true;
      eventLine('Kesinti testi geçti. Aynı isteğin alındısı bulundu.');
    }
  }
  $('quota').textContent = `${sequence} / ${limit} istek`;
  $('verified').textContent = `${state.verified} / ${sequence}`;
  const key = `${sequence}:${status}:${state.listed}`;
  const unchanged = session.state === key;
  if (unchanged && !state.recovered) return;
  session.state = key;
  if (status === 'idle') return waiting(session);
  const title = sampleById(tool).title;
  if (status === 'failed') {
    display(tool, 'failed');
    show('error', 'Doğrulanamadı');
    const reasons = { mismatch: 'Özetler eşleşmedi.', timeout: 'Yanıt süresi doldu.', cancelled: 'İstemci isteği iptal etti.' };
    const reason = reasons[state.failure] ?? 'İstek tamamlanamadı.';
    message('bad', `${sequence}. istek doğrulanamadı.`, reason + ' Araç yeniden çalıştırılmadı.');
    if (!unchanged) eventLine(`${sequence}. istek: ${title} · ${reason}`);
    return;
  }
  if (status === 'matched') {
    show('success', 'Doğrulandı');
    const detail = sequence === limit ? 'İstek sınırına ulaşıldı.' : session.testPassed
      ? 'Kesinti testi geçti. Atlanan yanıt için araç yeniden çalıştırılmadı.'
      : `MCP istemcisi “${title}” kartındaki sonucu aldı.`;
    message('ok', `${sequence}. istek doğrulandı.`, detail);
    return;
  }
  if (state.created) eventLine(`${sequence}. istek: “${title}” çalıştırıldı.`);
  display(tool, 'checking');
  show('working', 'Doğrulanıyor');
  message('info', `${sequence}. istek · ${title}`, 'MCP istemcisinin sonucu aldığı doğrulanıyor.');
}

async function exchange(session) {
  if (session !== active) return;
  try {
    const state = await session.step();
    if (session !== active) return;
    if (state.status === 'busy') return stop('Başka sekme bağlı', 'Önce izin verdiğin sekmede “İzni kaldır”a bas.');
    if (state.status === 'limited') return stop('Deneme sınırı', 'Kısa sürede çok fazla izin açıldı. Biraz sonra tekrar dene.');
    if (state.status === 'closed') return stop('İzin sona erdi', 'Sunucuda etkin izin yok. Kendiliğinden yeni izin açılmadı.');
    if (state.status === 'expired') return end('Süre doldu', 'Yeni istekler için tekrar izin vermen gerekir.');
    if (state.status === 'lost') return end('Bağlantı kesildi', 'Otomatik yanıtlar durdu. ' + offlineInfo, true);
    render(session, state);
    if (session === active) session.timer = setTimeout(() => exchange(session), state.delay);
  } catch {
    if (session === active) end('Durum doğrulanamadı', 'Otomatik yanıtlar durdu. ' + offlineInfo, true);
  }
}

$('simulate').addEventListener('change', () => {
  if ($('simulate').checked) {
    message('info', 'Kesinti testi açık.', 'İlk onay yanıtını bu sekme yok sayacak. Kenet yeni bir sonuç üretmeden aynı isteğin alındısını arayacak.');
  } else message('');
});
window.addEventListener('pagehide', () => {
  if (active) end('İzin kapalı', 'Sayfadan ayrıldığında izin bu sekmede saklanmaz.');
});
setInterval(tick, 1000);
stage('idle', 'İzin kapalı', allowLabel, 'arrow', allow);
createChoices();
