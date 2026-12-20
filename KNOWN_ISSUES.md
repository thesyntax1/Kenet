# Known issues

Things that are broken or unfinished in Arena Desktop. Fixes and pull requests are welcome.

## Code mode (arena.ai's sandbox)

- **Your local files reach the sandbox only when they are sent.** The model builds in arena.ai's own sandbox, so it only sees files sent to it. Arena Desktop copies what it creates and edits into your folder, sends back the files *it* wrote that you changed, and also sends project files named in your message (text only, up to 12 files / 60 KB per message, found by exact path or a unique file name). Never sent automatically: files you do not name, binaries, files over 1 MB, sensitive paths (`.env*`, `.ssh`, keys, certificates) and file names that exist in several folders - paste those by hand. A file the message does not name is still invisible to the AI.
- **Live Code mode rendering & syntax highlighting are still missing.** Code-dialog chats include the "Project files" panel and Edit/Save modal editor, but the live in-progress page render ("Building...") and editor syntax highlighting are not implemented yet.
- **Commands and media stay in the sandbox.** In Arena Agent mode (arena.ai's own agent), `bash` steps (like `npm install`) and `fetch_media` images run only in arena's sandbox (`/home/user`), not on your computer. To run commands on your computer, use Agent mode with a local folder (Arena Desktop's own tools); its `run_cmd` runs in your folder.
- **Background commands are per app session.** Dev servers started with `<background>true</background>` stop when the app closes. Their logs stay in `.arena-artifacts/bg<N>.log`. The ids restart at `bg1` after a restart.
- **Shell commands are Windows `cmd.exe` syntax on Windows.** Bash-only syntax (`$(...)`, `export X=1`) fails there; the agent guide tells the model which shell it has.
- **Preview link:** the `<id>.arena.site` link is picked up when arena.ai sends it in the stream; when arena finishes building after the stream ends, the link may not appear yet.
- **Battle in Code mode** writes each model's files to `option-a` and `option-b`. Not tested live yet.

## Chats

- Switching models inside a chat now keeps the same arena.ai conversation, like arena's own follow-up box. Not tested live yet; if arena.ai refuses it, the app starts a new conversation.
- Some models (seen with glm-5.3-flash and in Battle) use arena.ai's built-in tools instead of the app's file tools. Their file writes are copied from the stream into your folder; reads of your local files still need the app's tools.

## Workspace

- **Workspace preview runs scripts in a sandbox.** `allow-scripts` is enabled with an opaque origin: scripts run but cannot access the app's cookies or API token.

## UI & Layout

- **Legacy settings layouts.** Permissions, Folder, Memory, Automations, Gateway and Components have the new theme look but still use their older layouts.
- **No built-in terminal or diff review yet.**
- **Long AI provider URLs.** On the AI providers page, a very long endpoint address can overlap buttons when the Workspace panel is open.

## Security (v1.5.0)

- **Arena connector browser sign-in requires third-party cookies in your browser.** Arena Desktop opens Merge's hosted authorization page in your default browser and polls for completion. If ad blockers or Brave Shields block Merge's cookies, the sign-in page can still error until shields are lowered for that tab. GitHub is reported "Unsupported connector" by the real Arena Agent for agent chats even when linkable.
- **Release binary is unsigned (Authenticode).** The updater now verifies a detached Ed25519 release signature against a pinned public key when the maintainer enables it (see docs/RELEASE_SIGNING.md), so a tampered release cannot install even if GitHub is compromised. That is release authenticity, not a Windows code-signing certificate: SmartScreen will still warn until the exe is Authenticode-signed. No SBOM or CI pipeline yet either.
- ~~**Dependencies are unpinned.**~~ Fixed in this fork: `requirements.lock` / `requirements-dev.lock` are hash-pinned and CI installs with `--require-hashes`.
- ~~**Cookie plaintext fallback.**~~ Fixed in this fork, in both stores: when DPAPI fails, `accounts.json` records the account with `cookie_persisted: false` and nothing is written to the cookie file either - a failed save also removes any older value, so a stale session cannot linger. The cookie works for that run from memory only. `tests/test_cookie_persistence.py` holds both contracts, and a legacy plaintext file still loads so nobody is locked out by the upgrade.
- ~~**No rate limiting on localhost API.**~~ Fixed in this fork: `_rate_wait()` in `arena/web/server/workspace.py` counts requests in two buckets (routes that spawn processes or write files get 120 per 10 s, reads 900) and answers 429 + `Retry-After` over budget. The per-launch token and localhost binding stay as the outer layer. `tests/test_rate_limit.py` covers it.
- **SSRF: all model-output downloads use the pinned transport.** Checked in this fork on 2026-12-12: the three paths named here (Arena Agent file sync, generated-media save, sandbox mirror downloads) call `_media_get`, which vets the URL and then connects to the exact address it validated via `arena/pinned_https.py`; redirect hops are re-validated and re-pinned. `/api/media/save` and the connector download use the same helper. The remaining plain `requests.get` call sites in the web layer only ever target fixed hosts (arena.ai, the release feed, the model status page). `tests/test_ssrf_safety.py` pins the single-resolve property.

## Testing

- The unit/API pytest suite is green: at the time of writing 649 passed, 34 skipped locally (Linux, Python 3.11) and in CI on ubuntu-latest and windows-latest for Python 3.11 and 3.13. The authoritative number is whatever the latest run of the `Test (...)` jobs reports; `python scripts/verify.py --tests` reproduces it locally. Run it with `ARENA_CONFIG_DIR=/tmp/cfg ARENA_PROJECTS_DIR=/tmp/proj python -m pytest tests -q`.
- The Windows package is built and checked in CI (`.github/workflows/desktop-build.yml`): PyInstaller build, `scripts/check_exe.py` against the packed exe, a signature check against the pinned release key, then a silent install / launch / uninstall smoke on a fresh Windows runner. Static checks (lint, UI bundle drift, packed markers, repository rules, doc links) run in the `Static checks` job.
- The live test scripts close `arena-ai.exe` and change the shared folder setting while they run. Close the app before running them.

## Logs

- `%USERPROFILE%\.arena-personal\desktop.log`: every send, its HTTP status, human checks and each sandbox step.
- Start the app with `ARENA_STREAM_DUMP=1` to save every raw stream line to `%USERPROFILE%\.arena-personal\streams\`.

## Arena Agent → local folder (v1.5.0)

- Only file-tool writes and `cat > file << 'EOF'` heredocs are copied. Files made by other commands in Arena's cloud (`npm create`, `git clone`, `unzip`, generated builds) are not. Use the Local Agent for those, or ask the agent to write the files with its file tool.
- Old Arena Agent chats saved before v1.5.0 have no tool input/output, so their rows show only the tool name.
