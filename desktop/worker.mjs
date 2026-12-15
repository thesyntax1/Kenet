// Only the native parent holds these two anonymous pipes. Do not start the
// HTTP dashboard or the Unix MCP gateway in an installed application.
import { z } from 'zod';
import { validId, validOwner } from '../core/contract.mjs';
import { Core } from '../core/manager.mjs';
import { createPanel } from '../core/panel.mjs';

if (process.platform !== 'win32') process.umask(0o077);
const core = new Core();
const panel = createPanel(core);
const owner = z.string().refine(validOwner);
const id = z.string().refine(validId);
const target = { owner, revision: id, route: z.string().refine(route => core.routes.has(route)) };
const command = z.union([
  z.strictObject({ owner, action: z.enum(['baslat', 'durum', 'tara', 'kapat']) }),
  z.strictObject({ ...target, action: z.enum(['izin', 'kaldir']) }),
  z.strictObject({ ...target, action: z.literal('cagir'), operation: id })
]);

let current, ready, closed = false;
async function handle(text) {
  let input;
  try { input = command.parse(JSON.parse(text)); }
  catch { return { error: 'invalid' }; }

  if (input.action === 'baslat') {
    // A reload gets a new page key even if pagehide was never delivered.
    if (current && current !== input.owner) core.release(current);
    current = input.owner;
    ready ??= core.scan();
    await ready;
    input.action = 'durum';
  }
  if (input.owner !== current) return { error: 'forbidden' };
  return panel(input);
}

function stop(failed = false) {
  if (closed) return;
  closed = true;
  if (failed) process.exitCode = 1;
  core.close(); // Abort any in-flight inspection and withhold its reply.
  process.stdin.destroy();
}

// One frame per line: parent-assigned ID, tab, JSON. Never await the previous
// response before accepting a revoke. EOF is not a valid frame terminator.
let buffer = '', last = 0;
process.stdin.setEncoding('utf8');
process.stdin.on('data', chunk => {
  buffer += chunk;
  let end;
  while ((end = buffer.indexOf('\n')) !== -1) {
    const line = buffer.slice(0, end);
    buffer = buffer.slice(end + 1);
    if (Buffer.byteLength(line) > 544) return stop(true);
    const frame = /^([1-9]\d{0,15})\t([^\r\n]+)$/.exec(line);
    if (!frame || !Number.isSafeInteger(+frame[1]) || +frame[1] <= last) return stop(true);
    last = +frame[1];
    handle(frame[2]).then(result => {
      if (!closed) process.stdout.write(`${frame[1]}\t${JSON.stringify(result)}\n`);
    }).catch(() => stop(true));
  }
  if (Buffer.byteLength(buffer) > 544) stop(true);
});
process.stdin.once('end', () => stop());
process.stdin.once('close', () => stop());
process.stdin.on('error', () => stop(true));
process.stdout.on('error', () => stop(true));
setInterval(() => core.tick(), 5000).unref();
