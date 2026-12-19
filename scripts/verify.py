#!/usr/bin/env python3
"""One command that runs every static check this repository relies on.

    python scripts/verify.py            # static checks (a few seconds)
    python scripts/verify.py --tests    # and the whole pytest suite

What it checks
  1. ruff          - lint (F821/F811/… catch real mistakes, not style)
  2. UI bundle     - arena/web/static/app.js matches the parts under static/js
  3. packed code   - scripts/check_exe.py --source, the same marker list the
                     Windows build runs against the packed .exe
  4. repo rules    - every arena module listed in arena-cli.spec, no backend
                     file over 1,500 lines (tests/test_spec.py, test_v151_fixes.py)
  5. doc links     - relative links in the Markdown files still resolve

Nothing here is a substitute for the test suite or for the Windows build job;
it is the cheap gate to run before pushing.
"""
from __future__ import annotations

import argparse
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RESULTS: list[tuple[str, bool, str]] = []


def _run(label: str, cmd: list[str], *, check: bool = True) -> tuple[bool, str]:
    proc = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True)
    output = (proc.stdout + proc.stderr).strip()
    ok = proc.returncode == 0
    RESULTS.append((label, ok, "" if ok else output[-1500:]))
    return ok, output


def check_ruff() -> bool:
    exe = shutil.which("ruff") or shutil.which("ruff.exe")
    if not exe:
        RESULTS.append(("ruff", True, "ruff not installed - skipped (pip install -r requirements-dev.lock)"))
        return True
    return _run("ruff", [exe, "check", "."])[0]


def check_bundle() -> bool:
    ok, _ = _run("UI bundle rebuilt", [sys.executable, "scripts/build-js.py"])
    if not ok:
        return False
    if shutil.which("git") is None or not (ROOT / ".git").exists():
        RESULTS.append(("UI bundle in sync", True, "no git checkout - drift not checked"))
        return True
    proc = subprocess.run(["git", "diff", "--quiet", "--", "arena/web/static/app.js"], cwd=ROOT)
    ok = proc.returncode == 0
    RESULTS.append((
        "UI bundle in sync", ok,
        "" if ok else "arena/web/static/app.js was regenerated: run scripts/build-js.py and commit the result",
    ))
    return ok


def check_connections_doc() -> bool:
    """docs/CONNECTIONS.md is generated; it must not drift from the catalogue."""
    return _run("connection list in sync",
                [sys.executable, "scripts/list_connectors.py", "--check"])[0]


def check_packed_markers() -> bool:
    return _run("packed-code markers", [sys.executable, "scripts/check_exe.py", "--source", "."])[0]


def check_doc_links() -> bool:
    """Relative links in the hand-written docs must point at real files."""
    import re

    docs = [ROOT / name for name in ("README.md", "CONTRIBUTING.md", "SECURITY.md",
                                     "CHANGELOG.md", "KNOWN_ISSUES.md", "HANDOFF.md",
                                     "PROJECT_MEMORY.md", "SECURITY_AUDIT.md")]
    docs += sorted((ROOT / "docs").glob("*.md"))
    link = re.compile(r"\]\(([^)\s]+)\)")
    broken = []
    for doc in docs:
        if not doc.is_file():
            continue
        for target in link.findall(doc.read_text(encoding="utf-8", errors="replace")):
            if target.startswith(("http://", "https://", "#", "mailto:")) or "?" in target:
                continue
            path = target.split("#")[0]
            if not path:
                continue
            resolved = (doc.parent / path).resolve()
            try:
                resolved.relative_to(ROOT)
            except ValueError:
                continue  # links that leave the repository are GitHub's business
            if not resolved.exists():
                broken.append(f"{doc.relative_to(ROOT)} -> {target}")
    ok = not broken
    RESULTS.append(("doc links", ok, "" if ok else "missing targets:\n  " + "\n  ".join(broken)))
    return ok


def check_repo_rules() -> bool:
    return _run("repo rules (spec, file size)",
                [sys.executable, "-m", "pytest", "tests/test_spec.py", "tests/test_v151_fixes.py", "-q"])[0]


def run_tests() -> bool:
    print("running the full test suite, this takes about three minutes...", flush=True)
    return _run("pytest", [sys.executable, "-m", "pytest", "tests", "-q"])[0]


def main() -> int:
    parser = argparse.ArgumentParser(description="Run the static checks of Arena Desktop.")
    parser.add_argument("--tests", action="store_true", help="also run the full pytest suite")
    args = parser.parse_args()

    checks = [check_ruff, check_bundle, check_packed_markers, check_connections_doc,
              check_repo_rules, check_doc_links]
    if args.tests:
        checks.append(run_tests)

    for check in checks:
        ok = check()
        # Keep going after a failure so one run reports every problem it can.
        print(("ok   " if ok else "FAIL ") + check.__name__.removeprefix("check_").replace("_", " "), flush=True)

    print()
    failed = [label for label, ok, _ in RESULTS if not ok]
    for label, ok, detail in RESULTS:
        if not ok:
            print(f"--- {label}\n{detail}\n")
    if failed:
        print(f"{len(failed)} check(s) failed: {', '.join(failed)}")
        return 1
    print(f"all {len(RESULTS)} checks passed")
    return 0


if __name__ == "__main__":
    sys.exit(main())
