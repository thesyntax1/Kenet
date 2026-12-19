"""The MCP backup UI: two buttons in the app, three promises in the code.

The export/import endpoints existed before but nothing called them, so the only
way to move servers between machines was editing JSON by hand. These tests keep
the buttons wired and keep the safe path the default one.
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CONNECTORS_JS = ROOT / "arena/web/static/js/13-connectors.js"
API_JS = ROOT / "arena/web/static/js/02-api.js"


def _read(path):
    return path.read_text(encoding="utf-8")


def test_the_ui_has_a_backup_button_that_opens_the_backup_sheet():
    js = _read(CONNECTORS_JS)
    assert "openConnectorBackupModal" in js
    assert "text: 'Backup'" in js, "the button has to be findable, not hidden in a menu"


def test_export_goes_through_the_api_without_secrets_by_default():
    api = _read(API_JS)
    js = _read(CONNECTORS_JS)
    assert "exportConnectors" in api and "importConnectors" in api
    # The default argument is what runs when nobody asks otherwise.
    assert "includeSecrets = false" in api
    assert "exportConnectorsFile({ includeSecrets: false })" in js, "the plain export must not ask the server for secrets"
    # Secrets need a second, explicit confirmation.
    assert "confirmSecretExport" in js
    assert "Export with secrets" in js


def test_export_with_secrets_says_what_the_file_becomes():
    js = _read(CONNECTORS_JS)
    assert "That file is a password" in js, "a plain-text key file has to be named as such"


def test_import_asks_before_replacing_an_existing_server():
    js = _read(CONNECTORS_JS)
    assert "Import MCP servers?" in js
    assert "'Keep existing'" in js and "'Replace'" in js
    assert "applyConnectorImport(bundle, false)" in js and "applyConnectorImport(bundle, true)" in js


def test_import_reports_refused_entries_instead_of_swallowing_them():
    js = _read(CONNECTORS_JS)
    assert "Some servers were refused" in js
    assert "replaced" in js, "an overwrite has to be reported as one"
    assert "already here" in js


def test_a_broken_backup_file_is_refused_before_any_write():
    js = _read(CONNECTORS_JS)
    assert "That file is not valid JSON." in js
    assert "no servers object" in js


def test_connecting_reports_how_long_it_took_and_how_many_tools():
    js = _read(CONNECTORS_JS)
    assert "timed = false" in js
    assert "tools.length" in js and "seconds" in js


# ---------- the routes the buttons call, exercised over HTTP ----------

import json  # noqa: E402

import pytest  # noqa: E402

from arena import connectors  # noqa: E402
from arena.web import app as web  # noqa: E402


@pytest.fixture()
def api(tmp_path, monkeypatch):
    config = tmp_path / "mcp.json"
    config.write_text(json.dumps({"mcpServers": {"existing": {
        "command": "npx", "args": ["-y", "thing"],
        "env": {"API_KEY": "sk-live-secret"}}}}), encoding="utf-8")
    manager = connectors.ConnectorManager(lambda: tmp_path, config)
    monkeypatch.setattr(web, "CONNECTORS", manager)
    return web.app.test_client(), config


def test_export_route_redacts_unless_asked(api):
    client, config = api
    payload = client.get("/api/connectors/export").get_json()
    assert payload["secrets_included"] is False
    assert "sk-live-secret" not in json.dumps(payload)
    assert payload["servers"]["existing"]["command"] == "npx", "the shape survives, only the secret does not"


def test_export_route_can_include_secrets_on_request(api):
    client, config = api
    payload = client.get("/api/connectors/export?secrets=include").get_json()
    assert payload["secrets_included"] is True
    assert payload["servers"]["existing"]["env"]["API_KEY"] == "sk-live-secret"


def test_import_route_reports_what_it_did(api):
    client, config = api
    bundle = {"servers": {
        "existing": {"command": "npx", "args": ["-y", "other"]},
        "brand_new": {"url": "https://example.invalid/mcp"},
    }}
    kept = client.post("/api/connectors/import", json=bundle).get_json()
    assert kept["added"] == ["brand_new"] and kept["skipped"] == ["existing"]
    assert kept["replaced"] == []

    replaced = client.post("/api/connectors/import", json=dict(bundle, overwrite=True)).get_json()
    assert replaced["added"] == [], "nothing new was added the second time"
    # Flask sorts JSON keys, so compare as a set rather than trusting an order.
    assert set(replaced["replaced"]) == {"existing", "brand_new"}, "an overwrite is a replacement"
    saved = json.loads(config.read_text(encoding="utf-8"))["mcpServers"]
    assert saved["existing"]["args"] == ["-y", "other"]


def test_import_route_refuses_a_file_that_is_not_an_export(api):
    client, _config = api
    resp = client.post("/api/connectors/import", json={"nope": True})
    assert resp.status_code == 400
    assert "Expected an export file" in resp.get_json()["error"]
