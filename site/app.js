const $ = id => document.getElementById(id);
const root = document.documentElement;
const preview = root.dataset.mode === 'preview';
const slots = document.querySelectorAll('.value b');
const clock = new Intl.DateTimeFormat('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
const enc = new TextEncoder();
const hex = bytes => Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
const digest = async s => hex(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s))));
let nextAction;

function eventLine(text) {
  const row = document.createElement('li');
  const when = document.createElement('time');
  when.textContent = clock.format(new Date());
  row.append(when, document.createTextNode(text));
  $('log').prepend(row);
  if ($('log').childElementCount > 30) $('log').lastElementChild.remove();
}

function setCode(value = '') {
  slots.forEach((node, index) => { node.textContent = value[index] ?? '–'; });
  const box = slots[0].parentNode;
  box.classList.toggle('set', !!value);
  box.setAttribute('aria-label', value ? 'Test kodu ' + value.split('').join(' ') : 'Henüz kod üretilmedi');
}
function stage(kind, status, label, icon, act) {
  root.dataset.stage = kind;
  $('status').textContent = status;
  $('mainLabel').textContent = label;
  $('main').querySelector('use').setAttribute('href', '#' + icon);
  $('cancel').hidden = root.dataset.flow !== 'once' || kind !== 'waiting';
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

function countdown(seconds) {
  $('timer').hidden = false;
  $('timer').classList.toggle('ending', seconds < 60);
  $('left').textContent = [Math.floor(seconds / 60), seconds % 60].map(v => String(v).padStart(2, '0')).join(':');
}
const newTicket = () => hex(crypto.getRandomValues(new Uint8Array(24)));
function newCode() {
  // Reject the partial range to avoid a modulo bias; preserve leading zeros.
  let n;
  do { n = crypto.getRandomValues(new Uint32Array(1))[0]; } while (n >= 4_200_000_000);
  return String(n % 100_000_000).padStart(8, '0');
}

$('main').addEventListener('click', () => nextAction?.());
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

eventLine('Deney ekranı hazır.');
export { $, root, preview, digest, newCode, newTicket, eventLine, setCode, stage, message, countdown };
