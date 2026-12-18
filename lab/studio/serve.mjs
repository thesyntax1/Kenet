import { connect, inspect } from './client.mjs';
import { createStudio } from './http.mjs';

const preview = process.argv.includes('--preview');
const port = Number(process.env.PORT ?? 4322);
const client = await connect();
try {
  const server = await createStudio(id => inspect(client, id), { preview });
  server.once('close', () => client.close());
  server.listen(port, preview ? '0.0.0.0' : '127.0.0.1', () => {
    console.log(`Kenet Studio · ${preview ? 'Önizleme' : 'http://127.0.0.1:' + port} · Port ${port}`);
  });
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => server.close());
} catch (error) {
  await client.close();
  throw error;
}
