import { createInterface } from 'node:readline';
import { supported, trial } from './trial.mjs';

async function prompt({ project, route }, signal) {
  process.stderr.write(`Kenet · Aynı makinede çevrimdışı prova\n${project} örneği · ${route} · Yalnız açık görev sayısı · 60 saniye geçerli\n` +
    'Bir kez okumak için OKU yaz, vazgeçmek için Enter’a bas: ');
  const input = createInterface({ input: process.stdin, signal });
  try {
    for await (const line of input) return line === 'OKU';
    return false;
  } finally { input.close(); }
}

if (!supported || process.argv.length !== 2) {
  console.error('Node.js 24.2+ ile yalnızca node lab/pairing/demo.mjs çalıştır.');
  process.exitCode = 2;
} else {
  const cancel = new AbortController();
  for (const event of ['SIGINT', 'SIGTERM']) process.once(event, () => cancel.abort());
  try {
    const result = await trial(prompt, cancel.signal);
    console.log(JSON.stringify(result));
    if (result.status !== 'verified') process.exitCode = 2;
  } catch {
    console.error('Prova iptal edildi veya sonuç doğrulanamadı. Çağrı tekrarlanmadı.');
    process.exitCode = 1;
  }
}
