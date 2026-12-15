import { listTools } from './src/client.mjs';

process.umask(0o077);
const args = process.argv.slice(2);
const print = result => console.log(JSON.stringify(result));
try {
  if (args[0] === '--watch') {
    const controller = new AbortController();
    for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => controller.abort());
    await listTools(process.env.KENET_DATA, args.slice(1).join(' '), { signal: controller.signal, onList: print });
  } else {
    print(await listTools(process.env.KENET_DATA, args.join(' ')));
  }
} catch {
  console.error('MCP araç listesi doğrulanamadı. Hiçbir araç çalıştırılmadı.');
  process.exitCode = 1;
}
