"""The hosted-MCP catalog: one entry per service, checked against its docs.

Each preset is a promise that "this URL speaks MCP and this is how it signs in".
The five below were added on 2026-12-12 from the services' own documentation, so
they get a test that keeps the URL and the sign-in method from drifting.
"""
from pathlib import Path

from arena import connectors


def _presets(tmp_path):
    return {p["id"]: p for p in connectors.ConnectorManager(lambda: tmp_path, tmp_path / "mcp.json").list()["presets"]}


def test_newly_added_hosted_servers_match_their_documentation(tmp_path):
    presets = _presets(tmp_path)
    expected = {
        # GitHub: hosted endpoint keeps its trailing slash; a PAT goes in the
        # Authorization header. OAuth needs a registered GitHub App, so the
        # template asks for a token instead.
        "github_remote": ("https://api.githubcopilot.com/mcp/", "key"),
        "attio": ("https://mcp.attio.com/mcp", "oauth"),
        "buildkite": ("https://mcp.buildkite.com/mcp", "oauth"),
        "semgrep": ("https://mcp.semgrep.ai/mcp", "open"),
        "composio": ("https://connect.composio.dev/mcp", "oauth"),
    }
    for pid, (url, auth) in expected.items():
        preset = presets[pid]
        assert preset["kind"] == "remote", pid
        assert preset["auth"] == auth, pid
        assert preset["Fields"][0]["default"] == url, pid


def test_github_token_travels_in_a_header_not_in_a_command_line(tmp_path):
    entry = connectors.build_preset_entry("github_remote", tmp_path, {"token": "ghp_SECRET"})[1]
    assert entry["url"] == "https://api.githubcopilot.com/mcp/"
    assert entry["headers"]["Authorization"] == "Bearer ghp_SECRET"
    assert "command" not in entry


def test_hosted_endpoints_are_https_and_unique(tmp_path):
    seen = {}
    for preset in connectors.remote_presets():
        url = (preset.get("Fields") or [{}])[0].get("default")
        if not url:  # the "any hosted MCP" entry has no default URL
            continue
        assert url.startswith("https://"), preset["id"]
        assert url not in seen, f"{preset['id']} repeats the URL of {seen[url]}"
        seen[url] = preset["id"]
