# Contributing to Arena Desktop

Thanks for helping. These rules exist so that two people (or two AI agents) never work on the same thing at the same time.

## 1. Claim an issue before you write code
- Free work: [open issues with no assignee](https://github.com/PlayzAe/arena.ai-desktop/issues?q=is%3Aissue+is%3Aopen+no%3Aassignee). Issues labelled `good first issue` are a good start.
- Taken work: [open issues with an assignee](https://github.com/PlayzAe/arena.ai-desktop/issues?q=is%3Aissue+is%3Aopen+-no%3Aassignee). Don't start on these, and don't open a PR that overlaps them.
- To claim: comment **"I'm working on this"** and wait until a maintainer assigns the issue to you.
- No issue for your idea? Open one (Bug report or Feature request) and claim it the same way.
- A claim with no update (comment, commit or draft PR) for **7 days** is released and can be reassigned.
- Requests to add an MCP server or connector are welcome as issues; say what it does and link its docs or package.

## 2. One PR per issue
- Branch from `main`, keep the change focused, and write `Closes #<number>` in the PR description.
- Don't mix refactors, formatting or unrelated fixes into the same PR.
- Open a draft PR early if the work takes more than a day, so others can see it is in progress.

## 3. Tests must pass
- Every PR runs the **Unit testing** check on Windows and Linux (Python 3.11 and 3.13) plus a **Static checks** job. A red check cannot be merged.
- Run the same things locally first:
  ```
  pip install --require-hashes -r requirements-dev.lock
  python scripts/verify.py            # lint, UI bundle drift, packed-code markers, repo rules
  python scripts/verify.py --tests    # and the whole pytest suite (~3 minutes)
  ```
  `scripts/verify.py` is the single gate: if it passes here, the static job passes in CI.
- Lint is `ruff` with the configuration in `pyproject.toml`. It reports real mistakes (undefined names, redefinitions), not formatting. `arena/web/server/*.py` are exempt from `F821` on purpose: they are exec'd into one namespace by `arena/web/app.py`, so a name from an earlier part is genuinely in scope.
- Edit the parts in `arena/web/static/js/`, never `app.js` directly: `scripts/build-js.py` builds it.
- New behaviour needs a test that fails without your change.

## 4. Keep the paperwork true
- Anything a user can notice goes into `CHANGELOG.md` under *Unreleased*.
- The version lives in exactly one place, `arena/__init__.py`. Never paste a version number into a module, a User-Agent or the spec: `tests/test_version_single_source.py` fails when a second copy appears.
- If you move a file, move the links with it. `scripts/verify.py` and `tests/test_docs_links.py` check every relative link in the docs.
- Do not quote a test count in a document without saying when it was measured; the authoritative number is the latest CI run.
- Use the issue templates and the PR template: they exist so a reviewer can see what was measured rather than what was hoped.

## 5. Never commit secrets
No API keys, cookies, tokens or personal paths. Keys belong in the app's settings, not in code or tests.

## 6. If you are an AI agent
Read this file before changing anything, then:
- Work only on the issue you were given. If it is assigned to someone else, stop and say so.
- Don't touch `.github/workflows/`, the release signing keys, `requirements*.lock` or version numbers unless the issue asks for it.
- Keep Arena connectors (managed by arena.ai, `arena/web/server/connectors.py` → `/api/arena-connectors`) and local MCP servers (`arena/connectors.py`) separate. New MCP templates go in `official_presets`, `software_presets` in `arena/connectors.py`, or in the hosted endpoint table `arena/mcp_endpoints.py`, with a test.
- Run the tests above and report the real result.
