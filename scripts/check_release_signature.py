#!/usr/bin/env python3
"""Verify a built exe against the release key pinned in arena/updater.py.

    python scripts/check_release_signature.py dist/release/Arena-Desktop.exe

Exit codes
    0  the signature verifies against the pinned key
    1  the signature does not verify, or no key is pinned
    2  there is no .sig next to the exe (an unsigned build)

The Windows job treats 1 as a build failure and 2 as a warning, because a
branch build without the signing secret is allowed to be unsigned - a tagged
release is not.

The pinned key is read out of arena/updater.py with `ast`, not by importing it:
this runs in the install-smoke job too, which has a bare Python and no
requirements installed. arena.signed_release is pure stdlib, so the whole check
needs nothing but the interpreter.
"""
import ast
import base64
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from arena import signed_release  # noqa: E402

UPDATER = ROOT / "arena" / "updater.py"


def pinned_key() -> str:
    """The RELEASE_PUBKEY literal exactly as the app will read it."""
    try:
        tree = ast.parse(UPDATER.read_text(encoding="utf-8"))
    except (OSError, SyntaxError) as e:
        raise SystemExit(f"FAIL could not read {UPDATER}: {e}")
    for node in tree.body:
        if isinstance(node, ast.Assign) and any(
                isinstance(t, ast.Name) and t.id == "RELEASE_PUBKEY" for t in node.targets):
            if isinstance(node.value, ast.Constant) and isinstance(node.value.value, str):
                return node.value.value
            raise SystemExit("FAIL RELEASE_PUBKEY is not a plain string literal")
    raise SystemExit("FAIL RELEASE_PUBKEY is not defined in arena/updater.py")


def main(argv):
    exe = Path(argv[1] if len(argv) > 1 else "dist/release/Arena-Desktop.exe")
    sig_path = Path(str(exe) + ".sig")
    if not exe.is_file():
        print(f"FAIL {exe} does not exist")
        return 1
    if not sig_path.is_file():
        print(f"UNSIGNED {exe.name} has no .sig next to it")
        return 2
    key = pinned_key().strip()
    if not key:
        print("FAIL no release key is pinned in arena/updater.py, so a signature proves nothing")
        return 1
    try:
        sig = base64.b64decode(sig_path.read_text(encoding="ascii").strip(), validate=True)
        pub = base64.b64decode(key, validate=True)
    except Exception as e:  # noqa: BLE001 - any decoding failure is a failure
        print(f"FAIL could not decode the signature or the pinned key: {e}")
        return 1
    if not signed_release.verify(exe.read_bytes(), sig, pub):
        print("FAIL the signature does not verify against the pinned release key")
        return 1
    print(f"OK {exe.name} verifies against the pinned release key ({pub.hex()[:16]}...)")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
