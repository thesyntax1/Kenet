// End-to-end rehearsal of the bridge loop with the real Core, real profiles and
// a loopback relay that stands in for a future approved endpoint. Nothing leaves
// this computer and no address is stored. Requires the repository dependencies
// (zod, the built-in profiles' MCP packages) and Node.js 24.
import { randomBytes } from 'node:crypto';
import { Core } from '../../core/manager.mjs';
import { createBridge } from './client.mjs';
import { startRelay } from './relay.mjs';

const owner = randomBytes(24).toString('hex');
const relay = await startRelay({ token: randomBytes(24).toString('base64url'), wait: 5_000 });
const core = new Core();
let stop;

function fail(message) {
  console.error(`Prova durdu: ${message}`);
  process.exitCode = 1;
}

async function wait(predicate, ms) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const value = predicate();
    if (value) return value;
    await new Promise(resolve => setTimeout(resolve, 20));
  }
  throw new Error('yanıt gelmedi');
}

try {
  console.log('Kenet köprü provası · sentetik yerel röle (Arena değil)');
  await core.scan(owner);
  const view = core.view(owner);
  const ready = view.sources.filter(source => source.health.status === 'ready');
  console.log(`1. Tarama: ${ready.length}/${view.sources.length} bağlantı hazır · ${core.routes.size} araç`);

  const routes = [...core.routes.keys()];
  const route = routes.find(name => name === 'atlas__open_nodes') ?? routes[0];
  const source = view.sources.find(item => route.startsWith(`${item.id}__`));
  if (!source || source.health.status !== 'ready') throw new Error('rota hazır değil');

  const bridge = createBridge({
    core, owner, relay: relay.url, token: relay.token, routes: [route], wait: 5_000
  });
  const control = new AbortController();
  stop = control.signal;
  const running = bridge.run(stop).catch(() => {});
  console.log(`2. Köprüye açık tek rota: ${route}`);

  core.setAccess(owner, core.scope().revision, route, true);
  console.log('3. Kullanıcı oturum iznini açtı (15 dakika, 20 çağrı)');

  const first = relay.push(route);
  console.log(`4. Röle iş gönderdi: ${first.id}`);
  const answer = await wait(() => relay.replies.find(item => item.id === first.id), 30_000);
  if (answer.error) throw new Error(`beklenmeyen hata: ${answer.error}`);
  const values = answer.report.values;
  console.log(`5. Kenet yanıtı: ${JSON.stringify(values)} · ${answer.report.ms} ms`);
  const events = core.view(owner).events;
  const verified = events.filter(event => event.type === 'verified');
  console.log(`6. Günlük: ${events.length} olay, doğrulanmış okuma ${verified.length}, çağrı ${bridge.stats.calls}`);

  core.setAccess(owner, core.scope().revision, route, false);
  const second = relay.push(route);
  const refused = await wait(() => relay.replies.find(item => item.id === second.id), 10_000);
  console.log(`7. İzin kaldırıldı; aynı iş yeniden: ${refused.error ?? 'BEKLENMEYEN SONUÇ'} · ek çağrı ${bridge.stats.calls - 1}`);
  if (refused.error !== 'forbidden' || bridge.stats.calls !== 1) throw new Error('iptal sınaması geçmedi');

  control.abort();
  await running;
  console.log('Prova tamam · tek okuma, tek sonuç, port açılmadı.');
} catch (error) {
  fail(error instanceof Error ? error.message : 'bilinmeyen');
} finally {
  core.close();
  await relay.close();
}
