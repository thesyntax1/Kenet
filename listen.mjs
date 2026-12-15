import { listenOnce, MAX_WAIT } from './src/client.mjs';
import { errors } from './src/link.mjs';

process.umask(0o077);
const controller = new AbortController();
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => controller.abort());
try {
  const intent = process.argv.slice(2).join(' ');
  const result = await listenOnce(process.env.KENET_DATA, intent, {
    signal: controller.signal,
    onReady: () => console.error(`Kenet: Yeni izin bekleniyor. En fazla ${MAX_WAIT / 60_000} dakika.`)
  });
  if (result.error) {
    console.log(JSON.stringify({ ...result, message: errors[result.error] }));
    process.exitCode = 2;
  } else {
    console.log(JSON.stringify(result));
  }
} catch {
  console.error('Dinleyici durdu. Yeni bir işlem başlatmadan önce npm run status ile durumu kontrol et.');
  process.exitCode = 1;
}
