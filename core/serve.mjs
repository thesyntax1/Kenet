import { once } from 'node:events';
import { Core } from './manager.mjs';
import { dashboard } from './http.mjs';
import { openGateway } from './gateway.mjs';

process.umask(0o077);
const port = Number(process.env.PORT ?? 4323);
const preview = process.argv.includes('--preview');
const core = new Core();
let panel, closeGateway, stopping;
function stop() {
  return stopping ??= (async () => {
    core.close();
    if (panel?.listening) panel.close();
    await closeGateway?.();
  })();
}
try {
  panel = dashboard(core, { preview });
  closeGateway = await openGateway(core);
  for (const event of ['SIGINT', 'SIGTERM']) process.once(event, stop);
  await core.scan();
  panel.listen(port, preview ? '0.0.0.0' : '127.0.0.1');
  await once(panel, 'listening');
  console.log(`Kenet Core · ${preview ? 'Önizleme' : 'Yerel'} · Port ${panel.address().port} · Tüm izinler kapalı.`);
} catch {
  if (!stopping) {
    console.error('Kenet Core başlatılamadı. Portu, özel soket klasörünü ve çalışan diğer Core örneklerini kontrol et.');
    process.exitCode = 1;
  }
  await stop();
}
