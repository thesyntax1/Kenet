import { closeSync, constants, fstatSync, lstatSync, openSync, readSync, realpathSync } from 'node:fs';
import { resolve } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import vm from 'node:vm';
import { gzipSync } from 'node:zlib';
import { assets, fileLimit, inputs, packages, scripts, versionPattern } from './catalog.mjs';

const root = resolve(import.meta.dirname, '../..');

// Only known release inputs, even for a missing import. Neither a path read
// from a source file nor an MCP argument is ever passed to the filesystem.
export function readInput(name) {
  if (!inputs.includes(name)) return null;
  const path = resolve(root, name);
  let fd;
  try {
    const before = lstatSync(path);
    if (!before.isFile() || before.nlink !== 1 || realpathSync(path) !== path) return null;
    fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
    const stat = fstatSync(fd);
    if (!stat.isFile() || stat.ino !== before.ino || stat.dev !== before.dev || stat.size > fileLimit) return null;
    const bytes = Buffer.alloc(stat.size);
    if (readSync(fd, bytes) !== bytes.length || fstatSync(fd).size !== stat.size) return null;
    return bytes;
  } catch { return null; } finally { if (fd !== undefined) closeSync(fd); }
}

function size(read) {
  const files = assets.map(file => {
    const buf = read('site/' + file);
    if (!buf?.length) return { file, bytes: null, packed: null };
    return { file, bytes: buf.length, packed: Math.min(buf.length, gzipSync(buf).length) };
  });
  return { files };
}

function graph(read) {
  if (!vm.SourceTextModule) throw new Error('Modül ayrıştırıcısı kullanılamıyor.');
  const files = scripts.map(file => {
    const buf = read('site/' + file);
    const row = { file, state: 'unavailable', imports: [], outside: 0 };
    if (!buf?.length) return row;
    // Parse only; do not link, evaluate, or resolve any module on disk or online.
    let module;
    try { module = new vm.SourceTextModule(buf.toString('utf8')); }
    catch { return { ...row, state: 'syntax' }; }
    row.state = 'ok';
    const specifiers = module.moduleRequests?.map(r => r.specifier) ?? module.dependencySpecifiers;
    for (const specifier of new Set(specifiers)) {
      const target = scripts.find(name => specifier === './' + name || specifier === '/' + name);
      if (!target) row.outside++;
      else if (!row.imports.includes(target)) row.imports.push(target);
    }
    return row;
  });
  return { files };
}

const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const version = value => typeof value === 'string' && versionPattern.test(value) ? value : null;
const sha512 = field => typeof field === 'string' && /^sha512-[A-Za-z0-9+/]{86}==$/.test(field) &&
  Buffer.from(field.slice(7), 'base64').toString('base64') === field.slice(7);

function lock(read) {
  let pkg, data;
  try {
    pkg = JSON.parse(read('package.json').toString('utf8'));
    data = JSON.parse(read('package-lock.json').toString('utf8'));
  } catch { return { lock: null }; }
  const rootEntry = data?.packages?.[''];
  const sections = ['dependencies', 'devDependencies', 'optionalDependencies'];
  if (!object(pkg) || !object(data?.packages) || !object(rootEntry) ||
      sections.some(key => pkg[key] !== undefined && !object(pkg[key]))) return { lock: null };

  const aligned = data.lockfileVersion === 3 && pkg.name === 'kenet-probe' && !!version(pkg.version) &&
    pkg.name === data.name && pkg.version === data.version &&
    [...sections, 'name', 'version', 'engines'].every(key => isDeepStrictEqual(pkg[key], rootEntry[key]));
  const direct = sections.flatMap(key => Object.entries(pkg[key] ?? {}));
  const installed = name => version(data.packages['node_modules/' + name]?.version);
  const all = Object.entries(data.packages).filter(([key]) => key !== '');
  const known = packages.map(name => ({ name,
    declared: version(direct.find(([key]) => key === name)?.[1]), locked: installed(name) }));
  // Summarize metadata only. Never output arbitrary package names, resolved
  // URLs, token-bearing strings or the contents of the manifests.
  return { lock: {
    aligned, known, direct: direct.length,
    matched: direct.filter(([name, spec]) => version(spec) && installed(name) === spec).length,
    total: all.length,
    registry: all.filter(([, p]) => typeof p?.resolved === 'string' &&
      /^https:\/\/registry\.npmjs\.org\/[^?#\s]+\.tgz$/.test(p.resolved)).length,
    integrity: all.filter(([, p]) => sha512(p?.integrity)).length
  } };
}

export function measure(id, read = readInput) {
  switch (id) {
    case 'boyut': return size(read);
    case 'modul': return graph(read);
    case 'kilit': return lock(read);
    default: throw new Error('Tanımsız kontrol.');
  }
}
