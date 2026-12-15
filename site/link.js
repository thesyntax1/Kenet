import { $, root, preview, digest, newCode, newTicket, post, eventLine, setCode, stage, message, countdown } from './app.js';

const allowLabel = $('mainLabel').textContent;
const quotaLabel = $('quota').textContent;
const limit = Number(root.dataset.limit);
const offlineInfo = `Son bağlantıdan ${root.dataset.offline} saniye sonra izin kendiliğinden kapanır.`;
// This reference is the entire grant. Never persist it or restore it on reload.
let active = null;

function detach() {
  const previous = active;
  active = null;
  clearTimeout(previous?.timer);
  delete root.dataset.allowed;
  $('timer').hidden = true;
  $('quota').textContent = quotaLabel;
  $('fieldLabel').textContent = 'Test kodu';
  setCode();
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
    stop('İzin kaldırıldı', 'Bu sekme artık isteklere yanıt vermeyecek.');
  } catch {
    stop('Sekme durdu', 'Sunucudan onay alınamadı. ' + offlineInfo, true);
  }
}
function tick() {
  if (!active?.until) return;
  const left = Math.ceil((active.until - Date.now()) / 1000);
  if (left <= 0) {
    release(active).catch(() => {});
    return stop('Süre doldu', 'Yeni istekler için tekrar izin vermen gerekir.');
  }
  countdown(left);
}
function allow() {
  if (active) return;
  if (!window.crypto?.subtle) return stop('Güvenli bağlantı yok', 'HTTPS önizlemesini veya yerel geliştirme adresini kullan.', true);
  active = { ticket: newTicket(), sequence: 0 };
  stage('working', 'Bağlanıyor', 'Bağlanıyor', 'clock', null);
  message('');
  exchange(active, 'allow');
}
function show(kind, status) {
  stage(kind, status, 'İzni kaldır', 'close', revoke);
}
function schedule(session, fast = false) {
  // Only a single poll at a time. Mutating requests are never retried implicitly.
  session.timer = setTimeout(() => exchange(session, 'poll'), fast ? 180 : 1250);
}

async function exchange(session, action, fields = {}) {
  if (session !== active) return;
  try {
    const reply = await post('link/' + action, { ticket: session.ticket, ...fields }, { timeout: 5000 });
    if (session !== active) return;
    const { status, leftMs, sequence, nonce } = reply;
    if (status === 'busy') return stop('Başka sekme bağlı', 'Önce izin verdiğin sekmede “İzni kaldır”a bas.');
    if (status === 'limited') return stop('Deneme sınırı', 'Kısa sürede çok fazla izin açıldı. Biraz sonra tekrar dene.');
    if (status === 'closed') return stop('İzin sona erdi', 'Süre dolmuş veya sekmenin bağlantısı kesilmiş olabilir.');
    if (status === 'stale') return schedule(session, true);
    if (!Number.isFinite(leftMs) || !Number.isSafeInteger(sequence) || sequence < session.sequence || sequence > limit) {
      throw new Error('Geçersiz durum');
    }
    session.until = Math.min(session.until ?? Infinity, Date.now() + leftMs);
    tick();
    if (session !== active) return;
    root.dataset.allowed = 'true';
    $('quota').textContent = `${sequence} / ${limit} istek`;
    const state = `${sequence}:${status}`;
    if (session.state === state) return schedule(session, ['posted', 'confirmed'].includes(status));
    session.state = state;

    if (status === 'idle') {
      show('waiting', 'İzin açık');
      message('info', 'İstek bekleniyor.', preview
        ? 'Bu sekmeyi açık bırak. Kodu sohbete yazmana gerek yok.'
        : 'İkinci bir terminalde npm run request çalıştır. Her çağrıda yeni bir test kodu üretilir.');
      eventLine('Bu sekme otomatik test isteklerine açıldı.');
      return schedule(session);
    }
    if (status === 'failed') {
      session.sequence = sequence;
      session.code = null;
      setCode();
      $('fieldLabel').textContent = 'Test kodu';
      show('error', 'Doğrulanamadı');
      const reasons = { mismatch: 'Özetler eşleşmedi.', timeout: 'Yanıt süresi doldu.', cancelled: 'İstemci isteği iptal etti.' };
      const reason = reasons[reply.failure] ?? 'İstek tamamlanamadı.';
      message('bad', `${sequence}. istek başarısız.`, reason + (sequence === limit ? ' İstek sınırına ulaşıldı.' : ' İzin hâlâ açık.'));
      eventLine(`${sequence}. istek: ${reason}`);
      return schedule(session);
    }
    if (status === 'requested') {
      if (sequence <= session.sequence || !/^[a-f0-9]{32}$/.test(nonce)) throw new Error('Geçersiz istek');
      session.sequence = sequence;
      session.nonce = nonce;
      session.proved = false;
      session.code = newCode();
      $('fieldLabel').textContent = 'Test kodu';
      setCode(session.code);
      show('working', 'Doğrulanıyor');
      message('info', `${sequence}. istek alındı.`, 'Kodun MCP istemcisine ulaştığı doğrulanıyor.');
      eventLine(`${sequence}. istek için tarayıcıda yeni kod üretildi.`);
      return exchange(session, 'answer', { nonce, code: session.code });
    }
    if (!session.code || session.nonce !== nonce || session.sequence !== sequence) throw new Error('İstek eşleşmedi');
    if (status === 'posted' || status === 'confirmed') return schedule(session, true);
    if (status === 'checking') {
      const proof = await digest(`kenet:2:${await digest(session.ticket)}:${nonce}:${session.code}`);
      if (session !== active) return;
      session.proved = true;
      return exchange(session, 'confirm', { nonce, proof });
    }
    if (status !== 'matched' || !session.proved) throw new Error('Alındı doğrulanamadı');
    show('success', 'Kod eşleşti');
    $('fieldLabel').textContent = 'Son test kodu';
    message('ok', `${sequence}. istek doğrulandı.`, sequence === limit
      ? 'İstek sınırına ulaşıldı. Bu izinle başka kod üretilemez.'
      : 'MCP istemcisi bu kodu aldı. Sonraki istek için yeniden izin vermen gerekmiyor.');
    eventLine(`${sequence}. istek: MCP istemcisinin aldığı kod doğrulandı.`);
    schedule(session);
  } catch {
    if (session !== active) return;
    release(session).catch(() => {});
    stop('Bağlantı kesildi', 'Otomatik yanıtlar durdu. ' + offlineInfo, true);
  }
}

window.addEventListener('pagehide', () => {
  if (!active) return;
  release(active).catch(() => {});
  stop('İzin kapalı', 'Sayfadan ayrıldığında izin bu sekmede saklanmaz.');
});
setInterval(tick, 1000);
stage('idle', 'İzin kapalı', allowLabel, 'arrow', allow);
