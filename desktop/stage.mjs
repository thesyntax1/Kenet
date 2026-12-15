import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fonts, inputs } from '../lab/studio/catalog.mjs';
import pkg from './package.json' with { type: 'json' };

const root = realpathSync(resolve(import.meta.dirname, '..'));
const frontend = join(root, 'desktop/frontend');
const runtime = join(root, 'desktop/src-tauri/runtime');
const node = process.platform === 'win32' ? 'node.exe' : 'node';
const bin = dirname(process.execPath);
const license = [join(bin, 'LICENSE'), join(bin, '../LICENSE')].find(path =>
  existsSync(path) && readFileSync(path, 'utf8').includes('Node.js is licensed for use as follows:'));
if (!process.env.npm_execpath || process.versions.node !== pkg.engines.node || process.arch !== 'x64' || !license) {
  throw Error(`npm run stage, resmi Node.js ${pkg.engines.node} x64 dağıtımı ve LICENSE dosyası gerekir.`);
}

function source(name) {
  const file = join(root, name);
  if (!lstatSync(file).isFile() || realpathSync(file) !== file) throw Error(`Geçersiz kaynak: ${name}`);
  return file;
}

function copy(name, base = runtime, output = name) {
  mkdirSync(dirname(join(base, output)), { recursive: true });
  copyFileSync(source(name), join(base, output));
}

function install(dir) {
  // Never ship a developer's existing node_modules, npm configuration or caches.
  execFileSync(process.execPath, [process.env.npm_execpath, 'ci', '--prefix', dir,
    '--omit=dev', '--ignore-scripts', '--no-bin-links', '--no-audit', '--no-fund'], { cwd: dir, stdio: 'inherit' });
  function prune(folder) {
    for (const item of readdirSync(folder, { withFileTypes: true })) {
      const path = join(folder, item.name);
      if (item.isDirectory()) prune(path);
      else if (!item.isFile()) throw Error('Paket içinde beklenmeyen bağlantı.');
      else if (item.name.startsWith('.') || !/(?:\.(?:[cm]?js|json)$|^(?:licen[cs]e|notice|copyright))/i.test(item.name)) {
        rmSync(path);
      }
    }
  }
  prune(join(dir, 'node_modules'));
}

for (const dir of [frontend, runtime]) {
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
}

// Only the embedded UI goes into the webview. No HTTP adapter, API URL or
// server code is in this directory, even when a web preview is running.
const text = name => readFileSync(source(name), 'utf8');
writeFileSync(join(frontend, 'index.html'), text('core/web/index.html')
  .replace('@edition@', 'Masaüstü').replace('@icon@', 'monitor')
  .replace('@location@', 'Bu bilgisayar · Alfa 3')
  .replace('<!-- desktop-directory -->', text('desktop/directory.html')));
writeFileSync(join(frontend, 'core.css'),
  ['core/web/core.css', 'desktop/directory.css', 'desktop/read.css'].map(text).join('\n'));
copy('desktop/directory.js', frontend, 'directory.js');
copy('desktop/read-ui.js', frontend, 'read-ui.js');
copy('core/web/app.js', frontend, 'app.js');
copy('desktop/transport.js', frontend, 'transport.js');
for (const asset of ['mark.svg', ...fonts]) copy(`site/${asset}`, frontend, asset);

// Keep module-relative paths and both permission scopes intact. Studio is
// restricted to the same 18 inputs here as in the browser experiment.
for (const file of [
  'desktop/worker.mjs', 'desktop/connections.mjs', 'desktop/storage.mjs', 'desktop/discovery.mjs',
  'desktop/local-tools.mjs', 'desktop/example.mjs',
  'desktop/clock/contract.mjs', 'desktop/clock/profile.mjs', 'desktop/clock/server.mjs',
  'core/contract.mjs', 'core/executor.mjs', 'core/manager.mjs', 'core/panel.mjs', 'core/profiles.mjs',
  'lab/studio/catalog.mjs', 'lab/studio/client.mjs', 'lab/studio/contract.mjs', 'lab/studio/mcp.mjs', 'lab/studio/measure.mjs',
  'lab/memory/client.mjs', 'lab/memory/fixture.mjs', 'lab/memory/package.json', 'lab/memory/package-lock.json',
  'site/fonts/OFL-manrope.txt', 'site/fonts/OFL-plex.txt', 'site/fonts/OFL-space-grotesk.txt', ...inputs
]) copy(file);
install(runtime);
install(join(runtime, 'lab/memory'));
copyFileSync(license, join(runtime, 'NODE-LICENSE.txt'));
copyFileSync(process.execPath, join(runtime, node));
console.log(`Kenet Masaüstü ${pkg.version} · ${process.platform} x64 · Node.js ${process.versions.node}`);
