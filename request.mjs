import { requestOnce } from './src/client.mjs';
import { errors } from './src/link.mjs';

process.umask(0o077);
try {
  const args = process.argv.slice(2);
  const keyed = args[0] === '--id';
  const intent = keyed ? args.slice(2).join(' ') : args.length ? args.join(' ') : undefined;
  const result = await requestOnce(process.env.KENET_DATA, intent, keyed ? args[1] ?? '' : undefined);
  if (result.error) {
    console.log(JSON.stringify({ ...result, message: errors[result.error] }));
    process.exitCode = 2;
  } else {
    console.log(JSON.stringify(result));
  }
} catch {
  console.error('MCP isteği doğrulanamadı. Yeni bir istek başlatmadan önce sekmedeki durumu kontrol et.');
  process.exitCode = 1;
}
