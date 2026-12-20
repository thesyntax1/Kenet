"""What the connector panel is allowed to show.

mcp.json holds commands, URLs and, often, credentials (env values, an
Authorization header, a key in the query string).  The panel lists, the export
and the registry details all go through these helpers, so a secret cannot leak
just because one screen forgot to hide it.

Split out of `arena/connectors.py` to keep the manager under the 1,500-line
rule; nothing here touches the network or the browser.
"""

import json
import os
import re
import shlex
import subprocess
from typing import Any, Dict, Iterable, Optional, Tuple

# ${VAR} / ${VAR:-default} / $VAR as written in mcp.json.
ENV_REF_RE = re.compile(r"\$\{([A-Za-z_][A-Za-z0-9_]*)(?::-([^}]*))?\}|\$([A-Za-z_][A-Za-z0-9_]*)")
_SECRET_KEY_RE = re.compile(r"(token|secret|password|passwd|api[-_]?key|auth|credential)", re.I)

# An export is meant to be pasted into a file or a chat, so by default every
# secret is replaced by this and the reply says so; the values have to be
# entered again on the other machine. `include_secrets=True` keeps them and is
# the caller's explicit choice.
REDACTED = "REDACTED"
_SECRET_HEADERS = ("authorization", "x-api-key", "api-key", "x-consumer-api-key",
                   "private-token", "x-goog-api-key")
_SECRET_QUERY = ("tavilyapikey", "apikey", "api_key", "key", "token", "access_token")


def mask_env(env: Optional[Dict[str, Any]]) -> Dict[str, str]:
    masked = {}
    for key, value in (env or {}).items():
        text = str(value)
        if _SECRET_KEY_RE.search(str(key)) or ENV_REF_RE.search(text):
            masked[str(key)] = "••••••" if text else ""
        else:
            masked[str(key)] = text
    return masked


def mask_command_display(parts: Iterable[str]) -> str:
    display = []
    previous_secret = False
    for part in parts:
        text = str(part)
        if previous_secret:
            display.append("••••••")
            previous_secret = False
            continue
        if re.search(r"(token|secret|password|api[-_]?key|auth)", text, re.I) and "=" in text:
            key, _value = text.split("=", 1)
            display.append(f"{key}=••••••")
            continue
        if re.fullmatch(r"--[A-Za-z0-9_-]*(token|secret|password|api[-_]?key|auth)[A-Za-z0-9_-]*", text, re.I):
            display.append(text)
            previous_secret = True
            continue
        display.append(text)
    try:
        return subprocess.list2cmdline(display) if os.name == "nt" else shlex.join(display)
    except Exception:
        return " ".join(display)


def redact_url(url: str) -> Tuple[str, bool]:
    """Blank the value of any credential-looking query parameter."""
    import urllib.parse

    parts = urllib.parse.urlsplit(str(url))
    if not parts.query:
        return str(url), False
    hit = False
    pairs = []
    for chunk in parts.query.split("&"):
        name, sep, value = chunk.partition("=")
        if sep and value and name.lower() in _SECRET_QUERY:
            hit = True
            chunk = f"{name}={REDACTED}"
        pairs.append(chunk)
    return urllib.parse.urlunsplit(parts._replace(query="&".join(pairs))), hit


def redact_entry(raw: Dict[str, Any]) -> Dict[str, Any]:
    """A copy of one mcp.json entry with every credential removed."""
    entry = json.loads(json.dumps(raw, default=str))
    if isinstance(entry.get("env"), dict):
        entry["env"] = {key: REDACTED for key in entry["env"]}
    headers = entry.get("headers")
    if isinstance(headers, dict):
        entry["headers"] = {
            key: (REDACTED if str(key).lower() in _SECRET_HEADERS else value)
            for key, value in headers.items()
        }
    for field in ("url", "uri"):
        if isinstance(entry.get(field), str):
            entry[field], _ = redact_url(entry[field])
    return entry
