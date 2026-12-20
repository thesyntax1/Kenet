"""Exporting and importing the MCP server list.

Two promises to hold:
  * an export never carries a credential unless the caller explicitly asks for
    it, and
  * an import validates everything first, never overwrites an existing server
    by accident, and reports what it did.
"""

import json

import pytest

from arena import connectors


def _manager(tmp_path):
    return connectors.ConnectorManager(lambda: tmp_path, tmp_path / "mcp.json")


def _write(path, servers):
    path.write_text(json.dumps({"mcpServers": servers}), encoding="utf-8")


def _read(path):
    return json.loads(path.read_text(encoding="utf-8"))["mcpServers"]


def test_export_redacts_env_headers_and_query_keys(tmp_path):
    config = tmp_path / "mcp.json"
    _write(config, {
        "filesystem": {"command": "npx", "args": ["-y", "server-filesystem", "/tmp"],
                       "env": {"API_TOKEN": "super-secret", "PLAIN": "keep-me"}},
        "hosted": {"url": "https://example.com/mcp?tavilyApiKey=tvly-123&page=2",
                   "headers": {"Authorization": "Bearer abc", "X-Trace": "1"}},
    })

    payload = _manager(tmp_path).export_servers()
    exported = payload["servers"]

    assert payload["secrets_included"] is False
    assert exported["filesystem"]["env"] == {"API_TOKEN": connectors.REDACTED, "PLAIN": connectors.REDACTED}
    assert exported["hosted"]["headers"]["Authorization"] == connectors.REDACTED
    assert exported["hosted"]["headers"]["X-Trace"] == "1"
    assert "tvly-123" not in exported["hosted"]["url"]
    assert "page=2" in exported["hosted"]["url"]
    assert "super-secret" not in json.dumps(payload)


def test_export_can_include_secrets_when_asked(tmp_path):
    config = tmp_path / "mcp.json"
    _write(config, {"filesystem": {"command": "npx", "env": {"API_TOKEN": "super-secret"}}})

    payload = _manager(tmp_path).export_servers(include_secrets=True)

    assert payload["secrets_included"] is True
    assert payload["servers"]["filesystem"]["env"]["API_TOKEN"] == "super-secret"


def test_import_adds_new_servers_and_reports_the_rest(tmp_path):
    config = tmp_path / "mcp.json"
    _write(config, {"filesystem": {"command": "npx"}})
    manager = _manager(tmp_path)

    result = manager.import_servers({"version": 1, "servers": {
        "filesystem": {"command": "npx", "args": ["other"]},   # already there
        "fetch": {"command": "uvx", "args": ["mcp-server-fetch"]},
        "broken": {"command": ""},                              # nothing to run
        "bad name!": {"command": "npx"},                        # not a legal name
    }})

    assert result["added"] == ["fetch"]
    assert result["skipped"] == ["filesystem"]
    assert set(result["invalid"]) == {"broken", "bad name!"}
    servers = _read(config)
    assert servers["filesystem"] == {"command": "npx"}, "an existing server is not overwritten"
    assert servers["fetch"]["args"] == ["mcp-server-fetch"]
    assert "broken" not in servers and "bad name!" not in servers


def test_import_rejects_a_payload_that_is_not_an_export(tmp_path):
    manager = _manager(tmp_path)
    for payload in ({}, {"servers": []}, None, ["servers"], "servers"):
        with pytest.raises(ValueError):
            manager.import_servers(payload)

    # Inside a valid envelope, one bad entry is reported instead of failing the
    # whole import: the good ones still go in.
    result = manager.import_servers({"servers": {"x": "not an object"}})
    assert result["added"] == [] and list(result["invalid"]) == ["x"]


def test_overwrite_is_opt_in(tmp_path):
    config = tmp_path / "mcp.json"
    _write(config, {"filesystem": {"command": "npx", "args": ["old"]}})

    result = _manager(tmp_path).import_servers(
        {"servers": {"filesystem": {"command": "npx", "args": ["new"]}}}, overwrite=True)

    assert result["added"] == [] and result["replaced"] == ["filesystem"]
    assert _read(config)["filesystem"]["args"] == ["new"]


def test_a_round_trip_keeps_the_server_names(tmp_path):
    source = tmp_path / "source"
    source.mkdir()
    _write(source / "mcp.json", {
        "filesystem": {"command": "npx", "args": ["-y", "server-filesystem", "/tmp"]},
        "hosted": {"url": "https://mcp.example.com/mcp"},
    })
    payload = connectors.ConnectorManager(lambda: source, source / "mcp.json").export_servers()

    target = tmp_path / "target"
    target.mkdir()
    result = connectors.ConnectorManager(lambda: target, target / "mcp.json").import_servers(payload)

    assert sorted(result["added"]) == ["filesystem", "hosted"]
    assert sorted(_read(target / "mcp.json")) == ["filesystem", "hosted"]


def test_the_routes_answer_under_the_api_guard():
    import arena.web.app as web  # the whole web namespace, guard included

    client = web.app.test_client()
    export = client.get("/api/connectors/export")
    assert export.status_code == 200
    assert export.headers.get("Cache-Control") == "no-store"
    body = export.get_json()
    assert set(body) >= {"version", "servers", "secrets_included"}

    bad = client.post("/api/connectors/import", json={"nope": True})
    assert bad.status_code == 400
    assert bad.get_json()["ok"] is False


def test_overwrite_reports_replacements_separately(tmp_path):
    config = tmp_path / "mcp.json"
    _write(config, {"old": {"command": "npx", "args": ["-y", "one"]}})
    manager = _manager(tmp_path)

    result = manager.import_servers({"servers": {
        "old": {"command": "npx", "args": ["-y", "two"]},
        "fresh": {"url": "https://example.invalid/mcp"},
    }}, overwrite=True)

    assert result["replaced"] == ["old"]
    assert result["added"] == ["fresh"]
    assert _read(config)["old"]["args"] == ["-y", "two"]
