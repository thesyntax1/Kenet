import { once } from 'node:events';
import { existsSync } from 'node:fs';
import { server as memory } from '../memory/fixture.mjs';
import { approvalPanel } from './http.mjs';
import { supported } from './trial.mjs';

process.umask(0o077);
const preview = process.argv.includes('--preview');
const port = Number(process.env.PORT ?? 4324);
if (!supported || !existsSync(memory)) {
  console.error('İzin provası için Node.js 24.2+ ve lab/memory kurulumu gerekir.');
  process.exitCode = 2;
} else {
  let serial = 0;
  const panel = approvalPanel({
    preview,
    // Only the fixed Atlas fixture is used. This is a local command output,
    // not a public history endpoint, callback URL or registered chat tool.
    publish(result) { console.log('Kenet · Atlas · ' + JSON.stringify({ trial: ++serial, ...result })); }
  });
  try {
    for (const event of ['SIGINT', 'SIGTERM']) process.once(event, panel.close);
    panel.server.listen(port, preview ? '0.0.0.0' : '127.0.0.1');
    await once(panel.server, 'listening');
    console.log(`Kenet · İzin provası · ${preview ? 'Bulut önizlemesi' : 'Yerel'} · Port ${panel.server.address().port}`);
  } catch {
    await panel.close();
    console.error('İzin provası başlatılamadı. Portu kontrol et.');
    process.exitCode = 1;
  }
}
