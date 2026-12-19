"""Search the official MCP Registry and turn a result into an mcp.json entry.

The registry at registry.modelcontextprotocol.io is a public, read-only metadata
catalogue: one record per server version, saying where the server lives (an npm,
PyPI or Docker package, or a remote URL) and what it needs. This module hides the
wire format behind two functions, so the web layer never parses registry JSON.

Endpoints used, both documented by the registry:
    GET /v0.1/servers?search=…&version=latest&limit=…&cursor=…
    -> {"servers": [{"server": {...}, "_meta": {...}}],
        "metadata": {"count": n, "nextCursor": "…"}}

Rules the registry imposes, which this module respects rather than fights:
  * `search` is a substring match on the server NAME only, and must be at least
    three characters after trimming (422 otherwise).
  * without `version=latest` every version of a server comes back separately,
    and version strings sort as text (1.10.0 before 1.2.0).
  * responses can take 20 seconds or more; callers get a generous timeout and a
    cached copy instead of hammering it.
"""
from __future__ import annotations

import re
import time
import urllib.parse
from typing import Any, Dict, List, Optional, Tuple

REGISTRY_BASE = "https://registry.modelcontextprotocol.io"
SERVERS_PATH = "/v0.1/servers"
MIN_QUERY = 3
CACHE_TTL = 600.0

# registryType -> (how to run it, whether it needs a runtime on this machine)
_PACKAGE_RUNNERS = {
    "npm": ("npx", "-y"),
    "pypi": ("uvx", None),
    "oci": ("docker", None),
}
_MCPB_NOTE = ("This server ships as an MCP bundle (.mcpb), which this app cannot run yet. "
              "Look for an npm, PyPI or Docker build of the same server.")

_cache: Dict[Tuple[str, str, str], Tuple[float, Dict[str, Any]]] = {}


class RegistryError(Exception):
    """Anything the person reading the screen can act on."""


def _http_json(url: str, timeout: float) -> Dict[str, Any]:
    import requests  # local import: the CLI does not need it

    try:
        response = requests.get(url, timeout=timeout,
                                headers={"Accept": "application/json",
                                         "User-Agent": "Arena-Desktop/registry-search"})
    except requests.Timeout:
        raise RegistryError("The registry did not answer in time. It is slow on a first "
                            "search; try again with a narrower word.")
    except requests.RequestException as exc:
        raise RegistryError(f"Could not reach the MCP registry: {type(exc).__name__}")
    if response.status_code == 422:
        raise RegistryError("Search needs at least three characters.")
    if response.status_code != 200:
        raise RegistryError(f"The registry answered HTTP {response.status_code}.")
    try:
        return response.json()
    except ValueError:
        raise RegistryError("The registry sent something that is not JSON.")


def _server_title(record: Dict[str, Any]) -> str:
    raw = record.get("title") or record.get("name") or ""
    name = str(raw)
    if "/" in name:  # io.github.owner/server-name -> server-name
        name = name.split("/", 1)[1]
    return name.replace("-", " ").replace("_", " ").strip().title() or "MCP server"


def _env_list(package: Dict[str, Any]) -> List[Dict[str, Any]]:
    out = []
    for item in package.get("environmentVariables") or []:
        if not isinstance(item, dict) or not item.get("name"):
            continue
        out.append({
            "name": str(item["name"]),
            "description": str(item.get("description") or ""),
            "required": bool(item.get("isRequired")),
            "secret": bool(item.get("isSecret")),
        })
    return out


def normalize(item: Dict[str, Any]) -> Dict[str, Any]:
    """One registry record -> the small shape the UI and the add route use."""
    record = item.get("server") if isinstance(item.get("server"), dict) else item
    meta = (item.get("_meta") or {}).get("io.modelcontextprotocol.registry/official") or {}
    repository = record.get("repository") or {}

    remotes = []
    for remote in record.get("remotes") or []:
        if isinstance(remote, dict) and remote.get("url"):
            remotes.append({"type": str(remote.get("type") or "streamable-http"),
                            "url": str(remote["url"])})

    packages, unsupported = [], []
    for package in record.get("packages") or []:
        if not isinstance(package, dict):
            continue
        kind = str(package.get("registryType") or "").lower()
        identifier = str(package.get("identifier") or "")
        if not identifier:
            continue
        if kind not in _PACKAGE_RUNNERS:
            unsupported.append(kind or "unknown")
            continue
        transport = package.get("transport") or {}
        packages.append({
            "registry": kind,
            "identifier": identifier,
            "runtime": _PACKAGE_RUNNERS[kind][0],
            "transport": str(transport.get("type") or "stdio") if isinstance(transport, dict) else "stdio",
            "env": _env_list(package),
        })

    return {
        "name": str(record.get("name") or ""),
        "title": _server_title(record),
        "description": " ".join(str(record.get("description") or "").split()),
        "version": str(record.get("version") or ""),
        "status": str(meta.get("status") or "active"),
        "repository": str(repository.get("url") or ""),
        "homepage": str(record.get("websiteUrl") or record.get("homepage") or ""),
        "remotes": remotes,
        "packages": packages,
        "unsupported": sorted(set(unsupported)),
        "addable": bool(remotes or packages),
    }


def search(query: str, limit: int = 20, cursor: Optional[str] = None,
           timeout: float = 30.0) -> Dict[str, Any]:
    """Ask the registry. `query` may be empty to browse the newest entries."""
    text = " ".join((query or "").split())
    if text and len(text) < MIN_QUERY:
        raise RegistryError(f"Type at least {MIN_QUERY} characters.")
    limit = max(1, min(int(limit or 20), 100))
    key = (text.lower(), str(cursor or ""), str(limit))
    cached = _cache.get(key)
    if cached and time.time() - cached[0] < CACHE_TTL:
        return cached[1]

    params = {"version": "latest", "limit": str(limit)}
    if text:
        params["search"] = text
    if cursor:
        params["cursor"] = cursor
    payload = _http_json(f"{REGISTRY_BASE}{SERVERS_PATH}?{urllib.parse.urlencode(params)}", timeout)

    servers = []
    for item in payload.get("servers") or []:
        if not isinstance(item, dict):
            continue
        row = normalize(item)
        if row["name"]:
            servers.append(row)
    metadata = payload.get("metadata") or {}
    result = {
        "servers": servers,
        "next_cursor": metadata.get("nextCursor") or "",
        "count": metadata.get("count", len(servers)),
        "query": text,
    }
    _cache[key] = (time.time(), result)
    return result


def clear_cache() -> None:
    _cache.clear()


def _safe_name(server_name: str) -> str:
    tail = server_name.split("/")[-1] if "/" in server_name else server_name
    clean = re.sub(r"[^A-Za-z0-9._-]+", "-", tail).strip("-.")
    return (clean or "mcp-server")[:60]


def to_entry(server: Dict[str, Any], *, mode: str = "proxy",
             env: Optional[Dict[str, str]] = None) -> Tuple[str, Dict[str, Any]]:
    """Build the mcp.json entry for one normalized registry row.

    `mode` only matters when the server offers a remote URL: "proxy" starts it
    through mcp-remote (which can also do a browser sign-in), "direct" talks to
    the URL with no proxy. Without a remote, the first runnable package is used.
    """
    env = {str(k): str(v) for k, v in (env or {}).items() if str(v).strip()}
    name = _safe_name(server.get("name") or server.get("title") or "mcp-server")

    remotes = server.get("remotes") or []
    if remotes and mode in ("proxy", "direct"):
        url = remotes[0]["url"]
        entry: Dict[str, Any] = {"description": server.get("description", "")}
        if mode == "proxy":
            entry.update({"command": "npx", "args": ["-y", "mcp-remote", url]})
        else:
            entry["url"] = url
            if str(remotes[0].get("type")) == "sse":
                entry["transport"] = "sse"
        return name, entry

    packages = server.get("packages") or []
    if not packages:
        if server.get("unsupported"):
            raise RegistryError(_MCPB_NOTE)
        raise RegistryError("This server has no way to run it on a computer: neither a "
                            "remote URL nor an npm, PyPI or Docker package.")
    package = packages[0]
    runner, flag = _PACKAGE_RUNNERS[package["registry"]]
    identifier = package["identifier"]
    if package["registry"] == "npm":
        args = [flag, identifier]
    elif package["registry"] == "pypi":
        args = [identifier]
    else:  # oci
        args = ["run", "-i", "--rm", identifier]
    entry = {"command": runner, "args": args, "description": server.get("description", "")}
    wanted = {item["name"]: item for item in package.get("env") or [] if item["required"]}
    missing = sorted(k for k in wanted if k not in env)
    if missing:
        raise RegistryError("This server needs: " + ", ".join(missing))
    if env:
        entry["env"] = env
    return name, entry
