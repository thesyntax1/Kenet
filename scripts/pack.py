"""Create the optional, source-only download with the Python standard library."""
from hashlib import sha256
from pathlib import Path
from tempfile import NamedTemporaryFile
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / 'kenet-faz0.zip'
# Explicit list, never a recursive walk over a running experiment's directory.
FILES = [
    '.gitignore', 'README.md', 'package.json', 'package-lock.json',
    'server.mjs', 'read.mjs', 'request.mjs', 'tools.mjs', 'listen.mjs', 'status.mjs', 'scripts/pack.py',
    'site/app.js', 'site/samples.js', 'site/choices.js', 'site/link.js', 'site/once.js', 'site/index.html',
    'site/session.js', 'site/transport.js', 'site/style.css', 'site/mark.svg',
    'src/catalog.mjs', 'src/client.mjs', 'src/http.mjs', 'src/journal.mjs', 'src/link.mjs', 'src/reader.mjs', 'src/store.mjs',
    'test/helpers.mjs', 'test/catalog.test.mjs', 'test/link.test.mjs', 'test/probe.test.mjs',
    'test/listener.test.mjs', 'test/recovery.test.mjs',
]
for family in ['manrope', 'space-grotesk', 'plex']:
    FILES.append(f'site/fonts/OFL-{family}.txt')
    FILES.extend(f'site/fonts/{family}-{part}.woff2' for part in ['latin', 'latin-ext'])


def pack():
    with NamedTemporaryFile(dir=ROOT, suffix='.zip', delete=False) as temp:
        archive = Path(temp.name)
    try:
        with ZipFile(archive, 'w') as z:
            for name in sorted(FILES):
                path = ROOT / name
                if not path.is_file() or path.resolve() != path:
                    raise ValueError(f'Expected a regular source file: {name}')
                entry = ZipInfo('Kenet-Faz0/' + name)
                entry.compress_type = ZIP_DEFLATED
                entry.external_attr = 0o100644 << 16
                z.writestr(entry, path.read_bytes())
        with ZipFile(archive) as z:
            if z.testzip() is not None or len(z.namelist()) != len(FILES):
                raise ValueError('Archive integrity check failed')
        archive.replace(OUTPUT)
    finally:
        archive.unlink(missing_ok=True)
    print(f'{OUTPUT.name}: {len(FILES)} files, SHA-256 {sha256(OUTPUT.read_bytes()).hexdigest()}')


if __name__ == '__main__':
    pack()
