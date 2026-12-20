"""Verify the built onefile EXE really embeds the fixed code.

    python scripts/check_exe.py dist/release/Arena-Desktop.exe
    python scripts/check_exe.py --source .        # same list, no build

Parses the PyInstaller CArchive + PYZ with the stdlib only and byte-searches
the decompressed modules / data files for the markers that matter. In EXE mode
the expected version is read from arena/__init__.py in the checkout.
"""
import marshal
import re
import struct
import sys
import zlib
from pathlib import Path

MAGIC = b"MEI\014\013\012\013\016"
COOKIE_LEN = 24 + 64  # magic(8) + 4 * uint32 + pylib name(64)


def read_carchive(blob: bytes):
    pos = blob.rfind(MAGIC)
    assert pos != -1, "PyInstaller cookie not found"
    _, pkg_len, toc_off, toc_len, _pyvers = struct.unpack("!8sIIII", blob[pos:pos + 24])
    pkg_start = len(blob) - pkg_len
    toc = blob[pkg_start + toc_off: pkg_start + toc_off + toc_len]
    entries = {}
    p = 0
    while p < len(toc):
        (entry_len, off, comp_len, _uncomp_len, comp_flag, type_code) = struct.unpack("!iIIIBB", toc[p:p + 18])
        name = toc[p + 18:p + entry_len].split(b"\0")[0].decode("utf-8", "replace")
        raw = blob[pkg_start + off: pkg_start + off + comp_len]
        data = zlib.decompress(raw) if comp_flag else raw
        entries[name.replace("\\", "/")] = data
        p += entry_len
    return entries


def read_pyz(pyz: bytes):
    assert pyz[:4] == b"PYZ\0", "bad PYZ magic"
    (toc_off,) = struct.unpack("!I", pyz[8:12])
    toc = marshal.loads(pyz[toc_off:])
    out = {}
    failed = []
    for name, (typ, off, length) in toc:
        raw = pyz[off:off + length]
        if not raw:
            out[name] = b""
            continue
        try:
            out[name] = zlib.decompress(raw)
        except zlib.error as e:
            failed.append((name, typ, off, length, str(e), raw[:8].hex()))
    print(f"PYZ: {len(toc)} entries, {len(failed)} failed to decompress")
    for row in failed[:5]:
        print("  FAILED:", row)
    return out


MODULES = {
    # The JS engine lives in its own module, and the web layer is split into
    # parts under arena/web/server/ that arena/web/app.py runs in its own
    # namespace, so each marker is looked up in the module that owns it.
    "engine_js": "arena.engine_js",
    "engine": "arena.engine",
    "agent": "arena.web.server.arena_agent",
    "library": "arena.web.server.library",
    "send": "arena.web.server.send",
    "native": "arena.native_agent",
    "history": "arena.history_sync",
}

DATA = {
    "index": "arena/web/static/index.html",
    "app_js": "arena/web/static/app.js",
}

VERSION_RE = re.compile(rb'__version__\s*=\s*"([^"]+)"')


def run_checks(module_bytes: dict, data_bytes: dict, version: bytes) -> list:
    """Return [(label, passed)] for one build. `module_bytes` maps the short
    names above to that module's code, so the same list runs against a packed
    EXE and against a source checkout."""
    m, d = module_bytes, data_bytes

    def has(name: str, *markers: bytes) -> bool:
        code = m.get(name, b"")
        return all(marker in code for marker in markers)

    return [
        (f"version stamp carried by the bundle (looking for {version!r})",
         bool(version) and any(version in code for code in m.values())),
        ("engine: fetch signature carries cx arguments", has("engine_js", b"wantCx", b"cxModuleId")),
        ("engine: vote action rediscovery + rate-limit retry",
         has("engine_js", b"discoverActionId", b"ratelimit-modality")),
        ("engine: evaluation-session archive probe", has("engine_js", b"archiveEvaluationSession")),
        ("engine: native preflight present", has("engine", b"native_preflight")),
        ("agent: direct create with genuine-cx ladder",
         has("agent", b"genuine-cx", b"is_turn_complete_record")),
        ("agent: drain resume + snapshot cursor",
         has("agent", b"needs_drain", b"_native_refresh_cursor")),
        ("library: battle vote id resolver", has("library", b"_evaluation_pair_message_ids")),
        ("send: upload route bundled", has("send", b"/api/uploads")),
        ("native: batch trigger-control detection",
         has("native", b"is_turn_complete_record", b"trigger-control")),
        ("history: lastEventId cursor", has("history", b"agentic_last_event_id")),
        ("ui: index.html is the built page",
         b'id="prompt"' in d.get("index", b"") and b"?v=" in d.get("index", b"")),
        ("ui: app.js bundle is substantial", len(d.get("app_js", b"")) > 500_000),
    ]


def report(checks) -> int:
    ok = True
    for label, passed in checks:
        print(("PASS " if passed else "FAIL ") + label)
        ok = ok and bool(passed)
    print(f"{sum(1 for _, p in checks if p)}/{len(checks)} checks passed")
    return 0 if ok else 1


def source_bytes(root: Path) -> tuple:
    modules = {}
    for short, name in MODULES.items():
        path = root / (name.replace(".", "/") + ".py")
        modules[short] = path.read_bytes() if path.exists() else b""
    data = {short: (root / path).read_bytes() for short, path in DATA.items()}
    init = (root / "arena" / "__init__.py").read_bytes()
    match = VERSION_RE.search(init)
    version = match.group(1) if match else b""
    modules["version"] = init
    return modules, data, version


def exe_bytes(path: str) -> tuple:
    blob = Path(path).read_bytes()
    entries = read_carchive(blob)
    pyz_name = next(n for n in entries if n.endswith(".pyz"))
    modules = read_pyz(entries[pyz_name])
    short = {k: modules.get(name, b"") for k, name in MODULES.items()}
    data = {k: entries.get(v, b"") for k, v in DATA.items()}
    # Compiled bytecode keeps constants but not the source form of the
    # assignment, so the expected version comes from the checkout.
    init = Path("arena/__init__.py")
    match = VERSION_RE.search(init.read_bytes()) if init.exists() else None
    version = match.group(1) if match else b""
    short["version"] = modules.get("arena", b"")
    return short, data, version


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print(__doc__.strip())
        print("\n  check_exe.py --source <repo root>   check the tree without a build")
        raise SystemExit(2)
    if sys.argv[1] in ("--source", "-s"):
        if len(sys.argv) < 3:
            raise SystemExit("usage: check_exe.py --source <repo root>")
        mods, dat, ver = source_bytes(Path(sys.argv[2]))
    else:
        mods, dat, ver = exe_bytes(sys.argv[1])
    sys.exit(report(run_checks(mods, dat, ver)))
