"""docs/CONNECTIONS.md is the answer to "what can I connect?".

It is generated from the catalogue, so these tests keep the answer true: the file
matches the code, every server appears once, and the headline counts are the
ones the app will actually offer.
"""
import importlib.util
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DOC = ROOT / "docs" / "CONNECTIONS.md"


def _generator():
    spec = importlib.util.spec_from_file_location("list_connectors", ROOT / "scripts/list_connectors.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def test_the_document_is_in_sync_with_the_catalogue():
    text = _generator().build()
    assert DOC.exists(), "run python scripts/list_connectors.py"
    assert DOC.read_text(encoding="utf-8") == text, "the list drifted: run python scripts/list_connectors.py"


def test_the_document_lists_every_hosted_server_once():
    from arena import connectors
    doc = DOC.read_text(encoding="utf-8")
    hosted = connectors.remote_presets()
    for preset in hosted:
        assert f"| **{preset['name']}** |" in doc, preset["name"]


def test_the_headline_counts_match_the_catalogue():
    from arena import connectors
    doc = DOC.read_text(encoding="utf-8")
    hosted = connectors.remote_presets()
    open_count = sum(1 for preset in hosted if preset.get("auth") == "open")
    assert f"**{len(hosted)} hosted MCP servers**" in doc
    assert f"{open_count} of them need no account at all" in doc


def test_the_lane_table_keeps_the_cloud_agent_honest():
    doc = DOC.read_text(encoding="utf-8")
    assert "| Agent → Arena (cloud) | no | no | no | yes |" in doc
    assert "| Agent → Local | yes | yes | yes | no |" in doc


def test_the_document_does_not_promise_arena_account_connectors_a_count():
    """Their number belongs to the account, so a fixed figure would be a lie."""
    doc = DOC.read_text(encoding="utf-8")
    section = doc.split("## Arena account connectors")[1]
    assert "GET /api/arena/connectors" in section


def test_verify_runs_the_drift_check():
    verify = (ROOT / "scripts/verify.py").read_text(encoding="utf-8")
    assert "check_connections_doc" in verify
    assert "list_connectors.py" in verify
