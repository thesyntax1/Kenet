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
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import base64  # noqa: E402

from arena import signed_release, updater  # noqa: E402


def main(argv):
    exe = Path(argv[1] if len(argv) > 1 else "dist/release/Arena-Desktop.exe")
    sig_path = Path(str(exe) + ".sig")
    if not exe.is_file():
        print(f"FAIL {exe} does not exist")
        return 1
    if not sig_path.is_file():
        print(f"UNSIGNED {exe.name} has no .sig next to it")
        return 2
    if not updater.RELEASE_PUBKEY.strip():
        print("FAIL no release key is pinned in arena/updater.py, so a signature proves nothing")
        return 1
    try:
        sig = base64.b64decode(sig_path.read_text(encoding="ascii").strip(), validate=True)
        pub = base64.b64decode(updater.RELEASE_PUBKEY.strip(), validate=True)
    except Exception as e:  # noqa: BLE001 - any decoding failure is a failure
        print(f"FAIL could not decode the signature or the pinned key: {e}")
        return 1
    if not signed_release.verify(exe.read_bytes(), sig, pub):
        print("FAIL the signature does not verify against the pinned release key")
        return 1
    print(f"OK {exe.name} verifies against the pinned release key ({pub.hex()[:16]}…)")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
