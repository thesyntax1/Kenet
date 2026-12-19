"""Browser sign-in for a hosted MCP server, without installing anything.

Until now every hosted server with a login went through `npx mcp-remote`, which
means Node.js on the machine. This module does the same job in Python, so a
hosted server that supports the MCP authorization spec can be signed into on a
bare Windows install:

  1. ask the server which authorization server it trusts
     (RFC 9728 protected-resource metadata, or the 401's WWW-Authenticate hint);
  2. read that authorization server's metadata (RFC 8414);
  3. register this app as a public client (RFC 7591 dynamic registration) with
     PKCE (RFC 7636) and the loopback redirect the spec asks for;
  4. open the browser, catch the code on 127.0.0.1, exchange it for a token;
  5. keep the token encrypted on disk and refresh it when it expires.

Tokens are written with `write_private` + `crypto.encrypt`, like cookies: on
Windows that is DPAPI, so another user account cannot read them.
"""
from __future__ import annotations

import base64
import hashlib
import json
import os
import re
import secrets
import threading
import time
import urllib.parse
import webbrowser
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from typing import Any, Dict, Optional, Tuple

REDIRECT_HOST = "127.0.0.1"
REDIRECT_PATH = "/oauth/callback"
DEFAULT_PORT = 3334
CLIENT_NAME = "Arena Desktop"
TIMEOUT = 20.0
TOKEN_LEEWAY = 60  # refresh a minute early


class OAuthError(Exception):
    """User-facing: something about the sign-in went wrong."""


class OAuthUnavailable(OAuthError):
    """The server does not publish OAuth metadata this app can follow."""


def wants_sign_in(raw: Dict[str, Any]) -> bool:
    """Does this mcp.json entry sign in with its own OAuth metadata?"""
    return str((raw or {}).get("auth") or "").lower() == "oauth"


# --------------------------------------------------------------------------- #
# storage                                                                      #
# --------------------------------------------------------------------------- #

def _store_dir(config_dir: Path) -> Path:
    folder = config_dir / "mcp-oauth"
    folder.mkdir(parents=True, exist_ok=True)
    return folder


def _token_path(config_dir: Path, server_name: str) -> Path:
    safe = re.sub(r"[^A-Za-z0-9._-]+", "-", server_name).strip("-.") or "server"
    return _store_dir(config_dir) / f"{safe}.token.json"


def load_token(config_dir: Path, server_name: str) -> Optional[Dict[str, Any]]:
    from arena import crypto

    path = _token_path(config_dir, server_name)
    if not path.is_file():
        return None
    try:
        raw = crypto.decrypt(path.read_bytes())
        data = json.loads(raw.decode("utf-8"))
    except Exception:
        return None
    return data if isinstance(data, dict) else None


def save_token(config_dir: Path, server_name: str, data: Dict[str, Any]) -> Path:
    from arena import crypto
    from arena.paths import write_private

    payload = json.dumps(data, ensure_ascii=False).encode("utf-8")
    path = _token_path(config_dir, server_name)
    write_private(path, crypto.encrypt(payload))
    return path


def forget_token(config_dir: Path, server_name: str) -> None:
    try:
        _token_path(config_dir, server_name).unlink()
    except OSError:
        pass


# --------------------------------------------------------------------------- #
# metadata                                                                     #
# --------------------------------------------------------------------------- #

def _get_json(url: str, timeout: float = TIMEOUT) -> Optional[Dict[str, Any]]:
    import requests

    try:
        response = requests.get(url, timeout=timeout,
                                headers={"Accept": "application/json"})
    except requests.RequestException:
        return None
    if response.status_code != 200:
        return None
    try:
        data = response.json()
    except ValueError:
        return None
    return data if isinstance(data, dict) else None


def _origin(url: str) -> str:
    parts = urllib.parse.urlsplit(url)
    return f"{parts.scheme}://{parts.netloc}"


def discover_resource(server_url: str) -> Tuple[str, Optional[str]]:
    """Which authorization server this MCP endpoint trusts.

    Tries the well-known document first (the spec's preferred route), then the
    endpoint itself: a 401 there names the metadata URL in WWW-Authenticate.
    """
    origin = _origin(server_url)
    bare = server_url.split("?")[0].rstrip("/")
    for candidate in (f"{origin}/.well-known/oauth-protected-resource",
                      f"{bare}/.well-known/oauth-protected-resource",
                      f"{origin}/.well-known/oauth-protected-resource{urllib.parse.urlsplit(server_url).path}"):
        data = _get_json(candidate)
        if data and data.get("authorization_servers"):
            servers = data["authorization_servers"]
            if isinstance(servers, list) and servers:
                return str(servers[0]), data.get("resource")
    # Fall back to the 401 hint.
    import requests

    try:
        response = requests.post(server_url, timeout=TIMEOUT, json={},
                                 headers={"Accept": "application/json",
                                          "Content-Type": "application/json"})
    except requests.RequestException:
        pass
    else:
        if response.status_code in (401, 403):
            header = response.headers.get("WWW-Authenticate", "")
            match = re.search(r'resource_metadata="([^"]+)"', header)
            if match:
                data = _get_json(match.group(1))
                if data and data.get("authorization_servers"):
                    servers = data["authorization_servers"]
                    if isinstance(servers, list) and servers:
                        return str(servers[0]), data.get("resource")
        if response.status_code == 200:
            raise OAuthUnavailable("This server answered without asking for a sign-in.")
    raise OAuthUnavailable("This server does not publish OAuth metadata this app can follow.")


def discover_auth_server(issuer: str) -> Dict[str, Any]:
    issuer = issuer.rstrip("/")
    for candidate in (f"{issuer}/.well-known/oauth-authorization-server",
                      f"{issuer}/.well-known/openid-configuration"):
        data = _get_json(candidate)
        if not data:
            continue
        if not data.get("authorization_endpoint") or not data.get("token_endpoint"):
            continue
        data.setdefault("issuer", issuer)
        return data
    raise OAuthUnavailable("The authorization server did not describe itself.")


def register_client(metadata: Dict[str, Any], redirect_uri: str,
                    timeout: float = TIMEOUT) -> Dict[str, Any]:
    """Dynamic client registration; the spec forbids asking for a client secret
    on a public client, so PKCE is what protects the code."""
    import requests

    endpoint = metadata.get("registration_endpoint")
    if not endpoint:
        raise OAuthUnavailable("This server requires a pre-registered app; use the "
                               "OAuth client fields instead of a browser sign-in.")
    body = {
        "client_name": CLIENT_NAME,
        "redirect_uris": [redirect_uri],
        "grant_types": ["authorization_code", "refresh_token"],
        "response_types": ["code"],
        "token_endpoint_auth_method": "none",
    }
    try:
        response = requests.post(endpoint, json=body, timeout=timeout,
                                 headers={"Content-Type": "application/json",
                                          "Accept": "application/json"})
    except requests.RequestException as exc:
        raise OAuthError(f"Could not register with the authorization server: {type(exc).__name__}")
    if response.status_code not in (200, 201):
        raise OAuthError(f"The authorization server refused the app registration (HTTP {response.status_code}).")
    try:
        data = response.json()
    except ValueError:
        raise OAuthError("The authorization server sent something that is not JSON.")
    if not data.get("client_id"):
        raise OAuthError("The authorization server did not return a client id.")
    return data


# --------------------------------------------------------------------------- #
# PKCE + the loopback callback                                                 #
# --------------------------------------------------------------------------- #

def pkce_pair() -> Tuple[str, str]:
    verifier = base64.urlsafe_b64encode(secrets.token_bytes(48)).decode().rstrip("=")
    digest = hashlib.sha256(verifier.encode("ascii")).digest()
    challenge = base64.urlsafe_b64encode(digest).decode().rstrip("=")
    return verifier, challenge


class _CallbackHandler(BaseHTTPRequestHandler):
    code: Optional[str] = None
    state: Optional[str] = None
    error: Optional[str] = None

    def log_message(self, *args):  # keep the console quiet
        pass

    def do_GET(self):  # noqa: N802 - BaseHTTPRequestHandler naming
        parts = urllib.parse.urlsplit(self.path)
        query = urllib.parse.parse_qs(parts.query)
        type(self).code = (query.get("code") or [None])[0]
        type(self).state = (query.get("state") or [None])[0]
        type(self).error = (query.get("error_description") or query.get("error") or [None])[0]
        body = ("<meta charset='utf-8'><body style='font-family:system-ui;padding:32px;"
                "background:#14161a;color:#e8e8ea'><h2>"
                + ("Sign-in complete." if type(self).code else "Sign-in failed.")
                + "</h2><p>You can close this tab and return to Arena Desktop.</p>")
        data = body.encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)


def _listen(port: int) -> Tuple[HTTPServer, threading.Thread]:
    last: Optional[Exception] = None
    for candidate in range(port, port + 12):
        try:
            server = HTTPServer((REDIRECT_HOST, candidate), _CallbackHandler)
            break
        except OSError as exc:  # port taken: try the next one
            last = exc
    else:  # pragma: no cover - only when a dozen ports are busy
        raise OAuthError(f"No free local port for the sign-in callback: {last}")
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    return server, thread


def _exchange(metadata: Dict[str, Any], client: Dict[str, Any], code: str,
              verifier: str, redirect_uri: str, resource: Optional[str]) -> Dict[str, Any]:
    import requests

    body = {
        "grant_type": "authorization_code",
        "code": code,
        "redirect_uri": redirect_uri,
        "client_id": client["client_id"],
        "code_verifier": verifier,
    }
    if client.get("client_secret"):
        body["client_secret"] = client["client_secret"]
    if resource:
        body["resource"] = resource
    try:
        response = requests.post(metadata["token_endpoint"], data=body, timeout=TIMEOUT,
                                 headers={"Accept": "application/json"})
    except requests.RequestException as exc:
        raise OAuthError(f"Could not reach the token endpoint: {type(exc).__name__}")
    if response.status_code != 200:
        raise OAuthError(f"The token endpoint refused the code (HTTP {response.status_code}).")
    try:
        data = response.json()
    except ValueError:
        raise OAuthError("The token endpoint sent something that is not JSON.")
    if not data.get("access_token"):
        raise OAuthError("The token endpoint returned no access token.")
    return data


def interactive_sign_in(server_url: str, *, port: int = DEFAULT_PORT,
                        opener=webbrowser.open) -> Dict[str, Any]:
    """Run the whole flow. Blocks until the browser comes back or it is cancelled."""
    issuer, resource = discover_resource(server_url)
    metadata = discover_auth_server(issuer)
    server, thread = _listen(port)
    try:
        redirect_uri = f"http://{REDIRECT_HOST}:{server.server_port}{REDIRECT_PATH}"
        client = register_client(metadata, redirect_uri)
        verifier, challenge = pkce_pair()
        state = secrets.token_urlsafe(24)
        query = {
            "response_type": "code",
            "client_id": client["client_id"],
            "redirect_uri": redirect_uri,
            "code_challenge": challenge,
            "code_challenge_method": "S256",
            "state": state,
        }
        if resource:
            query["resource"] = resource
        scopes = metadata.get("scopes_supported")
        if isinstance(scopes, list) and scopes:
            query["scope"] = " ".join(str(scope) for scope in scopes)
        url = metadata["authorization_endpoint"] + "?" + urllib.parse.urlencode(query)
        _CallbackHandler.code = _CallbackHandler.error = _CallbackHandler.state = None
        if not opener(url):
            raise OAuthError("Could not open a browser for the sign-in.")
        deadline = time.time() + 300
        while time.time() < deadline:
            if _CallbackHandler.error:
                raise OAuthError(f"The sign-in was refused: {_CallbackHandler.error}")
            if _CallbackHandler.code:
                break
            time.sleep(0.2)
        else:
            raise OAuthError("The sign-in timed out. Press Connect to try again.")
        if _CallbackHandler.state != state:
            raise OAuthError("The sign-in came back with the wrong state; nothing was accepted.")
        token = _exchange(metadata, client, _CallbackHandler.code, verifier, redirect_uri, resource)
    finally:
        thread.join(timeout=0.5)
        server.shutdown()
        server.server_close()
    token["_meta"] = {"issuer": issuer, "client_id": client["client_id"],
                      "client_secret": client.get("client_secret") or "",
                      "token_endpoint": metadata["token_endpoint"],
                      "resource": resource or ""}
    token["_saved_at"] = int(time.time())
    return token


def refresh_token(config_dir: Path, server_name: str, token: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    """Renew without the browser when the server gave us a refresh token."""
    import requests

    refresh = token.get("refresh_token")
    meta = token.get("_meta") or {}
    if not refresh or not meta.get("token_endpoint"):
        return None
    body = {"grant_type": "refresh_token", "refresh_token": refresh,
            "client_id": meta.get("client_id", "")}
    if meta.get("client_secret"):
        body["client_secret"] = meta["client_secret"]
    try:
        response = requests.post(meta["token_endpoint"], data=body, timeout=TIMEOUT,
                                 headers={"Accept": "application/json"})
    except requests.RequestException:
        return None
    if response.status_code != 200:
        return None
    try:
        data = response.json()
    except ValueError:
        return None
    if not data.get("access_token"):
        return None
    data.setdefault("refresh_token", refresh)
    data["_meta"] = meta
    data["_saved_at"] = int(time.time())
    save_token(config_dir, server_name, data)
    return data


def access_token(config_dir: Path, server_name: str, *, interactive: bool = False,
                 server_url: str = "") -> Optional[str]:
    """A usable token, signing in only when the user asked for it."""
    token = load_token(config_dir, server_name)
    if token:
        saved = int(token.get("_saved_at") or 0)
        expires = token.get("expires_in")
        stale = bool(saved and expires and time.time() > saved + int(expires) - TOKEN_LEEWAY)
        if not stale:
            return str(token.get("access_token") or "") or None
        renewed = refresh_token(config_dir, server_name, token)
        if renewed:
            return str(renewed.get("access_token") or "")
        if not interactive:
            return None
    if not interactive:
        return None
    if not server_url:
        raise OAuthError("The server URL is missing, so there is nothing to sign in to.")
    token = interactive_sign_in(server_url)
    save_token(config_dir, server_name, token)
    return str(token.get("access_token") or "")
