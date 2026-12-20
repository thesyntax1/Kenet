"""Relative links in the hand-written docs must resolve.

Documentation rots the moment a file moves, and a broken link is the first
thing a reader sees. scripts/verify.py runs the same check; this test keeps it
alive for anyone who only runs pytest.
"""

import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DOCS = ["README.md", "CONTRIBUTING.md", "SECURITY.md", "CHANGELOG.md", "KNOWN_ISSUES.md",
        "HANDOFF.md", "PROJECT_MEMORY.md", "SECURITY_AUDIT.md"]
LINK = re.compile(r"\]\(([^)\s]+)\)")


def _broken():
    broken = []
    for name in DOCS + [str(p.relative_to(ROOT)) for p in sorted((ROOT / "docs").glob("*.md"))]:
        doc = ROOT / name
        if not doc.is_file():
            continue
        for target in LINK.findall(doc.read_text(encoding="utf-8", errors="replace")):
            if target.startswith(("http://", "https://", "#", "mailto:")) or "?" in target:
                continue
            path = target.split("#")[0]
            if not path:
                continue
            resolved = (doc.parent / path).resolve()
            if not resolved.is_relative_to(ROOT):
                continue  # links that leave the repository are GitHub's business
            if not resolved.exists():
                broken.append(f"{name} -> {target}")
    return broken


def test_every_relative_doc_link_resolves():
    assert _broken() == []
