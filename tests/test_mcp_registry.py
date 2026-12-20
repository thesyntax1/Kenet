"""Searching the official MCP Registry and adding what comes back.

No test touches the network: the wire format is faked exactly as the registry
documents it (one record per version, `servers` + `metadata.nextCursor`), and the
add route runs against a temporary mcp.json.
"""
import json

import pytest

from arena import connectors, mcp_registry
from arena.web import app as web


NPM_ROW = {
    "server": {
        "name": "io.github.acme/weather",
        "title": "Weather",
        "description": "Forecast by city.",
        "version": "1.2.0",
        "repository": {"url": "https://github.com/acme/weather", "source": "github"},
        "packages": [{
            "registryType": "npm",
            "identifier": "@acme/weather-mcp",
            "transport": {"type": "stdio"},
            "environmentVariables": [{"name": "ACME_KEY", "description": "API key", "isRequired": True, "isSecret": True}],
        }],
    },
    "_meta": {"io.modelcontextprotocol.registry/official": {"status": "active", "isLatest": True}},
}

REMOTE_ROW = {
    "server": {
        "name": "com.acme/notes",
        "title": "Acme Notes",
        "description": "Read and write notes.",
        "version": "0.3.1",
        "remotes": [{"type": "streamable-http", "url": "https://mcp.acme.com/mcp"}],
    },
    "_meta": {},
}


# ---------------- the wire format ----------------

def test_a_normalized_row_keeps_what_the_ui_shows():
    row = mcp_registry.normalize(NPM_ROW)
    assert row["title"] == "Weather"
    assert row["name"] == "io.github.acme/weather"
    assert row["version"] == "1.2.0"
    assert row["status"] == "active"
    assert row["repository"] == "https://github.com/acme/weather"
    assert row["packages"][0]["registry"] == "npm"
    assert row["packages"][0]["identifier"] == "@acme/weather-mcp"
    assert row["packages"][0]["env"][0]["name"] == "ACME_KEY"
    assert row["addable"] is True


def test_an_unknown_package_type_is_reported_not_crashed():
    row = mcp_registry.normalize({"server": {
        "name": "com.acme/bundle", "packages": [{"registryType": "mcpb", "identifier": "x.mcpb"}]}})
    assert row["packages"] == []
    assert row["unsupported"] == ["mcpb"]
    assert row["addable"] is False


def test_a_dotless_name_still_becomes_something_readable():
    row = mcp_registry.normalize({"server": {"name": "acme-weather_server"}})
    assert row["title"] == "Acme Weather Server"


# ---------------- turning a row into an entry ----------------

def test_an_npm_package_becomes_npx():
    row = mcp_registry.normalize(NPM_ROW)
    name, entry = mcp_registry.to_entry(row, values={"env:ACME_KEY": "secret"})
    assert name == "weather"
    assert entry["command"] == "npx"
    assert entry["args"] == ["-y", "@acme/weather-mcp"]
    assert entry["env"] == {"ACME_KEY": "secret"}


def test_a_pypi_package_becomes_uvx_and_a_container_becomes_docker():
    pypi = mcp_registry.normalize({"server": {"name": "x/py", "packages": [
        {"registryType": "pypi", "identifier": "py-mcp"}]}})
    assert mcp_registry.to_entry(pypi)[1]["args"] == ["py-mcp"]
    assert mcp_registry.to_entry(pypi)[1]["command"] == "uvx"
    oci = mcp_registry.normalize({"server": {"name": "x/box", "packages": [
        {"registryType": "oci", "identifier": "ghcr.io/x/y:1"}]}})
    name, entry = mcp_registry.to_entry(oci)
    assert entry["command"] == "docker" and entry["args"] == ["run", "-i", "--rm", "ghcr.io/x/y:1"]


def test_a_hosted_server_can_go_through_the_sign_in_proxy_or_straight_to_the_url():
    row = mcp_registry.normalize(REMOTE_ROW)
    _, proxy = mcp_registry.to_entry(row, mode="proxy")
    assert proxy["command"] == "npx" and proxy["args"][:2] == ["-y", "mcp-remote"]
    assert proxy["args"][2] == "https://mcp.acme.com/mcp"
    _, direct = mcp_registry.to_entry(row, mode="direct")
    assert direct["url"] == "https://mcp.acme.com/mcp"
    assert "command" not in direct


def test_a_required_value_missing_stops_the_add_with_a_named_reason():
    row = mcp_registry.normalize(NPM_ROW)
    with pytest.raises(mcp_registry.RegistryError) as info:
        mcp_registry.to_entry(row)
    assert "ACME_KEY" in str(info.value)


def test_a_server_that_cannot_run_here_says_so():
    row = mcp_registry.normalize({"server": {"name": "x/b", "packages": [
        {"registryType": "mcpb", "identifier": "a.mcpb"}]}})
    with pytest.raises(mcp_registry.RegistryError) as info:
        mcp_registry.to_entry(row)
    assert ".mcpb" in str(info.value)


# ---------------- the request ----------------

class _Resp:
    def __init__(self, payload, status=200):
        self._payload, self.status_code = payload, status

    def json(self):
        return self._payload


def test_search_always_asks_for_the_latest_version(monkeypatch):
    seen = {}

    def fake_get(url, **kwargs):
        seen["url"] = url
        return _Resp({"servers": [NPM_ROW], "metadata": {"count": 1, "nextCursor": "abc"}})

    monkeypatch.setattr("requests.get", fake_get)
    mcp_registry.clear_cache()
    result = mcp_registry.search("weather")
    assert "version=latest" in seen["url"]
    assert "search=weather" in seen["url"]
    assert "registry.modelcontextprotocol.io/v0.1/servers" in seen["url"]
    assert result["servers"][0]["title"] == "Weather"
    assert result["next_cursor"] == "abc"


def test_a_short_search_never_reaches_the_registry(monkeypatch):
    def boom(*a, **k):
        raise AssertionError("no request should be made")
    monkeypatch.setattr("requests.get", boom)
    with pytest.raises(mcp_registry.RegistryError):
        mcp_registry.search("ab")


def test_the_second_search_is_served_from_cache(monkeypatch):
    calls = []

    def fake_get(url, **kwargs):
        calls.append(url)
        return _Resp({"servers": [], "metadata": {}})

    monkeypatch.setattr("requests.get", fake_get)
    mcp_registry.clear_cache()
    mcp_registry.search("kubernetes")
    mcp_registry.search("kubernetes")
    assert len(calls) == 1


def test_a_422_from_the_registry_becomes_a_readable_message(monkeypatch):
    monkeypatch.setattr("requests.get", lambda url, **k: _Resp({}, status=422))
    mcp_registry.clear_cache()
    with pytest.raises(mcp_registry.RegistryError) as info:
        mcp_registry.search("filesystem")
    assert "three characters" in str(info.value)


def test_a_timeout_is_explained_as_the_registry_being_slow(monkeypatch):
    import requests

    def slow(url, **kwargs):
        raise requests.Timeout()

    monkeypatch.setattr("requests.get", slow)
    mcp_registry.clear_cache()
    with pytest.raises(mcp_registry.RegistryError) as info:
        mcp_registry.search("postgres")
    assert "did not answer" in str(info.value)


# ---------------- the routes ----------------

@pytest.fixture()
def client(tmp_path, monkeypatch):
    path = tmp_path / "mcp.json"
    manager = connectors.ConnectorManager(lambda: tmp_path, config_path=path)
    monkeypatch.setattr(web, "CONNECTORS", manager)
    monkeypatch.setattr(web, "connectors", connectors)
    return web.app.test_client(), manager


def test_the_search_route_returns_what_the_module_found(client, monkeypatch):
    test_client, _ = client
    monkeypatch.setattr(web.mcp_registry, "search",
                        lambda q, limit=20, cursor=None: {"servers": [{"name": "x/y", "title": "Y"}],
                                                          "next_cursor": "", "count": 1, "query": q})
    payload = test_client.get("/api/registry/search?q=weather").get_json()
    assert payload["ok"] and payload["servers"][0]["title"] == "Y"


def test_the_search_route_survives_a_registry_error(client, monkeypatch):
    test_client, _ = client

    def boom(*a, **k):
        raise web.mcp_registry.RegistryError("The registry did not answer in time.")

    monkeypatch.setattr(web.mcp_registry, "search", boom)
    resp = test_client.get("/api/registry/search?q=weather")
    assert resp.status_code == 502
    assert "did not answer" in resp.get_json()["error"]


def test_adding_a_registry_row_writes_mcp_json(client, monkeypatch):
    test_client, manager = client
    monkeypatch.setattr(manager, "connect", lambda name, timeout=45: {"running": False})
    row = mcp_registry.normalize({"server": {
        "name": "com.acme/notes", "title": "Acme Notes",
        "remotes": [{"type": "streamable-http", "url": "https://mcp.acme.com/mcp"}]}})
    result = test_client.post("/api/registry/add", json={"server": row, "mode": "direct"}).get_json()
    assert result["ok"] and result["name"] == "notes"
    saved = json.loads(manager.config_path.read_text(encoding="utf-8"))["mcpServers"]
    assert saved["notes"]["url"] == "https://mcp.acme.com/mcp"


def test_adding_twice_never_overwrites_the_first(client, monkeypatch):
    test_client, manager = client
    monkeypatch.setattr(manager, "connect", lambda name, timeout=45: {"running": False})
    manager.add_entry("notes", {"url": "https://example.test/mcp"})
    row = mcp_registry.normalize(REMOTE_ROW)
    result = test_client.post("/api/registry/add", json={"server": row, "mode": "direct"}).get_json()
    assert result["name"] == "notes-2"
    servers = json.loads(manager.config_path.read_text(encoding="utf-8"))["mcpServers"]
    assert servers["notes"]["url"] == "https://example.test/mcp", "the original stays"


def test_a_missing_required_value_is_a_400_with_the_name_in_it(client):
    test_client, _ = client
    row = mcp_registry.normalize(NPM_ROW)
    resp = test_client.post("/api/registry/add", json={"server": row, "mode": "package"})
    assert resp.status_code == 400
    assert "ACME_KEY" in resp.get_json()["error"]


def test_the_add_route_wants_a_row(client):
    test_client, _ = client
    assert test_client.post("/api/registry/add", json={}).status_code == 400


# ---------------- the panel ----------------

def test_the_plugins_page_offers_the_registry():
    from pathlib import Path
    root = Path(__file__).resolve().parents[1]
    js = (root / "arena/web/static/js/18-pages.js").read_text(encoding="utf-8")
    api = (root / "arena/web/static/js/02-api.js").read_text(encoding="utf-8")
    assert "Search registry" in js
    assert "openRegistrySearchModal" in js and "openRegistryAddDialog" in js
    assert "searchMcpRegistry" in api and "addMcpRegistryServer" in api
    assert "Load more" in js, "paging through cursor results has to be possible"


# ---------------- the rest of the server.json vocabulary ----------------

def test_runtime_hint_and_fixed_arguments_are_kept(tmp_path):
    """A CLI that bundles an MCP server says so with runtimeHint + packageArguments."""
    row = mcp_registry.normalize({"server": {"name": "io.snyk/cli-mcp", "packages": [{
        "registryType": "npm", "identifier": "snyk", "version": "1.1298.0", "runtimeHint": "npx",
        "packageArguments": [{"type": "positional", "value": "mcp"},
                             {"type": "named", "name": "-t", "default": "stdio"}]}]}})
    _, entry = mcp_registry.to_entry(row)
    assert entry["command"] == "npx"
    assert entry["args"] == ["-y", "snyk@1.1298.0", "mcp", "-t", "stdio"]


def test_a_positional_argument_the_user_must_give_is_asked_for_by_hint():
    row = mcp_registry.normalize({"server": {"name": "filesystem", "packages": [{
        "registryType": "npm", "identifier": "@modelcontextprotocol/server-filesystem",
        "packageArguments": [{"type": "positional", "valueHint": "target_dir", "isRequired": True}]}]}})
    needs = mcp_registry.requirements(row, mode="package")
    assert [item["label"] for item in needs] == ["target_dir"]
    _, entry = mcp_registry.to_entry(row, mode="package", values={"arg:target_dir": "C:/work"})
    assert entry["args"][-1] == "C:/work"


def test_a_package_version_is_pinned_for_every_registry_type():
    npm = mcp_registry.normalize({"server": {"name": "x/a", "packages": [
        {"registryType": "npm", "identifier": "pkg", "version": "2.0.1"}]}})
    assert mcp_registry.to_entry(npm)[1]["args"][1] == "pkg@2.0.1"
    pypi = mcp_registry.normalize({"server": {"name": "x/b", "packages": [
        {"registryType": "pypi", "identifier": "pkg", "version": "2.0.1"}]}})
    assert mcp_registry.to_entry(pypi)[1]["args"][-1] == "pkg==2.0.1"
    oci = mcp_registry.normalize({"server": {"name": "x/c", "packages": [
        {"registryType": "oci", "identifier": "ghcr.io/x/y", "version": "2.0.1"}]}})
    assert mcp_registry.to_entry(oci)[1]["args"][-1] == "ghcr.io/x/y:2.0.1"


def test_remote_headers_and_url_variables_are_filled_in():
    row = mcp_registry.normalize({"server": {"name": "x/multi", "remotes": [{
        "type": "streamable-http", "url": "https://mcp.x.com/{tenant}/mcp",
        "headers": [{"name": "X-API-Key", "isRequired": True, "isSecret": True}],
        "variables": {"tenant": {"isRequired": True, "description": "Your cell"}}}]}})
    needs = mcp_registry.requirements(row, mode="direct")
    assert [item["key"] for item in needs] == ["header:X-API-Key", "var:tenant"]
    _, entry = mcp_registry.to_entry(row, mode="direct",
                                     values={"var:tenant": "us1", "header:X-API-Key": "k1"})
    assert entry["url"] == "https://mcp.x.com/us1/mcp"
    assert entry["headers"] == {"X-API-Key": "k1"}


def test_headers_reach_the_sign_in_proxy_as_arguments():
    row = mcp_registry.normalize({"server": {"name": "x/h", "remotes": [{
        "url": "https://mcp.x.com/mcp",
        "headers": [{"name": "X-API-Key", "isRequired": True}]}]}})
    _, entry = mcp_registry.to_entry(row, mode="proxy", values={"header:X-API-Key": "k1"})
    assert entry["args"][:4] == ["-y", "mcp-remote", "https://mcp.x.com/mcp", "--header"]
    assert entry["args"][4] == "X-API-Key: k1"


def test_a_defaulted_value_is_used_without_asking():
    row = mcp_registry.normalize({"server": {"name": "x/d", "packages": [{
        "registryType": "npm", "identifier": "pkg",
        "environmentVariables": [{"name": "REGION", "default": "eu", "isRequired": True}]}]}})
    assert mcp_registry.requirements(row, mode="package") == []
    assert mcp_registry.to_entry(row, mode="package")[1]["env"] == {"REGION": "eu"}


def test_a_server_offering_both_builds_lists_both():
    row = mcp_registry.normalize({"server": {
        "name": "hybrid",
        "packages": [{"registryType": "npm", "identifier": "@x/hybrid", "runtimeHint": "npx"}],
        "remotes": [{"type": "streamable-http", "url": "https://x.dev/mcp"}]}})
    opts = mcp_registry.options(row)
    assert opts["packages"][0]["identifier"] == "@x/hybrid"
    assert opts["remotes"][0]["type"] == "streamable-http"
    assert mcp_registry.to_entry(row, mode="package")[1]["command"] == "npx"
    assert mcp_registry.to_entry(row, mode="direct")[1]["url"] == "https://x.dev/mcp"


# ---------------- the plan route ----------------

def test_the_plan_route_previews_the_command(client):
    test_client, _ = client
    row = mcp_registry.normalize({"server": {"name": "io.modelcontextprotocol/filesystem", "packages": [{
        "registryType": "npm", "identifier": "@modelcontextprotocol/server-filesystem",
        "packageArguments": [{"type": "positional", "valueHint": "target_dir", "isRequired": True}]}]}})
    plan = test_client.post("/api/registry/plan",
                            json={"server": row, "mode": "package"}).get_json()
    assert plan["ok"] is True
    assert plan["preview"] == "npx -y @modelcontextprotocol/server-filesystem <target_dir>"
    assert plan["requirements"][0]["key"] == "arg:target_dir"


def test_the_add_route_refuses_a_missing_input_and_says_which(client):
    test_client, _ = client
    row = mcp_registry.normalize({"server": {"name": "x/multi", "remotes": [{
        "url": "https://mcp.x.com/{tenant}/mcp",
        "variables": {"tenant": {"isRequired": True}}}]}})
    resp = test_client.post("/api/registry/add", json={"server": row, "mode": "direct"})
    assert resp.status_code == 400
    payload = resp.get_json()
    assert "tenant" in payload["error"]
    assert payload["requirements"][0]["key"] == "var:tenant"


def test_the_add_route_writes_the_filled_entry(client, monkeypatch):
    test_client, manager = client
    monkeypatch.setattr(manager, "connect", lambda name, timeout=45: {"running": False})
    row = mcp_registry.normalize({"server": {"name": "x/multi", "remotes": [{
        "url": "https://mcp.x.com/{tenant}/mcp",
        "headers": [{"name": "X-API-Key", "isRequired": True}],
        "variables": {"tenant": {"isRequired": True}}}]}})
    result = test_client.post("/api/registry/add", json={
        "server": row, "mode": "direct",
        "values": {"var:tenant": "us1", "header:X-API-Key": "k1"}}).get_json()
    assert result["ok"], result
    saved = json.loads(manager.config_path.read_text(encoding="utf-8"))["mcpServers"]
    assert saved["multi"]["url"] == "https://mcp.x.com/us1/mcp"
    assert saved["multi"]["headers"] == {"X-API-Key": "k1"}


def test_the_dialog_draws_every_input_kind():
    from pathlib import Path
    js = (Path(__file__).resolve().parents[1] / "arena/web/static/js/18-pages.js").read_text(encoding="utf-8")
    assert "planMcpRegistryServer" in js
    assert "requirements" in js and "choices" in js
    assert "registry-preview" in js, "the user should see the command before adding it"
    assert "Which build" in js, "a server with several builds has to be selectable"
