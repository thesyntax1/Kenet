#!/usr/bin/env python3
"""Pin a release public key into arena/updater.py.

    python scripts/pin_release_key.py AQtduco6zhW626gfeCIJ2JV5NOI1nFXgVE/RDOfsrBs=

Run it once, when you create your own release key with scripts/sign_release.py
keygen. It refuses anything that is not a base64 Ed25519 public key, so a typo
cannot quietly disable update verification.
"""
import base64
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
UPDATER = ROOT / "arena" / "updater.py"
LINE = re.compile(r'^RELEASE_PUBKEY = "[^"]*"$', re.M)


def main(argv):
    if len(argv) != 2:
        print(__doc__.strip().splitlines()[-1], file=sys.stderr)
        return 2
    key = argv[1].strip()
    try:
        raw = base64.b64decode(key, validate=True)
    except Exception:
        print("That is not valid base64.", file=sys.stderr)
        return 1
    if len(raw) != 32:
        print(f"An Ed25519 public key is 32 bytes; this decodes to {len(raw)}.", file=sys.stderr)
        return 1
    text = UPDATER.read_text(encoding="utf-8")
    if not LINE.search(text):
        print("Could not find the RELEASE_PUBKEY line in arena/updater.py.", file=sys.stderr)
        return 1
    UPDATER.write_text(LINE.sub(f'RELEASE_PUBKEY = "{key}"', text, count=1), encoding="utf-8")
    print("Pinned release key:", key)
    print("Next: gh secret set RELEASE_SIGNING_KEY < release.key")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
