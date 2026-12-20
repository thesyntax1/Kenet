# Changelog

All notable changes to Arena Desktop (branded **Kenet** on Windows). Dates are
ISO. This file starts keeping a proper record from the 1.9.6 work; the detailed
history of 1.9.5 and earlier lives in the README's
[What's new](README.md#whats-new-in-v195) section.

## [Unreleased]

Nothing here is a release yet: this is the state of the `main` line since
1.9.5. Publishing it means tagging, signing with the release key, and attaching
the exe + `.sig` to the release (docs/RELEASE_SIGNING.md).

### Added
- **MCP is tested against a real server, not a mock.** `tests/fake_mcp_server.py`
  speaks the protocol over stdio, and `tests/test_mcp_live.py` drives the app's
  own client against it and against an HTTP MCP server on a real socket:
  handshake, tool list, call, error result, image block, dead and silent
  servers, and the 401 refresh. The full app path — model emits a tool call, the
  output goes back to the model — now runs with a real server process instead of
  a fake connector manager. The fixes above were found the same way, by running
  the published reference servers (everything, filesystem) over stdio,
  streamable HTTP and legacy SSE.
- **18 more hosted MCP servers**, each URL taken from the service's own documentation on
  2026-12-12: Netlify, Render, Railway, Heroku, Postman, AWS Knowledge, MongoDB Atlas,
  ClickHouse Cloud, PostHog, Mixpanel, LaunchDarkly, PagerDuty, Box, Granola, Calendly,
  Bright Data, Parallel and Firecrawl. The hosted catalog now holds 88 servers; with the
  local templates the wizard offers 147.
- Snyk was checked and left out: its own docs say it ships no hosted MCP server, so a
  template would be a dead button. A test pins that decision.
- **MCP backup in the app.** A *Backup* button next to *Add* exports this machine's
  MCP servers to one JSON file and imports it on another machine. Export redacts
  API keys and tokens by default; keeping them needs a second, explicit confirmation
  that says the file becomes a password. Import asks before replacing a server that
  already exists, names what was added, replaced, kept and refused, and never starts
  a server on its own.
- **Connecting now reports what happened.** The success message carries the handshake
  time and the tool count ("connected in 1.3 s, 14 tools"), so a slow or half-loaded
  server is visible instead of silent.
- Import reports replacements separately from additions (`replaced` in the reply),
  because "3 added" after an overwrite that changed one server is a false sentence.

- **Ctrl+F now works.** The find bar for the transcript existed but no key was
  bound to it, so in WebView2, which has no built-in page find, there was no way
  to search a chat at all. Ctrl+F (and Cmd+F) opens it, Escape closes it, Enter
  and Shift+Enter walk the matches, and highlights are dropped when the thread
  re-renders instead of pointing at removed nodes.
- **Find speaks Turkish.** The search folded text with an English lowercase, so
  "İ" became "i" plus a combining dot and "I" became a dotless ı: typing "i"
  found neither "İstanbul" nor "Istanbul". Both sides now fold through Turkish
  casing with ı mapped to i, one character for one character, so offsets stay
  aligned.
- **Check every MCP server at once.** A *Check* button handshakes each server in
  order with a 15 s timeout, showing "1.3 s · 14 tools" or "Failed" per row, can
  be stopped, and ends with "6 checked · 5 ok · 1 failed" plus the reasons for
  the ones that did not answer.

### Fixed
- **A chat that arena.ai has marked as "busy" recovers on its own.** When a turn
  ended without its finish record, arena.ai kept the session flagged as running
  and every send answered 409 — after one retry, a re-open and the stop message
  too. The only cure was a new session, so the app told you to press *Fork from
  here* or start a new chat, which worked but made the bug your job. The turn now
  moves itself: the same chat (same id, same folder, same history) continues in a
  fresh arena.ai session seeded with a digest of the conversation, a short notice
  in the chat says so, and nothing is asked of you. If even that fails, the fork
  advice is still there as the last resort.
- **MCP answers are no longer printed twice.** Servers send the same answer as
  text and as `structuredContent`; both were shown, so a file listing came back
  as the list and then the list again as JSON. The copy is dropped when it says
  the same thing (whitespace and escaping ignored) and kept when it carries more
  (`{"sum": 5.0}` next to "The sum is 5").
- **Images from MCP tools no longer land in the prompt.** An image block was
  decoded into base64 and pasted into the conversation, where the model saw
  fourteen thousand characters of noise. It is now written to
  `<config>/mcp-media/<tool>-<time>-<n>.png` with 0600 permissions and the model
  gets one line: `[image/png, 4 KB saved to …]`. Audio and other binary blocks
  take the same route.
- **A server that dies on start says so at once.** "Check" sat on the full 15 s
  timeout when the child process had already exited; it now notices the exit and
  fails in about 0.06 s, with the server's stderr in the message.
- **Closing the app closes its MCP servers.** Nothing stopped the child
  processes, so npx/node/uvx servers kept running after the window was gone.
  The desktop exit path and a normal interpreter exit now shut the connector
  manager down.
- **Signing in to a hosted MCP server no longer freezes the panel.** The OAuth
  browser flow ran while holding the connector lock, so the connectors page
  stopped answering until it finished or hit its five-minute timeout. The token
  is fetched outside the lock, and connecting an HTTP server no longer holds it
  either.
- **An expired access token refreshes itself.** A hosted server whose token ran
  out mid-session answered 401 until someone pressed Connect. The client now
  asks for a new token once, silently, and repeats the call — over streamable
  HTTP and legacy SSE alike; if the refresh is refused, the message says to
  sign in again instead of showing a bare 401.
- **The app reopens the conversation you were in.** Leaving for the home page
  is remembered as leaving; otherwise the next launch goes back to that chat —
  draft included — instead of an empty welcome screen, which is what a reload
  on arena.ai does. A deleted chat is forgotten quietly, and demo mode or a
  deep link still win.
- **An idle chat opens with one read.** The chat load already carried the saved
  transcript, and the window asked for it again: a second round trip before you
  could type, and a second chance to show a different conversation. The extra
  request now only happens for a reply that is still streaming.
- **A slow status poll cannot put the old folder back.** The chip above the
  message box reverted to the previous folder for a moment when a poll answer
  arrived after you had switched chats' folders. Folder changes made here are
  now newer than any answer that was already in flight — and clearing the
  folder actually clears it instead of keeping the last path on screen.
- **Chats no longer borrow each other's transcript.** `/api/history` answered
  with whichever chat the server had loaded last, so a refresh or an
  automation finishing at the wrong moment could put another conversation on
  screen. The window now asks for the chat it opened (`/api/history?chat_id=`),
  and that chat keeps its live copy while a reply streams.
- **Opening a chat takes that chat's agent.** A started chat keeps its own
  Agent (Arena or this PC), but the window only set it when the stored chat had
  one — so after a Local chat, an older chat without a stored backend quietly
  ran on this PC. It now falls back to the preference for new chats instead.
- **Deleting a chat that is mid-reply stops it, and it stays deleted.** The
  running reply saved the chat again when it finished, so a deleted chat
  reappeared in the sidebar a minute later. Delete now signals stop and marks
  the id, so a late save cannot recreate it.
- **The home page keeps your draft.** Going back to the main page discarded
  what you had typed in the chat, and it refused entirely while that chat was
  replying — while switching to another chat worked fine. It now saves the
  draft and the live turns, lets the reply continue in the background, and
  restores the home screen's own draft.
- **Coming back to a chat lands where you left it.** Scroll position is kept
  per chat (a live reply still stays at the end), so rereading a long answer
  does not mean scrolling down again.
- **"Fork from here" forks the working environment too.** It copied the messages
  and the mode but nothing else, so a fork of a chat that had been working in a
  repository arrived as a bare Agent chat with no folder — the project panel was
  empty and the model no longer knew where it was. The fork now keeps the
  working folder, the Agent backend (Arena or on this PC), the tools/delegate
  flags and the API-key mode, while the Arena session is still fresh: a summary
  seeds it, and that summary now names the working folder as well.
- **Search works in Turkish everywhere.** Every search box folded text with an
  English lowercase, so "İ" became "i" plus a combining dot and "I" stayed a
  plain i: typing `istanbul` matched neither `İstanbul` nor `ISTANBUL`, and
  `fistik` never found `Fıstık`. One helper (`arena/searchfold.py` for the
  server, `foldText()` for the UI) now folds İ and ı onto i, character for
  character, so snippet offsets still slice the original text. Applied to chat
  titles, message search, the connector catalog, the model picker, the workspace
  file tree, the find bar and the devtools search.
- The new module is listed in `arena-cli.spec`; the spec test caught it before a
  Windows build could ship an exe that fails to import it.
- The connector panel's masking and export redaction moved to
  `arena/connector_text.py`, which keeps `arena/connectors.py` under the
  1,500-line rule; the old names are re-exported.

### Added
- **Chat history backup.** Local conversations now have their own Export and
  Import buttons under Settings, with the size on screen ("52 conversations on
  this machine, 14.2 MB"). The zip holds one `chat.json` per conversation and
  nothing else; importing merges, keeps a conversation that already exists
  unless you choose Replace, and reports "2 added · 1 already here".
- The import validates every entry before writing: a path that escapes the
  chats folder, a name that is not a chat id, or a file that is not JSON is
  listed as ignored instead of being written. 400 MB cap on both directions.

- **The app backs up its own chat history.** Once a week, quietly, it writes
  `backups/arena-chats-<date>.zip` beside the chats folder and keeps the newest
  three. Settings shows the state ("Automatic backup: last backup 2 days ago ·
  3 kept"), offers *Back up now*, and lists the copies with a Restore button
  that asks Keep existing or Replace first.
- A deliberate `every_days: 0` used to fall through to the default 7 because the
  code used `value or default`; zero is now clamped to one day instead of
  silently meaning "a week".

### Changed
- **MCP stdio negotiates the current protocol revision.** The stdio client
  offered `2024-11-05` to every server while the HTTP client offered
  `2025-06-18`, so a current server fell back to the older revision and its
  newer result shapes were never negotiated. It now offers the newest revision
  it speaks and keeps whatever the server answers; old servers still get a
  working session.
- **A build can publish a release.** A run artifact needs a GitHub login to
  download and disappears after 14 days, which is not what someone testing on
  their own PC wants. `desktop-build.yml` now takes a `publish_release` toggle
  (tag builds do it on their own) and uploads the exe, the setup, the checksum
  and BUILD.txt to a pre-release, with the unsigned warning in the notes.

- **A checksum for the installer, not just the exe.** `Arena-Desktop-Setup.exe.sha256`
  now ships in the release and in `BUILD.txt`, because the setup is the file
  people are asked to trust while an antivirus dialog is on screen.
- **Antivirus warnings are documented, not hand-waved.** `docs/RELEASE_SIGNING.md`
  explains why an unsigned PyInstaller build gets flagged (no signature, zero
  prevalence, a program inside a program, a new hash every release), what to
  click, how to verify the download, and where to report the false positive to
  Avast and Microsoft. Release notes link to it.
- **Code signing policy published** (`docs/CODE_SIGNING_POLICY.md` + a README
  section), the one thing standing between this project and free signing for
  open source from the SignPath Foundation.

### Fixed
- **"The AI can't use my MCPs" now has an answer, in the chat.** A turn that
  receives no connector tools used to say nothing at all, so the model answered
  as if the servers did not exist. It now names each one and why:
  *Linear (needs a sign-in or a token: HTTP 401); Weather (its command is not
  installed: npx: ENOENT)* — trimmed, with the `RuntimeError:` noise stripped.
- **Arena Agent says it cannot reach local MCPs.** That lane runs in arena.ai's
  cloud and never could; it now says so once per turn and points at the lanes
  that can (Direct, Battle, Side by Side). Turning workspace tools off with
  connectors configured is explained the same way.
- **Connectors → "Can the AI use these?"** One line per server, in the same
  words the chat uses, with the tool count that actually reached the model.
  Backed by `GET /api/connectors/diagnose`.

- **The two connector worlds are counted where the agent is chosen.** Settings →
  *Agent for new chats* now says, under each card, *"3 of 8 local MCP servers on,
  41 tools ready. Arena account connectors are not available here."* versus
  *"4 Arena connectors connected to your account. Local MCP servers are not
  available in this agent."* The Connectors panel repeats the same rule in one
  line. This is the misunderstanding that made connected MCPs look invisible.

### Fixed
- **The Plugins catalogue called every hosted server "sign in".** It stamped
  `Hosted · sign in` on all 90 of them, so a catalogue with eleven servers you
  can add with no account at all looked unusable. Each now says what it really
  needs — *no account*, *API key*, *your OAuth app*, *sign in* — and a new
  **No sign-in** filter shows only what works immediately.
- **Five hosted presets were marked open and could never connect.** Gmail,
  Google Calendar, Google Drive, Squarespace and Shopify all need an account;
  the open path sends no credentials, so they failed with 401. They now go
  through the browser sign-in route.
- **Two more hosted servers, both with no account**: Microsoft Learn
  (`https://learn.microsoft.com/api/mcp`) and GitMCP
  (`https://gitmcp.io/docs`, or `https://gitmcp.io/owner/repo` for one project).
  URLs taken from the vendors' own documentation.

### Added
- **`docs/CONNECTIONS.md` — the whole list, generated.** Every server the app can
  give a model: 90 hosted MCP endpoints (11 with no account), 149 local reference
  servers, 50 app bridges, plus the lane table that says which chat can reach
  which world. Produced by `scripts/list_connectors.py` from the catalogue, and
  `scripts/verify.py` fails when the document and the code disagree, so the counts
  cannot go stale. Turkish summary at the top; README links to it.

### Added
- **Search the official MCP Registry from inside the app.** Plugins → *Search registry*
  queries `registry.modelcontextprotocol.io` by name and turns a result into an
  `mcp.json` entry: an npm package becomes `npx -y …`, a PyPI package `uvx …`, an
  OCI image `docker run -i --rm …`, and a hosted server either a browser sign-in
  (mcp-remote) or a direct HTTP URL. Required values are asked for by name before
  anything is written, `version=latest` is always sent (otherwise every version
  comes back), cursor paging is offered under *Load more*, and results are cached
  for ten minutes because the registry is slow on a first search.
- `arena/mcp_registry.py` holds the wire format; `arena/web/server/registry.py`
  exposes `GET /api/registry/search` and `POST /api/registry/add`; nothing in the
  UI parses registry JSON. A name that already exists in `mcp.json` gets `-2`
  rather than being overwritten.

### Added
- **The registry integration now speaks the whole server.json vocabulary.** A
  registry entry is more than a URL: it can carry `runtimeHint`, fixed and
  required `packageArguments` (`npx -y snyk@1.1298.0 mcp -t stdio`), `env` with
  defaults, remote `headers`, and URL templates like
  `https://mcp.x.com/{tenant}/mcp`. All of it is honoured; missing required
  values are asked for by name before anything is written, and a server that
  ships several builds (npm *and* a hosted URL) lets you pick.
- **Package versions are pinned** (`pkg@2.0.1`, `pkg==2.0.1`,
  `image:2.0.1`) instead of pulling a moving tag on every launch.
- **`POST /api/registry/plan` + a command preview in the dialog**: the exact
  command that will run, shown before it is saved —
  `npx -y @modelcontextprotocol/server-filesystem <target_dir>`.

### Added
- **Hosted MCP servers sign in through the browser with nothing installed.**
  Until now every server with a login needed Node.js, because the sign-in ran
  through `npx mcp-remote`. `arena/mcp_oauth.py` now does the whole flow in the
  app: protected-resource discovery (RFC 9728), authorization-server metadata
  (RFC 8414), dynamic client registration (RFC 7591), PKCE S256, a loopback
  callback on 127.0.0.1, token exchange and refresh. Press **Connect** on Linear,
  Notion, Vercel, Render, Sentry and the rest and the browser opens — no Node,
  no npm, no install.
- Tokens are stored per server, encrypted with the same DPAPI path as cookies,
  refreshed a minute before they expire, and never refreshed from a background
  pass: a browser only opens when a person pressed Connect.
- The catalogue tag now says which hosted servers install nothing at all
  (`Hosted · sign in, no install`).

### Security

- **Updates are only installed when they can be attributed.** The updater
  requires a detached Ed25519 signature over the exe, verified against a public
  key pinned in the app. A checksum only proves the bytes survived the trip and
  travels the same channel as the binary. Until a key is pinned the app refuses
  one-click updates and points at the release page instead of replacing itself
  with bytes it cannot verify. The Windows build signs with the repository
  secret `RELEASE_SIGNING_KEY`, verifies its own signature against the pinned
  key, and fails a tagged release that has no key.
- **MCP servers no longer inherit credentials.** A server started from the
  catalog runs with `PATH`, `SystemRoot`, `HOME` and friends but not with
  `*TOKEN*`, `*SECRET*`, `*PASSWORD*`, `*API_KEY*`, `*CREDENTIAL*`, `*AUTH*`,
  `*COOKIE*` or `*SESSION*` variables. What a server genuinely needs goes into
  its own `env` block in `mcp.json`, which is the explicit opt-in.
- Local HTTP API: per-request rate limiting with `Retry-After`, and the plain
  cookie fallback is gone (`cookie_persisted: false`).

### Added

- **Connector list export/import.** `GET /api/connectors/export` writes the
  servers as JSON with every credential redacted by default (`?secrets=include`
  is an explicit opt-in); `POST /api/connectors/import` validates every entry
  before touching the file, never overwrites an existing server unless asked,
  and reports what was added, skipped and why anything was refused.
- **Hosted MCP catalog: 53 → 70 servers** (129 templates in total), endpoints
  and auth modes pinned in `arena/mcp_endpoints.py` and in
  `tests/test_remote_catalog.py`. New: GitHub, GitLab, Datadog, Grafana Cloud,
  Airtable, Todoist, Salesforce, Snowflake, BigQuery, Miro, Attio, Buildkite,
  Semgrep, Composio, Tavily, Apify, Twilio Docs.
- `scripts/verify.py`: one command for lint, UI-bundle drift, packed-code
  markers and repository rules (`--tests` adds the suite).

### Fixed

- **Arena Agent 409, including the stuck case, and a way out of it.** arena.ai
  answers `409` while the previous answer on that session is still settling; the app
  used to print the raw status code. It now retries once after a short pause. If that
  is not enough the session is almost certainly stuck - a turn ended without its
  finish record, so the cloud still believes it is running - so the app reopens the
  session, sends the same stop message the Stop button sends, and retries once more.
  A session that survives all of that can only be replaced, so the message says so and
  points at **Fork from here**, which moves the conversation into a fresh session with
  its context intact.

### Changed

- **The version lives in one place.** `arena/__init__.py` is the only module
  that may name it; User-Agent strings, the build, the installer and the UI read
  it from there. `tests/test_version_single_source.py` fails the day a second
  copy appears.
- CI grew a **Static checks** job (ruff + bundle drift + packed markers + repo
  rules). ruff is pinned in `requirements-dev.lock` with hashes.
- Code cleanup: dead variables, duplicate imports, f-strings without
  placeholders; `ruff check .` is clean.

### Windows packaging

- **The installer no longer breaks on a non-ASCII account name.** It used to ask
  PowerShell for the Desktop folder and decode the answer through the console
  code page, so `C:\Users\ALİ.MUSTAFA` came back mangled and the install tried
  to create a new profile folder under `C:\Users` — `[WinError 5] Access denied`
  after the files were already copied. The shell folders now come from
  `SHGetFolderPathW` (Unicode) with the profile path as a fallback.
- A step the install can live without — shortcut, uninstaller, registry entry —
  is reported and skipped instead of aborting the whole install.

- PyInstaller build with `check_exe` marker verification, plus an install-smoke
  job that silently installs, launches, probes `127.0.0.1`, uninstalls and
  checks the leftovers on a real Windows runner.

### Known gaps

- Binaries are **not Authenticode-signed**, so SmartScreen warns.
- No pinned release key yet, so one-click updating is off by design.
- No long-run endurance test.

## [1.9.5] — 2026-12

Merge mode for Arena.ai accounts, local MCP servers on Arena.ai accounts, the
Unreal Engine preset, the live app scan in Connectors, guided setup for every
preset, larger Memory limits, community Linux support, and fixes for MCP
`WinError 267`, cookie sign-in parsing, chat titles and settings persistence.
Full detail: [README § What's new in v1.9.5](README.md#whats-new-in-v195).
