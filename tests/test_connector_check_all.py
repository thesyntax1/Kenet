"""Checking every MCP server at once, without hanging on a dead one."""
from pathlib import Path

import pytest

from arena.web import app as web

ROOT = Path(__file__).resolve().parents[1]
JS = ROOT / "arena/web/static/js/13-connectors.js"


@pytest.fixture()
def client(monkeypatch):
    seen = {}

    class FakeManager:
        def list(self):
            return {"servers": [], "presets": [], "config_path": "x"}

        def connect(self, name, timeout=60):
            seen["name"] = name
            seen["timeout"] = timeout
            return {"name": name, "status": "connected", "tools": []}

    monkeypatch.setattr(web, "CONNECTORS", FakeManager())
    return web.app.test_client(), seen


def test_the_test_route_clamps_the_timeout(client):
    api, seen = client
    api.post("/api/connectors/notion/test", json={"timeout": 15})
    assert seen["timeout"] == 15

    api.post("/api/connectors/notion/test", json={"timeout": 5})
    assert seen["timeout"] == 5, "a sweep should not be able to ask for zero seconds"

    api.post("/api/connectors/notion/test", json={"timeout": 9999})
    assert seen["timeout"] == 120, "and not for an hour either"


def test_the_route_defaults_to_a_minute_when_nobody_asks(client):
    api, seen = client
    api.post("/api/connectors/notion/test", json={})
    assert seen["timeout"] == 60


def test_the_ui_has_a_check_button_and_uses_the_short_timeout():
    js = JS.read_text(encoding="utf-8")
    assert "checkAllConnectors" in js
    assert "text: 'Check'" in js
    assert "CHECK_TIMEOUT = 15" in js
    assert "API.testConnector(name, { timeout: CHECK_TIMEOUT })" in js


def test_the_sweep_can_be_stopped_and_reports_what_failed():
    js = JS.read_text(encoding="utf-8")
    assert "let stopped = false" in js and "if (stopped) break" in js
    assert "Servers that did not answer" in js
    assert "checked · " in js, "a summary line rather than a silent modal"
