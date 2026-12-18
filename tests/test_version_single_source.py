"""One version string, one place.

`arena/__init__.py` is the source of truth: the build reads it, the installer
records it, the UI cache-busts with it, and the User-Agent strings announce it
to OpenAlex, Crossref and GitHub. A second copy of the number in a module is a
silent lie the day someone bumps the first one, so this test forbids it.
"""

import re
from pathlib import Path

import pytest

import arena
from arena import connector_setup, skills

ROOT = Path(__file__).resolve().parents[1]
SEMVER = re.compile(r"^\d+\.\d+\.\d+$")


def test_the_version_is_a_semantic_version():
    assert SEMVER.match(arena.__version__), arena.__version__


def test_the_version_lives_in_exactly_one_module():
    offenders = []
    for path in sorted((ROOT / "arena").rglob("*.py")):
        if "__pycache__" in path.parts or path.name == "__init__.py":
            continue
        if arena.__version__ in path.read_text(encoding="utf-8", errors="replace"):
            offenders.append(str(path.relative_to(ROOT)))
    assert offenders == [], (
        f"hardcoded {arena.__version__} in {offenders}: use arena.__version__ instead"
    )


def test_user_agents_announce_the_real_version():
    assert skills._USER_AGENT.startswith(f"ArenaDesktop/{arena.__version__}")
    assert connector_setup._UA == f"Arena-Desktop/{arena.__version__}"


def test_the_build_reads_the_version_instead_of_repeating_it():
    build = (ROOT / "scripts" / "build.py").read_text(encoding="utf-8")
    assert '__version__' in build and 'INIT = ' in build
    assert not re.search(r"VERSION\s*=\s*['\"]\d+\.\d+\.\d+", build)


@pytest.mark.parametrize("rel", ["installer/setup.py", "arena-cli.spec"])
def test_packaging_takes_the_version_from_the_app(rel):
    text = (ROOT / rel).read_text(encoding="utf-8")
    assert not re.search(r"['\"]\d+\.\d+\.\d+['\"]", text), f"{rel} hardcodes a version"


def test_the_readme_badge_matches():
    readme = (ROOT / "README.md").read_text(encoding="utf-8")
    badges = set(re.findall(r"badge/version-([\d.]+)-", readme))
    if not badges:
        pytest.skip("no version badge in the README")
    assert badges == {arena.__version__}, f"README badge says {badges}, app says {arena.__version__}"
