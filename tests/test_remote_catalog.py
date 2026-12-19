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
        # 2026-12-12, third batch: hosting, data, docs and web tooling.
        "netlify": ("https://netlify-mcp.netlify.app/mcp", "oauth"),
        "render": ("https://mcp.render.com/mcp", "key"),
        "railway": ("https://mcp.railway.com", "oauth"),
        "heroku": ("https://mcp.heroku.com/mcp", "oauth"),
        "postman": ("https://mcp.postman.com/mcp", "oauth"),
        "aws_knowledge": ("https://knowledge-mcp.global.api.aws", "open"),
        "mongodb_atlas": ("https://mcp.mongodb.com", "client"),
        "clickhouse": ("https://mcp.clickhouse.cloud/mcp", "oauth"),
        "posthog": ("https://mcp.posthog.com/mcp", "oauth"),
        "mixpanel": ("https://mcp.mixpanel.com/mcp", "oauth"),
        "launchdarkly": ("https://mcp.launchdarkly.com/mcp", "oauth"),
        "pagerduty": ("https://mcp.pagerduty.com/mcp", "client"),
        "box": ("https://mcp.box.com", "client"),
        "granola": ("https://mcp.granola.ai/mcp", "oauth"),
        "calendly": ("https://mcp.calendly.com", "oauth"),
        "firecrawl_remote": ("https://mcp.firecrawl.dev/v2/mcp", "key"),
        "parallel": ("https://mcp.parallel.ai/mcp", "open"),
        "brightdata": ("https://mcp.brightdata.com/mcp", "oauth"),
    }
    for pid, (url, auth) in expected.items():
        preset = presets[pid]
        assert preset["kind"] == "remote", pid
        assert preset["auth"] == auth, pid
        assert preset["Fields"][0]["default"] == url, pid


def test_the_catalog_is_broad_and_every_hosted_entry_is_filled_in(tmp_path):
    """Breadth matters: the wizard promises a lot of services, so keep it honest."""
    presets = connectors.remote_presets()
    assert len(presets) >= 88, f"only {len(presets)} hosted presets"
    for preset in presets:
        assert preset["description"].strip(), preset["id"]
        assert preset["category"], preset["id"]
        assert preset["requirements"], preset["id"]


def test_no_hosted_id_collides_with_a_local_template(tmp_path):
    """Two presets with one id means one of them can never be added."""
    ids = [p["id"] for p in connectors.ConnectorManager(lambda: tmp_path, tmp_path / "mcp.json").list()["presets"]]
    assert len(ids) == len(set(ids))


def test_services_without_a_hosted_server_are_not_pretended_to_have_one(tmp_path):
    """Snyk told us outright that it has no remote MCP; a template claiming one
    would hand the user a URL that answers 404."""
    ids = {p["id"] for p in connectors.remote_presets()}
    assert "snyk" not in ids
    assert "snyk_remote" not in ids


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
