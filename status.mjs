import { linkStatus } from './src/client.mjs';
import { errors } from './src/link.mjs';

process.umask(0o077);
try {
  const result = linkStatus(process.env.KENET_DATA, process.argv.length > 3 ? '' : process.argv[2]);
  if (result.error) {
    console.log(JSON.stringify({ ...result, message: errors[result.error] }));
    process.exitCode = 2;
  } else {
    console.log(JSON.stringify(result));
  }
} catch {
  console.error('Yerel bağlantı durumu okunamadı.');
  process.exitCode = 1;
}
