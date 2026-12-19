# Code signing policy

This policy exists so that a signed build says something a checksum cannot: who
produced it, and that it came from this repository's public build.

## Who decides

A single maintainer (`thesyntax1`) holds all three roles at the moment:
**author** (commits to the repository), **reviewer** (reads changes sent in as
pull requests before they are merged) and **approver** (decides whether a given
build may be signed). Every signing request is approved by hand; nothing is
signed automatically because a tag was pushed.

## What gets signed

Only files built by
[`.github/workflows/desktop-build.yml`](../.github/workflows/desktop-build.yml)
from source in this repository, on a GitHub-hosted Windows runner:

- `Arena-Desktop.exe` — the application
- `Arena-Desktop-Setup.exe` — the installer

Both carry the product name *Arena Desktop* and the release version in their
file metadata, and both are built from the same commit.

## What a signature would mean

That the file is an automated build of this source tree. It is not a statement
that the software is free of bugs, and it does not replace the checksums —
those still answer "did the bytes survive the download".

## Attribution

Free code signing is provided by [SignPath.io](https://signpath.io), with the
certificate issued by the [SignPath Foundation](https://signpath.org). The
project has applied to that programme; until it is accepted, releases are
unsigned and Windows will warn on first run.

## Privacy

The application talks to arena.ai when you use it, and to the hosts you point it
at (an MCP server, a model you configured, the arena.ai page itself). It does
not send anything anywhere else, and there is no telemetry. Chat history, keys
and settings stay on this machine, under the configuration folder the app shows
in Settings.
