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
        # 2026-12-12, second batch.
        "gitlab": ("https://gitlab.com/api/v4/mcp", "oauth"),
        "datadog": ("https://mcp.datadoghq.com/v1/mcp", "oauth"),
        "grafana": ("https://mcp.grafana.com/mcp", "oauth"),
        "airtable_remote": ("https://mcp.airtable.com/mcp", "oauth"),
        "todoist_remote": ("https://ai.todoist.net/mcp", "oauth"),
        "miro_remote": ("https://mcp.miro.com/", "oauth"),
        "apify": ("https://mcp.apify.com", "oauth"),
        "tavily": ("https://mcp.tavily.com/mcp/", "key"),
        "twilio_docs": ("https://mcp.twilio.com/docs", "open"),
        # These three need the user's own org URL and OAuth app.
        "salesforce": ("https://api.salesforce.com/platform/mcp/v1/platform/sobject-all", "client"),
        "snowflake": ("https://ORG-ACCOUNT.snowflakecomputing.com/api/v2/databases/DATABASE/schemas/PUBLIC/mcp-servers/MCP_SERVER", "client"),
        "bigquery": ("https://bigquery.googleapis.com/mcp", "client"),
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

def test_every_hosted_preset_builds_a_config(tmp_path):
    """A template that cannot produce a config is a dead button in the wizard."""
    for preset in connectors.remote_presets():
        if preset["id"] == "remote_custom":
            continue  # nothing to fill in without a URL
        values = {}
        if preset["auth"] == "key":
            values = {"token": "test-key"}
        elif preset["auth"] == "client":
            values = {"client_id": "abc-123", "client_secret": ""}
        _, entry = connectors.build_preset_entry(preset["id"], tmp_path, values)
        assert entry.get("url") or entry.get("args"), preset["id"]


def test_placeholders_are_only_used_where_the_user_must_fill_them_in(tmp_path):
    """Salesforce and Snowflake have per-org URLs; everything else is literal."""
    templated = set()
    for preset in connectors.remote_presets():
        url = (preset.get("Fields") or [{}])[0].get("default") or ""
        if "<" in url or "ORG-ACCOUNT" in url or "DATABASE/schemas" in url:
            templated.add(preset["id"])
    assert templated == {"snowflake"}, "only Snowflake ships a placeholder host"
