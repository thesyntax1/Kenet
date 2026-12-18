import { samples, sampleByName } from '../site/samples.js';

// Only these local labels and exact tool names can trigger a call. Search is
// deliberately wider but never runs a tool or interprets free-form text.
const aliases = {
  code: ['kod', 'kod iste', 'test kodu iste'],
  color: ['renk', 'renk üret', 'hex', 'renk kodu'],
  dice: ['zar', 'zar at']
};
const normalize = text => text.trim().replace(/\s+/g, ' ').toLocaleLowerCase('tr-TR')
  .replaceAll('ı', 'i').normalize('NFD').replace(/\p{M}/gu, '');
const labels = sample => [sample.name, sample.title, sample.id, ...aliases[sample.id]].map(normalize);

const exactMatches = text => samples.filter(sample => labels(sample).includes(text));

export function searchTools(tools, query = '') {
  const text = normalize(query);
  // An exact alias like “kod” must not surface “renk kodu” in its place
  // when the actual test-code tool is unavailable.
  const exact = exactMatches(text);
  if (exact.length) return tools.filter(tool => exact.some(sample => sample.name === tool.name));
  return tools.filter(tool => {
    const sample = sampleByName(tool.name);
    return sample && [...labels(sample), normalize(sample.hint), normalize(sample.description)].some(s => s.includes(text));
  });
}

export function chooseTool(tools, intent) {
  if (typeof intent !== 'string' || !intent.trim()) return { error: 'unknown' };
  const text = normalize(intent);
  const exact = exactMatches(text);
  if (exact.length !== 1) {
    return { error: exact.length > 1 || searchTools(tools, text).length > 1 ? 'ambiguous' : 'unknown' };
  }
  const tool = tools.find(t => t.name === exact[0].name);
  return tool ? { tool, sample: exact[0] } : { error: 'forbidden' };
}
