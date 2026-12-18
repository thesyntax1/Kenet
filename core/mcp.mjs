// Stdio entrypoint for a local MCP host. This is only a byte relay, not an
// HTTP bridge; the running Core owns the SDK server and all authorization.
import { createConnection } from 'node:net';
import { socketPath } from './ipc.mjs';

function unavailable() {
  console.error('Kenet Core bağlantısı kurulamadı.');
  process.exitCode = 1;
}
try {
  const socket = createConnection(socketPath());
  socket.once('error', unavailable);
  socket.once('close', () => { process.stdin.unpipe(socket); process.stdin.pause(); });
  process.stdout.once('error', () => socket.destroy());
  process.stdin.once('error', () => socket.destroy());
  process.stdin.pipe(socket).pipe(process.stdout);
} catch { unavailable(); }
