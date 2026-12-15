import { createDemo } from './src/http.mjs';

process.umask(0o077);
const preview = process.argv.includes('--preview');
const port = Number(process.env.PORT ?? 4318);
const server = createDemo({
  dir: process.env.KENET_DATA,
  preview,
  onAllowed: () => console.log('Kenet: Sekme test isteklerine izin verdi.'),
  onReady: () => console.log('Kenet: Yeni sentetik kod okumaya hazır.')
});
// Default on a personal machine is loopback only. Use --preview only in a
// disposable development sandbox. No outgoing network connections.
server.listen(port, preview ? '0.0.0.0' : '127.0.0.1', () => {
  console.log(`Kenet v0.4.0 · Faz 0 | ${preview ? 'Önizleme' : 'http://127.0.0.1:' + port} | Port ${port}`);
});
for (const signal of ['SIGINT','SIGTERM']) process.once(signal, () => server.close());
