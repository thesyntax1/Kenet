"""A run artifact expires and needs a login; a release is a plain link.

These tests hold the workflow to that: the release step exists, it can only run
when someone asked for it (or on a tag), and it uploads exactly the files the
build verified.
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
WORKFLOW = ROOT / ".github/workflows/desktop-build.yml"


def _text():
    return WORKFLOW.read_text(encoding="utf-8")


def test_a_manual_run_can_publish_a_downloadable_release():
    text = _text()
    assert "publish_release" in text
    assert "type: boolean" in text and "default: false" in text, "publishing must be opt-in"


def test_tags_publish_without_being_asked():
    text = _text()
    assert "startsWith(github.ref, 'refs/tags/v') || inputs.publish_release" in text


def test_the_release_step_uploads_the_verified_files():
    text = _text()
    for name in ("Arena-Desktop.exe", "Arena-Desktop-Setup.exe", "Arena-Desktop.exe.sha256", "BUILD.txt"):
        assert f"dist/release/{name}" in text, name
    assert "gh release upload" in text
    assert "--clobber" in text, "re-running a build must replace the previous file, not fail"


def test_a_release_is_marked_prerelease_and_unsigned_honestly():
    text = _text()
    assert "--prerelease" in text, "an unsigned branch build must not look like a stable release"
    assert "unsigned" in text.lower()
    assert "SmartScreen" in text


def test_the_workflow_can_write_but_says_why():
    text = _text()
    assert "permissions:\n  contents: write" in text
    assert "only used by the release step" in text


def test_the_installer_gets_its_own_checksum():
    """The file someone double-clicks is the setup, so it needs a hash too."""
    text = _text()
    assert "Arena-Desktop-Setup.exe.sha256" in text
    build = (ROOT / "scripts/build.py").read_text(encoding="utf-8")
    assert 'for name in ("Arena-Desktop.exe", "Arena-Desktop-Setup.exe")' in build


def test_the_release_notes_warn_about_antivirus_honestly():
    text = _text()
    assert "Antivirus" in text
    assert "docs/RELEASE_SIGNING.md" in text


def test_the_signing_docs_explain_the_false_positive_and_where_to_report_it():
    doc = (ROOT / "docs/RELEASE_SIGNING.md").read_text(encoding="utf-8")
    assert "false-positive-file-form" in doc, "Avast report link"
    assert "wdsi/filesubmission" in doc, "Microsoft report link"
    assert "Yine de aç" in doc, "the actual button the user has to press"
    assert "Prevalence" in doc, "why it happens"


def test_the_repository_publishes_a_code_signing_policy():
    policy = (ROOT / "docs/CODE_SIGNING_POLICY.md").read_text(encoding="utf-8")
    readme = (ROOT / "README.md").read_text(encoding="utf-8")
    assert "## Code signing policy" in readme
    assert "SignPath Foundation" in policy and "SignPath Foundation" in readme
    assert "approver" in policy.lower()
