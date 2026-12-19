"""Browser sign-in for a hosted MCP server, with no Node and no mcp-remote.

The authorization server here is a real HTTP server on a loopback port, so the
flow that runs in the app (metadata discovery, dynamic registration, PKCE,
loopback callback, token exchange, refresh) is exercised for real — only the
browser is replaced by a function that calls the authorization endpoint itself.
"""
import base64
import hashlib
import json
import threading
import time
import urllib.parse
from http.server import BaseHTTPRequestHandler, HTTPServer

import pytest

from arena import mcp_oauth


class AuthServer:
    """A minimal RFC 8414 + RFC 7591 + RFC 6749 authorization server."""

    def __init__(self):
        self.codes = {}
        self.tokens = {}
        self.refreshed = []
        self.registered = []
        self.last_authorize = {}
        self.verifier_seen = ""
        outer = self

        class Handler(BaseHTTPRequestHandler):
            def log_message(self, *a):
                pass

            def _send(self, payload, status=200):
                data = json.dumps(payload).encode()
                self.send_response(status)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                self.wfile.write(data)

            def do_GET(self):  # noqa: N802
                path = urllib.parse.urlsplit(self.path).path
                if path == "/.well-known/oauth-authorization-server":
                    self._send({
                        "issuer": outer.base,
                        "authorization_endpoint": f"{outer.base}/authorize",
                        "token_endpoint": f"{outer.base}/token",
                        "registration_endpoint": f"{outer.base}/register",
                        "scopes_supported": ["mcp.read", "mcp.write"],
                    })
                    return
                if path == "/authorize":
                    outer.last_authorize = urllib.parse.parse_qs(urllib.parse.urlsplit(self.path).query)
                    code = "code-" + str(len(outer.codes) + 1)
                    outer.codes[code] = {"challenge": outer.last_authorize["code_challenge"][0]}
                    target = outer.last_authorize["redirect_uri"][0]
                    location = (f"{target}?code={code}"
                                f"&state={outer.last_authorize['state'][0]}")
                    self.send_response(302)
                    self.send_header("Location", location)
                    self.end_headers()
                    return
                if path.startswith("/.well-known/oauth-protected-resource"):
                    self._send({"authorization_servers": [outer.base],
                                "resource": f"{outer.base}/mcp"})
                    return
                self._send({"error": "not_found"}, 404)

            def do_POST(self):  # noqa: N802
                path = urllib.parse.urlsplit(self.path).path
                length = int(self.headers.get("Content-Length") or 0)
                raw = self.rfile.read(length) if length else b""
                if path == "/register":
                    body = json.loads(raw or b"{}")
                    outer.registered.append(body)
                    self._send({"client_id": "client-abc", "redirect_uris": body.get("redirect_uris", [])}, 201)
                    return
                form = urllib.parse.parse_qs(raw.decode())
                if path == "/token":
                    if form.get("grant_type") == ["refresh_token"]:
                        outer.refreshed.append(form)
                        self._send({"access_token": "refreshed-token", "expires_in": 3600,
                                    "token_type": "Bearer"})
                        return
                    code = (form.get("code") or [""])[0]
                    entry = outer.codes.get(code)
                    if not entry:
                        self._send({"error": "invalid_grant"}, 400)
                        return
                    verifier = (form.get("code_verifier") or [""])[0]
                    outer.verifier_seen = verifier
                    digest = hashlib.sha256(verifier.encode()).digest()
                    challenge = base64.urlsafe_b64encode(digest).decode().rstrip("=")
                    if challenge != entry["challenge"]:
                        self._send({"error": "invalid_grant", "error_description": "PKCE mismatch"}, 400)
                        return
                    self._send({"access_token": "access-token", "refresh_token": "refresh-token",
                                "expires_in": 3600, "token_type": "Bearer"})
                    return
                if path == "/mcp":
                    self._send({"jsonrpc": "2.0", "id": 1, "result": {}})
                    return
                self._send({"error": "not_found"}, 404)

        self.httpd = HTTPServer(("127.0.0.1", 0), Handler)
        self.base = f"http://127.0.0.1:{self.httpd.server_port}"
        self.thread = threading.Thread(target=self.httpd.serve_forever, daemon=True)
        self.thread.start()

    def close(self):
        self.httpd.shutdown()
        self.httpd.server_close()


@pytest.fixture()
def auth_server():
    server = AuthServer()
    yield server
    server.close()


def _browser(server):
    """Stand in for webbrowser.open: visit the authorize URL, follow the redirect."""
    import requests

    def opener(url):
        response = requests.get(url, allow_redirects=False, timeout=5)
        assert response.status_code == 302
        requests.get(response.headers["Location"], timeout=5)
        return True
    return opener


def test_the_flow_registers_pkce_and_returns_a_token(auth_server, tmp_path, monkeypatch):
    monkeypatch.setattr(mcp_oauth, "save_token", lambda *a, **k: tmp_path / "x.json")
    token = mcp_oauth.interactive_sign_in(f"{auth_server.base}/mcp", opener=_browser(auth_server))
    assert token["access_token"] == "access-token"
    assert token["refresh_token"] == "refresh-token"
    assert token["_meta"]["issuer"] == auth_server.base
    # Dynamic registration asked for a public client with the loopback redirect.
    body = auth_server.registered[0]
    assert body["token_endpoint_auth_method"] == "none"
    assert body["redirect_uris"][0].startswith("http://127.0.0.1:")
    assert body["redirect_uris"][0].endswith("/oauth/callback")
    # PKCE: S256 challenge on the way out, verifier on the way back.
    assert auth_server.last_authorize["code_challenge_method"] == ["S256"]
    assert auth_server.last_authorize["code_challenge"][0] != auth_server.verifier_seen
    assert len(auth_server.last_authorize["code_challenge"][0]) >= 40


def test_state_is_checked_before_anything_is_accepted(auth_server, tmp_path, monkeypatch):
    monkeypatch.setattr(mcp_oauth, "save_token", lambda *a, **k: tmp_path / "x.json")
    import requests

    def hostile(url):
        parsed = urllib.parse.urlsplit(url)
        query = urllib.parse.parse_qs(parsed.query)
        target = query["redirect_uri"][0]
        requests.get(f"{target}?code=stolen&state=not-the-state", timeout=5)
        return True

    with pytest.raises(mcp_oauth.OAuthError) as info:
        mcp_oauth.interactive_sign_in(f"{auth_server.base}/mcp", opener=hostile)
    assert "state" in str(info.value)


def test_a_server_without_metadata_says_so(tmp_path):
    with pytest.raises(mcp_oauth.OAuthUnavailable):
        mcp_oauth.discover_resource("http://127.0.0.1:9/mcp")


def test_tokens_are_encrypted_on_disk(tmp_path, monkeypatch):
    from arena import crypto

    # A reversible stand-in for DPAPI: the point is that the file is not plain
    # JSON, and the token cannot be read straight out of it.
    monkeypatch.setattr(crypto, "encrypt", lambda data: data[::-1])
    monkeypatch.setattr(crypto, "decrypt", lambda data: data[::-1])
    path = mcp_oauth.save_token(tmp_path, "linear", {"access_token": "secret-token"})
    raw = path.read_bytes()
    assert not raw.startswith(b"{")
    assert b"secret-token" not in raw
    assert mcp_oauth.load_token(tmp_path, "linear")["access_token"] == "secret-token"


def test_a_stored_token_is_reused_without_the_browser(tmp_path, monkeypatch):
    monkeypatch.setattr(mcp_oauth, "load_token",
                        lambda *a, **k: {"access_token": "kept", "_saved_at": int(time.time()), "expires_in": 3600})
    called = []
    monkeypatch.setattr(mcp_oauth, "interactive_sign_in", lambda *a, **k: called.append(1) or {})
    assert mcp_oauth.access_token(tmp_path, "srv", interactive=True, server_url="http://x/mcp") == "kept"
    assert called == []


def test_an_expired_token_is_refreshed_instead_of_prompting(tmp_path, monkeypatch):
    monkeypatch.setattr(mcp_oauth, "load_token", lambda *a, **k: {
        "access_token": "old", "refresh_token": "r", "_saved_at": int(time.time()) - 7200,
        "expires_in": 3600, "_meta": {"token_endpoint": "http://127.0.0.1:9/token", "client_id": "c"}})
    called = []
    monkeypatch.setattr(mcp_oauth, "refresh_token", lambda *a, **k: called.append(1) or {"access_token": "new"})
    assert mcp_oauth.access_token(tmp_path, "srv", interactive=False) == "new"
    assert called == [1]


def test_the_background_never_opens_a_browser(tmp_path, monkeypatch):
    monkeypatch.setattr(mcp_oauth, "load_token", lambda *a, **k: None)
    called = []
    monkeypatch.setattr(mcp_oauth, "interactive_sign_in", lambda *a, **k: called.append(1) or {})
    assert mcp_oauth.access_token(tmp_path, "srv", interactive=False, server_url="http://x/mcp") is None
    assert called == []


def test_refresh_keeps_the_client_and_returns_the_new_token(auth_server, tmp_path, monkeypatch):
    monkeypatch.setattr(mcp_oauth, "save_token", lambda *a, **k: tmp_path / "x.json")
    token = {"refresh_token": "refresh-token", "_meta": {"token_endpoint": f"{auth_server.base}/token",
                                                         "client_id": "client-abc"}}
    renewed = mcp_oauth.refresh_token(tmp_path, "srv", token)
    assert renewed["access_token"] == "refreshed-token"
    assert auth_server.refreshed[0]["client_id"] == ["client-abc"]


# ---------------- the connector side ----------------

def test_a_hosted_preset_now_signs_in_without_node(tmp_path):
    from arena import connectors

    manager = connectors.ConnectorManager(lambda: tmp_path, tmp_path / "mcp.json")
    presets = {p["id"]: p for p in manager.list()["presets"]}
    assert presets["linear"]["needs"] == []
    _, entry = connectors.build_preset_entry("linear", tmp_path, {})
    assert entry["url"] and entry.get("auth") == "oauth"
    assert "command" not in entry


def test_a_server_that_wants_its_own_app_still_uses_mcp_remote(tmp_path):
    from arena import connectors

    _, entry = connectors.build_preset_entry("salesforce", tmp_path, {"client_id": "abc12345"})
    assert entry["command"] == "npx"
    assert "mcp-remote" in entry["args"]


def test_connect_without_a_token_reports_a_sign_in_instead_of_failing_silently(tmp_path, monkeypatch):
    from arena import connectors

    (tmp_path / "mcp.json").write_text(json.dumps({"mcpServers": {"linear": {
        "url": "http://127.0.0.1:9/mcp", "auth": "oauth"}}}), encoding="utf-8")
    manager = connectors.ConnectorManager(lambda: tmp_path, tmp_path / "mcp.json")
    monkeypatch.setattr(mcp_oauth, "access_token", lambda *a, **k: None)
    summary = manager.connect("linear", timeout=3)
    assert summary["status"] == "error"
    assert "Sign-in needed" in (summary["error"] or "")


def test_connect_uses_the_token_it_was_given(tmp_path, monkeypatch):
    from arena import connectors
    from arena.tools import mcp as mcp_tools

    (tmp_path / "mcp.json").write_text(json.dumps({"mcpServers": {"linear": {
        "url": "http://127.0.0.1:9/mcp", "auth": "oauth"}}}), encoding="utf-8")
    manager = connectors.ConnectorManager(lambda: tmp_path, tmp_path / "mcp.json")
    monkeypatch.setattr(mcp_oauth, "access_token", lambda *a, **k: "tok-123")
    seen = {}

    class FakeClient:
        def __init__(self, url, headers=None, *a, **k):
            seen["url"] = url
            seen["headers"] = headers or {}
            self.process = None
            self.tools = []
            self.last_error = ""
            self.server_info = {}

        def start(self, timeout=45):
            return False

    monkeypatch.setattr(mcp_tools, "McpHttpClient", FakeClient)
    manager.connect("linear", timeout=3)
    assert seen["headers"]["Authorization"] == "Bearer tok-123"
