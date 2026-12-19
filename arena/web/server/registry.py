# Arena Desktop web backend, part 14 of 14: registry.
# Searching the official MCP Registry and adding what it finds. The catalogue in
# connectors.py is a hand-checked list; this is the live one behind it.
#
# Not a standalone module: arena/web/app.py runs the parts in order inside its
# own namespace, so names from earlier parts are in scope.

@app.route("/api/registry/search")
def api_registry_search():
    """`?q=…&cursor=…&limit=…` — thin wrapper, so the UI never parses registry JSON."""
    try:
        result = mcp_registry.search(
            request.args.get("q") or "",
            limit=request.args.get("limit") or 20,
            cursor=request.args.get("cursor") or None)
    except mcp_registry.RegistryError as exc:
        return jsonify({"error": str(exc), "servers": [], "next_cursor": ""}), 502
    except Exception as exc:  # noqa: BLE001
        LOG.warning("registry search failed", exc_info=True)
        return jsonify({"error": f"{type(exc).__name__}: {exc}", "servers": [], "next_cursor": ""}), 502
    payload = dict(result, ok=True)
    payload["cached"] = False
    return jsonify(payload)


@app.route("/api/registry/plan", methods=["POST"])
def api_registry_plan():
    """What the add dialog shows: required inputs, choices, and the command preview."""
    data = request.get_json(silent=True) or {}
    server = data.get("server")
    if not isinstance(server, dict):
        return jsonify({"ok": False, "error": "Pick a server from the search results first."}), 400
    plan = mcp_registry.plan(
        server,
        mode=data.get("mode") if data.get("mode") in ("proxy", "direct", "package") else "proxy",
        package_index=max(0, int(data.get("package_index") or 0)),
        remote_index=max(0, int(data.get("remote_index") or 0)),
        values=data.get("values") if isinstance(data.get("values"), dict) else None)
    return jsonify(plan)


@app.route("/api/registry/add", methods=["POST"])
def api_registry_add():
    """Add one search result to mcp.json. Body: the row, plus `mode`/`env`/`name`."""
    data = request.get_json(silent=True) or {}
    server = data.get("server")
    if not isinstance(server, dict) or not (server.get("name") or server.get("title")):
        return jsonify({"error": "Pick a server from the search results first."}), 400
    mode = data.get("mode") if data.get("mode") in ("proxy", "direct", "package") else "proxy"
    values = data.get("values") if isinstance(data.get("values"), dict) else {}
    if isinstance(data.get("env"), dict):  # older clients sent `env`
        values = {**{f"env:{k}": v for k, v in data["env"].items()}, **values}
    try:
        name, entry = mcp_registry.to_entry(
            server, mode=mode, values=values,
            package_index=max(0, int(data.get("package_index") or 0)),
            remote_index=max(0, int(data.get("remote_index") or 0)))
    except mcp_registry.RegistryError as exc:
        return jsonify({"error": str(exc),
                        "requirements": mcp_registry.requirements(
                            server, mode=mode,
                            package_index=max(0, int(data.get("package_index") or 0)),
                            remote_index=max(0, int(data.get("remote_index") or 0)))}), 400
    wanted = str(data.get("name") or "").strip()
    if wanted:
        name = wanted
    try:
        name = connectors.validate_server_name(name)
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400
    # Ask the manager, not the module-level reader: it knows the file it writes to.
    existing = {str(row.get("name")) for row in (CONNECTORS.list().get("servers") or [])}
    base, n = name, 2
    while name in existing:  # never overwrite a server the user already has
        name = f"{base}-{n}"
        n += 1
    entry["description"] = (entry.get("description") or "")[:300]
    try:
        saved = CONNECTORS.add_entry(name, entry)
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400
    except Exception as exc:  # noqa: BLE001
        LOG.warning("registry add failed", exc_info=True)
        return jsonify({"error": f"{type(exc).__name__}: {exc}"}), 500
    # Start it right away when it needs nothing else, so "Add" ends with tools.
    started = False
    if not entry.get("env"):
        try:
            started = bool(CONNECTORS.connect(name, timeout=45).get("running"))
        except Exception:  # noqa: BLE001 - the row still exists; the user can press Connect
            started = False
    return jsonify({"ok": True, "name": name, "started": started,
                    "entry": connectors.redact_entry(saved)})
