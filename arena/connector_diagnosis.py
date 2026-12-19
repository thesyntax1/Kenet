"""The words behind "why can't the AI use my MCPs?".

Kept out of `connectors.py` (which is already long) and out of the web layer, so
the chat notice, the panel and the REST route all say exactly the same thing.
"""
from __future__ import annotations

import re
from typing import Any, Dict, Optional

# Why a connector is not serving tools. The words matter: a person reading
# "needs a sign-in or a token: HTTP 401" knows what to do next, and a model that
# receives no tools at all can at least be told the truth about why.
_AUTH_HINT = re.compile(r"auth|401|403|forbidden|unauthorized|token|sign[- ]?in|oauth|credential", re.I)
_MISSING_CMD = re.compile(r"ENOENT|not found|no such file|is not recognized|command not found|"
                          r"cannot find|not installed", re.I)


def explain_status(status: str, error: Optional[str], tools_count: int, enabled: bool) -> str:
    """One short sentence: this server's tools, or the reason there are none."""
    if not enabled:
        return "turned off"
    if status == "connected":
        return f"ready with {tools_count} tool{'s' if tools_count != 1 else ''}" if tools_count \
            else "connected, but it reported no tools"
    if error:
        text = " ".join(str(error).split())
        # "RuntimeError: MCP initialize failed" reads like a crash report; the
        # class name adds nothing to a sentence a person is reading.
        text = re.sub(r"^[A-Za-z_]+(?:Error|Exception):\s*", "", text)
        if _AUTH_HINT.search(text):
            if re.match(r"(?i)^(sign[- ]?in|needs a sign|auth)", text):
                return text  # already says it; do not say it twice
            return "needs a sign-in or a token: " + text
        if _MISSING_CMD.search(text):
            return "its command is not installed: " + text
        return text
    return "not started"


def missing_text(report: Dict[str, Any], limit: int = 4) -> str:
    """The sentence a chat shows when the model received no connector tools."""
    rows = [row for row in (report.get("servers") or []) if row.get("enabled")]
    if not rows:
        rows = list(report.get("servers") or [])
    if not rows:
        return ""
    def short(row) -> str:
        reason = " ".join(str(row.get("reason") or "").split())
        if len(reason) > 120:
            reason = reason[:117].rstrip(" ,;.") + "..."
        return f"{row.get('title') or row.get('name')} ({reason})"

    head = [short(row) for row in rows[:limit]]
    rest = len(rows) - len(head)
    tail = f", and {rest} more" if rest > 0 else ""
    return ("No MCP tool reached the model this turn: " + "; ".join(head) + tail +
            ". Fix them in Connectors, otherwise the assistant cannot use them.")


def diagnose_connectors(manager) -> Dict[str, Any]:
    """One row per configured server: state, tool count, and the reason."""
    try:
        servers = manager._servers()
    except ValueError as exc:
        return {"configured": 0, "enabled": 0, "tools": 0, "servers": [],
                "problem": str(exc)}
    rows = []
    for name, server in servers.items():
        summary = manager._summary(server)
        rows.append({
            "name": name,
            "title": summary.get("title") or name,
            "enabled": summary["enabled"],
            "transport": summary["transport"],
            "status": summary["status"],
            "tools": summary["tools_count"],
            "error": summary.get("error"),
            "reason": explain_status(summary["status"], summary.get("error"),
                                     summary["tools_count"], summary["enabled"]),
        })
    # A server that works comes first; a broken one should not hide behind it.
    rows.sort(key=lambda row: (not row["enabled"], row["tools"] > 0, row["name"]))
    return {"configured": len(rows),
            "enabled": sum(1 for row in rows if row["enabled"]),
            "tools": sum(row["tools"] for row in rows),
            "servers": rows}
