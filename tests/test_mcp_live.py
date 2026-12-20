"""MCP through a real server process, not a fake client.

Everything else in the suite replaces the connector manager, so a bug in the
wire layer (framing, handshake, result shaping) could pass every test and still
fail on a user's machine. These tests start `tests/fake_mcp_server.py`, which
speaks the protocol like a server does, and check the app's client against it.

The first versions of these checks were run against the published reference
servers too (`@modelcontextprotocol/server-everything` and
`server-filesystem`, over stdio, streamable HTTP and legacy SSE); what they
caught is pinned here so it cannot come back:
  * every filesystem answer arrived twice (text + the same JSON blob);
  * an image block pasted 14 KB of base64 into the prompt;
  * a server that dies on start took the full timeout to report it.
"""
import base64
import json
import sys
import time
from pathlib import Path

import pytest

from arena.config import CONFIG_DIR
from arena.tools.mcp import McpHttpClient, McpStdioClient

SERVER = Path(__file__).resolve().parent / "fake_mcp_server.py"


def _client(mode: str = "ok") -> McpStdioClient:
    return McpStdioClient([sys.executable, str(SERVER), mode])


@pytest.fixture()
def mcp():
    client = _client()
    assert client.start(timeout=15) is True, client.last_error
    try:
        yield client
    finally:
        client.stop()


def test_handshake_lists_the_tools_the_server_advertises(mcp):
    names = [tool["name"] for tool in mcp.tools]
    assert "echo" in names and "sum" in names
    assert mcp.server_info.get("name") == "fake-mcp"
    assert mcp.protocol_version in ("2025-06-18", "2024-11-05", "2025-03-26")


def test_calling_a_tool_returns_its_text(mcp):
    assert mcp.call_tool("echo", {"message": "hello"}) == "Echo: hello"


def test_structured_content_is_not_printed_when_it_just_repeats_the_text(mcp):
    """Servers send both for old clients; printing both doubles every answer."""
    assert mcp.call_tool("dupe", {}) == "the same answer, twice-ish"


def test_structured_content_is_kept_when_it_carries_more_than_the_text(mcp):
    out = mcp.call_tool("structured-only", {})
    assert "OK" in out and '"id": 7' in out and "example.test" in out


def test_an_image_block_is_saved_as_a_file_not_pasted_as_base64(mcp):
    out = mcp.call_tool("picture", {})
    assert "base64" not in out and len(out) < 400
    assert "image/png" in out and "saved to" in out
    saved = Path(out.split("saved to ", 1)[1].rstrip("]").strip())
    assert saved.is_file() and saved.read_bytes().startswith(b"\x89PNG")
    assert CONFIG_DIR in saved.parents
    saved.unlink()


def test_a_failing_tool_is_reported_as_an_mcp_error(mcp):
    out = mcp.call_tool("boom", {})
    assert out.startswith("MCP Error:") and "always fails" in out


def test_a_server_that_dies_on_start_fails_fast_instead_of_timing_out():
    client = _client("die")
    started = time.time()
    assert client.start(timeout=20) is False
    assert time.time() - started < 3.0, "a dead server must not cost the full timeout"
    assert "exited" in (client.last_error or "")


def test_a_hung_server_still_times_out():
    client = _client("silent")
    started = time.time()
    assert client.start(timeout=2) is False
    assert 1.0 < time.time() - started < 5.0


def test_the_png_helper_matches_what_the_server_sends(tmp_path):
    """Guard the test fixture itself: a corrupt PNG would hide real failures."""
    from tests.fake_mcp_server import PNG

    blob = base64.b64decode(PNG)
    assert blob.startswith(b"\x89PNG") and blob.endswith(b"IEND\xaeB`\x82")


# --- streamable HTTP against a real socket ------------------------------------

class _HttpMcpServer:
    """Minimal streamable-HTTP MCP server that requires one bearer token."""

    def __init__(self):
        import http.server
        import threading

        outer = self
        self.token = "token-1"
        self.tokens_seen: list = []

        class Handler(http.server.BaseHTTPRequestHandler):
            def log_message(self, *_a):
                pass

            def do_POST(self):  # noqa: N802 - BaseHTTPRequestHandler API
                outer.tokens_seen.append(self.headers.get("Authorization"))
                if self.headers.get("Authorization") != f"Bearer {outer.token}":
                    self.send_response(401)
                    self.send_header("Content-Type", "application/json")
                    self.end_headers()
                    self.wfile.write(b'{"error": "invalid_token"}')
                    return
                body = json.loads(self.rfile.read(int(self.headers.get("Content-Length") or 0)) or b"{}")
                method = body.get("method")
                if method == "initialize":
                    result = {"protocolVersion": "2025-06-18", "capabilities": {},
                              "serverInfo": {"name": "http-fake", "version": "1"}}
                elif method == "tools/list":
                    result = {"tools": [{"name": "echo", "description": "Echo",
                                         "inputSchema": {"type": "object", "properties": {}}}]}
                elif method == "tools/call":
                    text = (body.get("params") or {}).get("arguments", {}).get("message", "")
                    result = {"content": [{"type": "text", "text": f"Echo: {text}"}]}
                else:
                    result = {}
                payload = {"jsonrpc": "2.0", "id": body.get("id"), "result": result}
                blob = json.dumps(payload).encode()
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(blob)))
                self.end_headers()
                self.wfile.write(blob)

        self.httpd = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        self.url = f"http://127.0.0.1:{self.httpd.server_address[1]}/mcp"
        self.thread = threading.Thread(target=self.httpd.serve_forever, daemon=True)
        self.thread.start()

    def close(self):
        self.httpd.shutdown()
        self.httpd.server_close()


def test_http_transport_connects_and_calls_over_a_socket():
    server = _HttpMcpServer()
    client = McpHttpClient(server.url, {"Authorization": "Bearer token-1"})
    try:
        assert client.start(timeout=10) is True, client.last_error
        assert [t["name"] for t in client.tools] == ["echo"]
        assert client.call_tool("echo", {"message": "socket"}) == "Echo: socket"
    finally:
        client.stop()
        server.close()


def test_an_expired_http_token_is_refreshed_once_instead_of_failing():
    server = _HttpMcpServer()
    client = McpHttpClient(server.url, {"Authorization": "Bearer token-1"})
    calls = []

    def refresh():
        calls.append(1)
        client.headers["Authorization"] = "Bearer token-2"
        return True

    client.on_token_expired = refresh
    try:
        assert client.start(timeout=10) is True, client.last_error
        server.token = "token-2"  # the old token is now rejected
        assert client.call_tool("echo", {"message": "after"}) == "Echo: after"
        assert len(calls) == 1
    finally:
        client.stop()
        server.close()


def test_a_401_without_a_way_to_refresh_says_to_sign_in_again():
    server = _HttpMcpServer()
    client = McpHttpClient(server.url, {"Authorization": "Bearer token-1"})
    try:
        assert client.start(timeout=10) is True, client.last_error
        server.token = "token-2"
        client.on_token_expired = lambda: False
        out = client.call_tool("echo", {"message": "x"})
        assert "401" in out and "sign-in" in out
    finally:
        client.stop()
        server.close()
