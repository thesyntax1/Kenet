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


_RUNNERS = {"npx", "uvx", "bunx", "pnpm", "docker", "dnx"}


def _inputs(items) -> List[Dict[str, Any]]:
    """environmentVariables / headers are the same KeyValueInput shape."""
    out = []
    for item in items or []:
        if not isinstance(item, dict) or not item.get("name"):
            continue
        out.append({
            "name": str(item["name"]),
            "description": str(item.get("description") or ""),
            "required": bool(item.get("isRequired")),
            "secret": bool(item.get("isSecret")),
            "default": "" if item.get("default") is None else str(item.get("default")),
            "choices": [str(c) for c in (item.get("choices") or [])],
        })
    return out


def _arguments(items) -> List[Dict[str, Any]]:
    """packageArguments / runtimeArguments: positional or named, fixed or asked."""
    out = []
    for item in items or []:
        if not isinstance(item, dict):
            continue
        kind = str(item.get("type") or "positional")
        name = str(item.get("name") or "")
        value = item.get("value")
        out.append({
            "kind": kind,
            "name": name,
            "value": "" if value is None else str(value),
            "hint": str(item.get("value_hint") or item.get("valueHint") or ""),
            "description": str(item.get("description") or ""),
            "required": bool(item.get("isRequired")) and value is None,
            "default": "" if item.get("default") is None else str(item.get("default")),
            "choices": [str(c) for c in (item.get("choices") or [])],
            "secret": bool(item.get("isSecret")),
        })
    return out


def _server_title(record: Dict[str, Any]) -> str:
    raw = record.get("title") or record.get("name") or ""
    name = str(raw)
    if "/" in name:  # io.github.owner/server-name -> server-name
        name = name.split("/", 1)[1]
    return name.replace("-", " ").replace("_", " ").strip().title() or "MCP server"


def normalize(item: Dict[str, Any]) -> Dict[str, Any]:
    """One registry record -> the small shape the UI and the add route use."""
    record = item.get("server") if isinstance(item.get("server"), dict) else item
    meta = (item.get("_meta") or {}).get("io.modelcontextprotocol.registry/official") or {}
    repository = record.get("repository") or {}

    remotes = []
    for remote in record.get("remotes") or []:
        if not isinstance(remote, dict) or not remote.get("url"):
            continue
        remotes.append({
            "type": str(remote.get("type") or "streamable-http"),
            "url": str(remote["url"]),
            "headers": _inputs(remote.get("headers")),
            "variables": [
                {"name": str(name), "description": str((spec or {}).get("description") or ""),
                 "required": bool((spec or {}).get("isRequired", True)),
                 "default": "" if (spec or {}).get("default") is None else str((spec or {}).get("default"))}
                for name, spec in (remote.get("variables") or {}).items()
            ],
        })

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
        hint = str(package.get("runtimeHint") or "")
        packages.append({
            "registry": kind,
            "identifier": identifier,
            "version": str(package.get("version") or ""),
            "runtime": hint if hint in _RUNNERS else _PACKAGE_RUNNERS[kind][0],
            "runtime_hint": hint,
            "transport": str(transport.get("type") or "stdio") if isinstance(transport, dict) else "stdio",
            "env": _inputs(package.get("environmentVariables")),
            "arguments": _arguments(package.get("packageArguments")),
            "runtime_arguments": _arguments(package.get("runtimeArguments")),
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


def _value(values: Dict[str, str], key: str, default: str = "") -> str:
    got = values.get(key)
    return str(got).strip() if got is not None and str(got).strip() else default


def requirements(server: Dict[str, Any], *, mode: str = "proxy",
                 package_index: int = 0, remote_index: int = 0) -> List[Dict[str, Any]]:
    """What the user has to type before this entry can be written.

    Keys are namespaced (`env:NAME`, `arg:--host`, `header:X-API-Key`,
    `var:tenant_id`) so one flat form can fill all four kinds.
    """
    out: List[Dict[str, Any]] = []
    remotes = server.get("remotes") or []
    if remotes and mode in ("proxy", "direct") and remote_index < len(remotes):
        remote = remotes[remote_index]
        for item in remote.get("headers") or []:
            if item["required"] and not item["default"]:
                out.append({"key": f"header:{item['name']}", "label": item["name"],
                            "kind": "header", "secret": item["secret"],
                            "default": "", "help": item["description"], "choices": item["choices"]})
        for item in remote.get("variables") or []:
            if item["required"] and not item["default"]:
                out.append({"key": f"var:{item['name']}", "label": item["name"],
                            "kind": "variable", "secret": False, "default": "",
                            "help": item["description"] or "Value used in the server URL", "choices": []})
        return out
    packages = server.get("packages") or []
    if not packages:
        return out
    package = packages[min(package_index, len(packages) - 1)]
    for item in package.get("env") or []:
        if item["required"] and not item["default"]:
            out.append({"key": f"env:{item['name']}", "label": item["name"], "kind": "env",
                        "secret": item["secret"], "default": "", "help": item["description"],
                        "choices": item["choices"]})
    for arg in package.get("arguments") or []:
        if arg["value"]:
            continue
        if arg["required"]:
            label = arg["name"] or arg["hint"] or arg["description"] or "argument"
            out.append({"key": f"arg:{label}", "label": label, "kind": "argument",
                        "secret": arg["secret"], "default": arg["default"],
                        "help": arg["description"], "choices": arg["choices"]})
    return out


def _resolve_arguments(items, values: Dict[str, str]) -> List[str]:
    """Turn registry arguments into a real argv list.

    A fixed argument is copied as-is ("mcp", "start"); a named one puts its name
    before the value (`--network host`); an argument with no value is filled from
    the form, its default, or dropped when it is optional.
    """
    out: List[str] = []
    for arg in items or []:
        if arg["value"]:
            if arg["kind"] == "named" and arg["name"]:
                out += [arg["name"], arg["value"]]
            else:
                out.append(arg["value"])
            continue
        label = arg["name"] or arg["hint"] or arg["description"] or "argument"
        value = _value(values, f"arg:{label}", arg["default"])
        if not value:
            continue
        if arg["kind"] == "named" and arg["name"]:
            out += [arg["name"], value]
        else:
            out.append(value)
    return out


def _pinned(registry: str, identifier: str, version: str) -> str:
    """Pin what a package host can pin: a moving tag is a supply-chain hole."""
    if not version:
        return identifier
    if registry == "npm":
        return f"{identifier}@{version}"
    if registry == "pypi":
        return f"{identifier}=={version}"
    if registry == "oci":
        return f"{identifier}:{version}"
    return identifier


def to_entry(server: Dict[str, Any], *, mode: str = "proxy",
             values: Optional[Dict[str, str]] = None,
             package_index: int = 0, remote_index: int = 0) -> Tuple[str, Dict[str, Any]]:
    """Build the mcp.json entry for one normalized registry row.

    `values` fills the four kinds of input the registry can ask for: environment
    variables, package arguments, remote headers and remote URL variables. Anything
    still required after that raises RegistryError naming exactly what is missing.
    """
    values = {str(k): str(v) for k, v in (values or {}).items()}
    name = _safe_name(server.get("name") or server.get("title") or "mcp-server")
    missing = [item["label"] for item in requirements(
        server, mode=mode, package_index=package_index, remote_index=remote_index)
        if not _value(values, item["key"], item["default"])]
    if missing:
        raise RegistryError("This server needs: " + ", ".join(missing))

    remotes = server.get("remotes") or []
    if remotes and mode in ("proxy", "direct"):
        remote = remotes[min(remote_index, len(remotes) - 1)]
        url = remote["url"]
        for variable in remote.get("variables") or []:
            got = _value(values, f"var:{variable['name']}", variable["default"])
            if got:
                url = url.replace("{" + variable["name"] + "}", got)
        entry: Dict[str, Any] = {"description": server.get("description", "")}
        headers = {}
        for header in remote.get("headers") or []:
            got = _value(values, f"header:{header['name']}", header["default"])
            if got:
                headers[header["name"]] = got
        if mode == "proxy":
            entry.update({"command": "npx", "args": ["-y", "mcp-remote", url]})
            if headers:
                # mcp-remote takes extra headers as --header "Name: value"
                for key, value in headers.items():
                    entry["args"] += ["--header", f"{key}: {value}"]
        else:
            entry["url"] = url
            if str(remote.get("type")) == "sse":
                entry["transport"] = "sse"
            if headers:
                entry["headers"] = headers
        return name, entry

    packages = server.get("packages") or []
    if not packages:
        if server.get("unsupported"):
            raise RegistryError(_MCPB_NOTE)
        raise RegistryError("This server has no way to run it on a computer: neither a "
                            "remote URL nor an npm, PyPI or Docker package.")
    package = packages[min(package_index, len(packages) - 1)]
    runner = package["runtime"] or _PACKAGE_RUNNERS[package["registry"]][0]
    identifier = _pinned(package["registry"], package["identifier"], package.get("version", ""))
    runtime_args = _resolve_arguments(package.get("runtime_arguments"), values)
    if package["registry"] == "oci":
        args = ["run", "-i", "--rm", *runtime_args, identifier]
    elif package["registry"] == "npm" and runner == "npx":
        args = ["-y", *runtime_args, identifier]
    else:
        args = [*runtime_args, identifier]
    args += _resolve_arguments(package.get("arguments"), values)
    entry = {"command": runner, "args": args, "description": server.get("description", "")}
    env = {}
    for item in package.get("env") or []:
        got = _value(values, f"env:{item['name']}", item["default"])
        if got:
            env[item["name"]] = got
    if env:
        entry["env"] = env
    return name, entry


def options(server: Dict[str, Any]) -> Dict[str, Any]:
    """The ways this server can be added, for a choice in the dialog."""
    return {
        "packages": [
            {"index": i, "registry": pkg["registry"], "identifier": pkg["identifier"],
             "runtime": pkg["runtime"], "version": pkg["version"]}
            for i, pkg in enumerate(server.get("packages") or [])
        ],
        "remotes": [
            {"index": i, "type": remote["type"], "url": remote["url"]}
            for i, remote in enumerate(server.get("remotes") or [])
        ],
    }


def plan(server: Dict[str, Any], *, mode: str = "proxy", package_index: int = 0,
         remote_index: int = 0, values: Optional[Dict[str, str]] = None) -> Dict[str, Any]:
    """What the add dialog needs: the inputs, and the exact command it would run.

    Required inputs are filled with `<label>` placeholders for the preview only —
    nothing is written here, and the real add still refuses a missing value.
    """
    needs = requirements(server, mode=mode, package_index=package_index, remote_index=remote_index)
    filled = {str(k): str(v) for k, v in (values or {}).items()}
    for item in needs:
        filled.setdefault(item["key"], item["default"] or f"<{item['label']}>")
    payload: Dict[str, Any] = {"requirements": needs, "options": options(server)}
    try:
        name, entry = to_entry(server, mode=mode, values=filled,
                               package_index=package_index, remote_index=remote_index)
    except RegistryError as exc:
        return dict(payload, ok=False, error=str(exc))
    if entry.get("command"):
        preview = " ".join([entry["command"], *[str(a) for a in entry.get("args") or []]])
    else:
        preview = str(entry.get("url") or "")
    return dict(payload, ok=True, name=name, entry=entry, preview=preview)
