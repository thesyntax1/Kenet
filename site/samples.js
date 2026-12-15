// Public vocabulary, not a grant. The browser and both Node processes agree on
// the ID, exactly one typed result field, and the input to the receipt digest.
export const samples = [
  {
    id: 'code', name: 'kenet_test_kodu_iste', title: 'Test kodu',
    description: 'Sekmede rastgele sekiz rakam üretir. Giriş kodlarına erişmez.',
    hint: '8 haneli sayı', valid: v => typeof v === 'string' && /^[0-9]{8}$/.test(v)
  },
  {
    id: 'color', name: 'kenet_renk_uret', title: 'Rastgele renk',
    description: 'Sekmede rastgele bir HEX rengi üretir. Ekranı okumaz.',
    hint: 'HEX renk değeri', valid: v => typeof v === 'string' && /^#[A-F0-9]{6}$/.test(v)
  },
  {
    id: 'dice', name: 'kenet_zar_at', title: 'Zar at',
    description: 'Sekmede bir zar atar ve 1 ile 6 arasında bir tam sayı döndürür.',
    hint: '1 ile 6 arası', valid: v => Number.isInteger(v) && v >= 1 && v <= 6
  }
];

export const sampleById = id => samples.find(s => s.id === id);
export const sampleByName = name => samples.find(s => s.name === name);
export const validSelection = ids => Array.isArray(ids) && ids.length >= 1 && ids.length <= samples.length &&
  new Set(ids).size === ids.length && ids.every(sampleById);

export function proofText(id, owner, nonce, value) {
  // Preserve the v0.2 code protocol. Other kinds have disjoint digest domains.
  if (id === 'code') return `kenet:2:${owner}:${nonce}:${value}`;
  return `kenet:3:${id}:${owner}:${nonce}:${value}`;
}
