import { connect, request } from './client.mjs';
import { codeOf } from './contract.mjs';

const cancel = new AbortController();
for (const event of ['SIGINT', 'SIGTERM']) process.once(event, () => cancel.abort());
let client;
try {
  client = await connect();
  const result = await request(client, process.argv.slice(2), AbortSignal.any([cancel.signal, AbortSignal.timeout(14_000)]));
  console.log(JSON.stringify(result));
  if (result.review) process.exitCode = 3;
} catch (error) {
  const code = client ? codeOf(error) : 'offline';
  console.log(JSON.stringify({ error: code }));
  if (code === 'usage') console.error('Kullanım: node core/run.mjs liste | ara <sözcük> | cagir <tam_araç_adı>');
  process.exitCode = ['forbidden', 'unknown', 'qualified_required', 'ambiguous', 'usage'].includes(code) ? 2 : 1;
} finally { await client?.close(); }
