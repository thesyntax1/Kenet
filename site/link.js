import { $, root, preview, digest, newTicket, post, eventLine, stage, message, countdown } from './app.js';
import { proofText, sampleById, validSelection } from './samples.js';
import { createChoices, selectedTools, lockSelection, display, generate } from './choices.js';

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
  delete root.dataset.listed;
  $('timer').hidden = true;
  $('quota').textContent = quotaLabel;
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
  const tools = selectedTools();
  if (active || !validSelection(tools)) return;
  if (!window.crypto?.subtle) return stop('Güvenli bağlantı yok', 'HTTPS önizlemesini veya yerel geliştirme adresini kullan.', true);
  active = { ticket: newTicket(), tools, sequence: 0 };
  lockSelection(tools);
  stage('working', 'Bağlanıyor', 'Bağlanıyor', 'clock', null);
  message('');
  exchange(active, 'allow', { tools });
}
function show(kind, status) {
  stage(kind, status, 'İzni kaldır', 'close', revoke);
}
function schedule(session, fast = false) {
  // Only a single poll at a time. Mutating requests are never retried implicitly.
  session.timer = setTimeout(() => exchange(session, 'poll'), fast ? 180 : 1250);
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
function finishResult(session, matchedSequence) {
  // The next request may arrive before the tab polls the previous receipt.
  // Never infer success from a sequence increment alone.
  const { sample, sequence, proved, value } = session;
  if (!sample || session.finished) return;
  if (proved && matchedSequence === sequence) {
    display(sample.id, 'matched', value);
    eventLine(`${sequence}. istek: “${sample.title}” sonucu doğrulandı.`);
  } else {
    display(sample.id, 'failed');
    eventLine(`${sequence}. istek: “${sample.title}” doğrulanamadı.`);
  }
  session.finished = true;
  session.value = undefined;
}

async function exchange(session, action, fields = {}) {
  if (session !== active) return;
  try {
    const reply = await post('link/' + action, { ticket: session.ticket, ...fields }, { timeout: 5000 });
    if (session !== active) return;
    const { status, leftMs, sequence, nonce, tool, matchedSequence } = reply;
    if (status === 'busy') return stop('Başka sekme bağlı', 'Önce izin verdiğin sekmede “İzni kaldır”a bas.');
    if (status === 'limited') return stop('Deneme sınırı', 'Kısa sürede çok fazla izin açıldı. Biraz sonra tekrar dene.');
    if (status === 'closed') return stop('İzin sona erdi', 'Süre dolmuş veya sekmenin bağlantısı kesilmiş olabilir.');
    if (status === 'stale' && action !== 'allow') return schedule(session, true);
    if (!Number.isFinite(leftMs) || !Number.isSafeInteger(sequence) || sequence < session.sequence || sequence > limit ||
        !validSelection(reply.tools) || reply.tools.join() !== session.tools.join()) throw new Error('Geçersiz durum');
    session.until = Math.min(session.until ?? Infinity, Date.now() + leftMs);
    tick();
    if (session !== active) return;
    if (!root.dataset.allowed) {
      root.dataset.allowed = 'true';
      eventLine('İzin verildi: ' + session.tools.map(id => sampleById(id).title).join(', ') + '.');
    }
    if (reply.listed && !session.listed) {
      session.listed = true;
      root.dataset.listed = 'true';
      eventLine('MCP istemcisi izinli araç listesini aldı.');
    }
    $('quota').textContent = `${sequence} / ${limit} istek`;
    const state = `${sequence}:${status}:${reply.listed}`;
    if (session.state === state) return schedule(session, ['posted', 'confirmed'].includes(status));
    session.state = state;
    if (status === 'idle') {
      waiting(session);
      return schedule(session);
    }
    if (!session.tools.includes(tool)) throw new Error('İzinsiz araç');
    if (sequence > session.sequence) finishResult(session, matchedSequence);
    if (status === 'failed') {
      session.sequence = sequence;
      session.finished = true;
      session.value = undefined;
      display(tool, 'failed');
      show('error', 'Doğrulanamadı');
      const reasons = { mismatch: 'Özetler eşleşmedi.', timeout: 'Yanıt süresi doldu.', cancelled: 'İstemci isteği iptal etti.' };
      const reason = reasons[reply.failure] ?? 'İstek tamamlanamadı.';
      message('bad', `${sequence}. istek başarısız.`, reason + (sequence === limit ? ' İstek sınırına ulaşıldı.' : ' İzin hâlâ açık.'));
      eventLine(`${sequence}. istek: ${sampleById(tool).title} · ${reason}`);
      return schedule(session);
    }
    if (status === 'requested') {
      if (sequence <= session.sequence || !/^[a-f0-9]{32}$/.test(nonce)) throw new Error('Geçersiz istek');
      const sample = sampleById(tool);
      const value = generate(tool);
      Object.assign(session, { sequence, nonce, sample, value, proved: false, finished: false });
      display(tool, 'checking');
      show('working', 'Doğrulanıyor');
      message('info', `${sequence}. istek · ${sample.title}`, 'MCP istemcisinin sonucu aldığı doğrulanıyor.');
      eventLine(`${sequence}. istek: “${sample.title}” çalıştırıldı.`);
      return exchange(session, 'answer', { nonce, [tool]: value });
    }
    if (session.sample?.id !== tool || session.nonce !== nonce || session.sequence !== sequence) throw new Error('İstek eşleşmedi');
    if (status === 'posted' || status === 'confirmed') return schedule(session, true);
    if (status === 'checking') {
      const proof = await digest(proofText(tool, await digest(session.ticket), nonce, session.value));
      if (session !== active) return;
      session.proved = true;
      return exchange(session, 'confirm', { nonce, proof });
    }
    if (status !== 'matched' || !session.proved || matchedSequence !== sequence) throw new Error('Alındı doğrulanamadı');
    finishResult(session, matchedSequence);
    show('success', 'Doğrulandı');
    message('ok', `${sequence}. istek doğrulandı.`, sequence === limit
      ? 'İstek sınırına ulaşıldı.' : `MCP istemcisi “${session.sample.title}” kartındaki sonucu aldı.`);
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
createChoices();
