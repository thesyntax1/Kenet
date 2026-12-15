import { $, newCode } from './app.js';
import { samples, sampleById } from './samples.js';

const cards = new Map();
export function selectedTools() {
  return samples.filter(s => cards.get(s.id).querySelector('input').checked).map(s => s.id);
}
function selectionChanged() {
  const count = selectedTools().length;
  $('selection').textContent = count ? `${count} / ${samples.length} seçili` : 'En az bir araç seç';
  $('main').disabled = count === 0;
}
export function createChoices() {
  for (const sample of samples) {
    const card = $('sampleCard').content.firstElementChild.cloneNode(true);
    card.dataset.tool = sample.id;
    const input = card.querySelector('input');
    input.value = sample.id;
    input.checked = sample.id !== 'dice';
    input.setAttribute('aria-label', sample.title);
    input.addEventListener('change', selectionChanged);
    card.querySelector('.tile use').setAttribute('href', '#i-' + sample.id);
    card.querySelector('strong').textContent = sample.title;
    cards.set(sample.id, card);
    $('choices').append(card);
    display(sample.id, 'idle');
  }
  selectionChanged();
}
export function display(id, state, value) {
  const card = cards.get(id);
  const sample = sampleById(id);
  const labels = { idle: sample.hint, blocked: 'İzin yok', waiting: 'İstek bekliyor',
    checking: 'Doğrulanıyor…', failed: 'Doğrulanamadı' };
  card.dataset.state = state;
  card.querySelector('.detail span').textContent = state === 'matched' ? String(value) : labels[state];
  const swatch = card.querySelector('.swatch');
  const color = state === 'matched' && id === 'color';
  swatch.toggleAttribute('hidden', !color);
  swatch.querySelector('rect').setAttribute('fill', color ? value : 'none');
}
export function lockSelection(ids) {
  for (const [id, card] of cards) {
    card.querySelector('input').disabled = Boolean(ids);
    display(id, !ids ? 'idle' : ids.includes(id) ? 'waiting' : 'blocked');
  }
  if (ids) $('selection').textContent = `${ids.length} izinli araç`;
  else selectionChanged();
}

// No environment, account, clipboard or page data. All values are generated
// here, in the authorized tab, only in response to a specific request nonce.
export function generate(id) {
  if (id === 'code') return newCode();
  if (id === 'color') {
    const bytes = crypto.getRandomValues(new Uint8Array(3));
    return '#' + Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('').toUpperCase();
  }
  if (id === 'dice') {
    let n;
    do { n = crypto.getRandomValues(new Uint8Array(1))[0]; } while (n >= 252);
    return n % 6 + 1;
  }
  throw new Error('Tanımsız araç');
}
