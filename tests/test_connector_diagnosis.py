"""When no MCP tool reaches the model, the app has to say which server is the
problem — in the chat and in the panel — instead of leaving the answer to
"the AI ignored my connectors".
"""
import json
import pytest

from arena import connectors
from arena.web import app as web


# ---------------- the words ----------------

def test_a_server_that_works_says_how_many_tools():
    assert connectors.explain_status("connected", None, 3, True) == "ready with 3 tools"
    assert connectors.explain_status("connected", None, 1, True) == "ready with 1 tool"


def test_a_connected_server_with_no_tools_is_not_called_ready():
    text = connectors.explain_status("connected", None, 0, True)
    assert "no tools" in text


def test_a_missing_sign_in_is_named_as_such():
    text = connectors.explain_status("error", "HTTP 401 Unauthorized", 0, True)
    assert text.startswith("needs a sign-in or a token")
    assert "401" in text


def test_a_missing_command_is_named_as_such():
    for error in ("npx: ENOENT", "'uv' is not recognized as an internal command",
                  "uvx: command not found"):
        text = connectors.explain_status("error", error, 0, True)
        assert text.startswith("its command is not installed"), error


def test_an_unknown_error_is_passed_through_in_one_line():
    text = connectors.explain_status("error", "socket hang up\nafter 3 tries", 0, True)
    assert text == "socket hang up after 3 tries"


def test_a_disabled_server_says_off_and_not_error():
    assert connectors.explain_status("disabled", "HTTP 401", 0, False) == "turned off"


# ---------------- the sentence ----------------

def test_the_chat_notice_lists_the_broken_servers():
    text = connectors.missing_text({"servers": [
        {"name": "linear", "title": "Linear", "enabled": True, "reason": "needs a sign-in or a token: HTTP 401"},
        {"name": "weather", "title": "Weather", "enabled": True, "reason": "its command is not installed: npx: ENOENT"},
    ]})
    assert "No MCP tool reached the model" in text
    assert "Linear (needs a sign-in" in text and "Weather (its command" in text
    assert "Connectors" in text


def test_five_broken_servers_are_shortened_not_dropped():
    rows = [{"name": f"s{i}", "title": f"S{i}", "enabled": True, "reason": "x"} for i in range(5)]
    text = connectors.missing_text({"servers": rows})
    assert "and 1 more" in text


def test_nothing_configured_means_nothing_to_say():
    assert connectors.missing_text({"servers": []}) == ""


# ---------------- the manager ----------------

def test_diagnose_reports_every_server_with_a_reason(tmp_path, monkeypatch):
    cfg = {"mcpServers": {
        "a-on": {"transport": "stdio", "command": "node", "args": ["a.js"], "enabled": True},
        "b-off": {"transport": "stdio", "command": "node", "args": ["b.js"], "enabled": False},
    }}
    path = tmp_path / "mcp.json"
    path.write_text(json.dumps(cfg), encoding="utf-8")
    manager = connectors.ConnectorManager(lambda: tmp_path, config_path=path)
    report = manager.diagnose()
    assert report["configured"] == 2 and report["enabled"] == 1
    by_name = {row["name"]: row for row in report["servers"]}
    assert by_name["b-off"]["reason"] == "turned off"
    assert by_name["a-on"]["tools"] == 0
    assert report["servers"][0]["name"] == "a-on", "a live server is listed before a disabled one"


def test_diagnose_survives_a_broken_mcp_json(tmp_path):
    path = tmp_path / "mcp.json"
    path.write_text("{ this is not json", encoding="utf-8")
    manager = connectors.ConnectorManager(lambda: tmp_path, config_path=path)
    report = manager.diagnose()
    assert report["configured"] == 0 and report["problem"]
    assert connectors.missing_text(report) == ""


# ---------------- the route and the chat ----------------

@pytest.fixture()
def client(monkeypatch):
    monkeypatch.setattr(web.CONNECTORS, "diagnose", lambda: {
        "configured": 1, "enabled": 1, "tools": 0,
        "servers": [{"name": "linear", "title": "Linear", "enabled": True, "status": "error",
                     "tools": 0, "error": "HTTP 401", "reason": "needs a sign-in or a token: HTTP 401"}],
    })
    return web.app.test_client()


def test_the_diagnose_route_answers(client):
    payload = client.get("/api/connectors/diagnose").get_json()
    assert payload["configured"] == 1
    assert payload["servers"][0]["reason"].startswith("needs a sign-in")


def test_the_chat_turn_gets_the_same_sentence(monkeypatch):
    # The web parts share one namespace, so the helper lives on the app module.
    monkeypatch.setattr(web.CONNECTORS, "diagnose", lambda: {
        "configured": 1, "enabled": 1, "tools": 0,
        "servers": [{"name": "linear", "title": "Linear", "enabled": True, "reason": "needs a sign-in or a token: HTTP 401"}],
    })
    text = web._mcp_missing_note()
    assert "Linear (needs a sign-in" in text


def test_a_broken_diagnose_never_breaks_the_turn(monkeypatch):
    def boom():
        raise RuntimeError("mcp.json exploded")

    monkeypatch.setattr(web.CONNECTORS, "diagnose", boom)
    assert web._mcp_missing_note() == ""


# ---------------- the panel ----------------

def test_the_connectors_panel_has_the_button_and_the_modal():
    from pathlib import Path
    root = Path(__file__).resolve().parents[1]
    js = (root / "arena/web/static/js/13-connectors.js").read_text(encoding="utf-8")
    api = (root / "arena/web/static/js/02-api.js").read_text(encoding="utf-8")
    assert "Can the AI use these?" in js
    assert "openConnectorDiagnosis" in js
    assert "diagnoseConnectors" in api
    assert "reach the AI" in js, "the modal must state the count in plain words"


# ---------------- the lanes that cannot see local MCPs ----------------

def test_arena_agent_says_why_local_mcps_are_missing():
    """The native lane is cloud-only: no CONNECTORS call anywhere in it."""
    from pathlib import Path
    root = Path(__file__).resolve().parents[1]
    native = (root / "arena/web/server/arena_agent.py").read_text(encoding="utf-8")
    assert "CONNECTORS" not in native
    assert "runs in arena.ai's cloud" in web.ARENA_AGENT_MCP_NOTE
    assert "Direct" in web.ARENA_AGENT_MCP_NOTE, "the note has to name a lane that works"


def test_the_note_is_emitted_in_the_agent_lane():
    from pathlib import Path
    send = (Path(__file__).resolve().parents[1] / "arena/web/server/send.py").read_text(encoding="utf-8")
    assert "yield _sse({\"type\": \"notice\", \"level\": \"warn\", \"text\": ARENA_AGENT_MCP_NOTE})" in send
    assert "TOOLS_OFF_MCP_NOTE" in send


def test_turning_tools_off_is_explained_too():
    assert "Workspace tools are off" in web.TOOLS_OFF_MCP_NOTE
    assert "composer" in web.TOOLS_OFF_MCP_NOTE


def test_a_long_error_is_shortened_in_the_chat_sentence():
    long_error = "MCP initialize failed: Could not reach https://example.test/mcp " + "x" * 300
    text = connectors.missing_text({"servers": [
        {"name": "s", "title": "S", "enabled": True, "reason": long_error}]})
    assert len(text) < 260
    assert text.endswith("cannot use them.")


def test_the_error_prefix_is_dropped():
    text = connectors.explain_status("error", "RuntimeError: MCP initialize failed", 0, True)
    assert text == "MCP initialize failed"


# ---------------- the two connector worlds, side by side ----------------

def test_the_agent_cards_count_both_worlds():
    from pathlib import Path
    js = (Path(__file__).resolve().parents[1] / "arena/web/static/js/12-settings.js").read_text(encoding="utf-8")
    conn = (Path(__file__).resolve().parents[1] / "arena/web/static/js/13-connectors.js").read_text(encoding="utf-8")
    assert "connectorWorldSummary" in js and "cloudWorldNote" in js and "localWorldNote" in js
    assert "Arena account connectors are not available here" in conn
    assert "Local MCP servers are not available in this agent" in conn


def test_the_panel_says_which_lanes_use_local_servers():
    from pathlib import Path
    js = (Path(__file__).resolve().parents[1] / "arena/web/static/js/13-connectors.js").read_text(encoding="utf-8")
    assert "Agent \\u2192 Local use them" in js
    assert "Arena Agent (cloud) cannot" in js
