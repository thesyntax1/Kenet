#!/usr/bin/env python3
"""A real (small) MCP server over stdio, for the tests.

Not a mock client: this process speaks the protocol the way a server does —
initialize, notifications/initialized, tools/list, tools/call — so the app's
client is exercised end to end (process, pipes, JSON-RPC framing) without
needing Node, npm or the network.

Run modes:
  ok        a server with the tools below (default)
  die       exits immediately, like a server whose package is missing
  silent    reads but never answers, like a hung server
"""
import base64
import json
import sys

# 1x1 transparent PNG
PNG = base64.b64encode(bytes.fromhex(
    "89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c489"
    "0000000a49444154789c63600000020001e221bc330000000049454e44ae426082")).decode()

TOOLS = [
    {
        "name": "echo",
        "description": "Echoes the message",
        "inputSchema": {"type": "object", "properties": {"message": {"type": "string"}},
                        "required": ["message"]},
        "annotations": {"readOnlyHint": True},
    },
    {
        "name": "sum",
        "description": "Adds two numbers",
        "inputSchema": {"type": "object", "required": ["a", "b"],
                        "properties": {"a": {"type": "number"}, "b": {"type": "number"}}},
        "annotations": {"readOnlyHint": True},
    },
    {
        "name": "dupe",
        "description": "Answers with text and the same text as structured content",
        "inputSchema": {"type": "object", "properties": {}},
        "annotations": {"readOnlyHint": True},
    },
    {
        "name": "structured-only",
        "description": "A short text plus data that only exists in structuredContent",
        "inputSchema": {"type": "object", "properties": {}},
        "annotations": {"readOnlyHint": True},
    },
    {
        "name": "picture",
        "description": "Returns an image block",
        "inputSchema": {"type": "object", "properties": {}},
        "annotations": {"readOnlyHint": True},
    },
    {
        "name": "boom",
        "description": "Fails (read-only: the test is about the error, not approval)",
        "inputSchema": {"type": "object", "properties": {}},
        "annotations": {"readOnlyHint": True},
    },
]


def _call(name, args):
    if name == "echo":
        return {"content": [{"type": "text", "text": "Echo: " + str(args.get("message", ""))}]}, False
    if name == "sum":
        try:
            total = float(args["a"]) + float(args["b"])
        except (KeyError, TypeError, ValueError):
            return {"content": [{"type": "text", "text": "a and b must be numbers"}],
                    "isError": True}, True
        return {"content": [{"type": "text", "text": f"The sum is {total:g}"}],
                "structuredContent": {"sum": total}}, False
    if name == "dupe":
        text = "the same answer, twice-ish"
        return {"content": [{"type": "text", "text": text}],
                "structuredContent": {"content": text}}, False
    if name == "structured-only":
        return {"content": [{"type": "text", "text": "OK"}],
                "structuredContent": {"id": 7, "url": "https://example.test/7"}}, False
    if name == "picture":
        return {"content": [{"type": "text", "text": "here is the image"},
                            {"type": "image", "mimeType": "image/png", "data": PNG}]}, False
    if name == "boom":
        return {"content": [{"type": "text", "text": "this tool always fails"}],
                "isError": True}, True
    return {"content": [{"type": "text", "text": "unknown tool"}], "isError": True}, True


def main(mode: str = "ok") -> None:
    if mode == "die":
        sys.stderr.write("fake server: missing package\n")
        sys.stderr.flush()
        return
    for line in sys.stdin:
        if mode == "silent":
            continue
        line = line.strip()
        if not line:
            continue
        try:
            msg = json.loads(line)
        except ValueError:
            continue
        if "id" not in msg:          # notification (notifications/initialized)
            continue
        method = msg.get("method")
        req_id = msg["id"]
        if method == "initialize":
            reply = {"protocolVersion": "2025-06-18", "capabilities": {"tools": {}},
                     "serverInfo": {"name": "fake-mcp", "version": "1.0.0"}}
        elif method == "tools/list":
            reply = {"tools": TOOLS}
        elif method == "tools/call":
            params = msg.get("params") or {}
            result, _is_error = _call(str(params.get("name") or ""), params.get("arguments") or {})
            reply = result
        elif method == "ping":
            reply = {}
        else:
            sys.stdout.write(json.dumps({"jsonrpc": "2.0", "id": req_id,
                                         "error": {"code": -32601, "message": "no " + str(method)}}))
            sys.stdout.write("\n")
            sys.stdout.flush()
            continue
        sys.stdout.write(json.dumps({"jsonrpc": "2.0", "id": req_id, "result": reply}) + "\n")
        sys.stdout.flush()


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "ok")
