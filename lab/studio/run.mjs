import { findTool } from './catalog.mjs';
import { connect, inspect } from './client.mjs';

const args = process.argv.slice(2);
const selection = args[0];
if (args.length !== 1 || !(findTool(selection) || ['liste', 'hepsi'].includes(selection))) {
  console.error('Kullanım: node lab/studio/run.mjs liste|hepsi|boyut|modul|kilit');
  process.exitCode = 2;
} else {
  let client;
  try {
    client = await connect();
    const result = await inspect(client, selection);
    console.log(JSON.stringify(result));
    if (result.reports?.some(report => report.summary.review)) process.exitCode = 3;
  } catch {
    console.error('Kenet: Kontrol doğrulanamadı. Otomatik tekrar yapılmadı.');
    process.exitCode = 1;
  } finally {
    await client?.close();
  }
}
