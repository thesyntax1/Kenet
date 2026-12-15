import { readOnce } from './src/client.mjs';
process.umask(0o077);
try {
  const result = await readOnce(process.env.KENET_DATA);
  if (result) console.log(JSON.stringify(result));
  else {
    console.log('Bekleyen geçerli test yok. Kod oluşturulmamış, okunmuş, iptal edilmiş veya süresi dolmuş olabilir.');
    process.exitCode = 2;
  }
} catch {
  console.error('MCP okuması doğrulanamadı. Yeniden denemeden önce ekrandaki test durumuna bak.');
  process.exitCode = 1;
}
