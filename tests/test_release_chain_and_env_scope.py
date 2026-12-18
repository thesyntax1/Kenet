"""The two hardening rules added after the malware question.

1. The updater never replaces itself with bytes it cannot attribute: with no
   pinned release key, one-click updating is refused and the user is sent to the
   release page instead of being fed an unverifiable binary.
2. An MCP server, which is third-party code from npm or PyPI, does not inherit
   the credentials that sit in the app's environment. What it needs goes into
   its own "env" block.
"""

import base64
import re
from pathlib import Path

import pytest

from arena import signed_release, updater
from arena.tools import mcp

ROOT = Path(__file__).resolve().parents[1]


# ---------- 1. no key pinned means no self-replacement ----------

def test_signature_state_reflects_the_pinned_key(monkeypatch):
    monkeypatch.setattr(updater, "RELEASE_PUBKEY", "")
    assert updater.signature_state() == "manual"
    monkeypatch.setattr(updater, "RELEASE_PUBKEY", "AAAA")
    assert updater.signature_state() == "verified"


def test_one_click_update_is_refused_without_a_pinned_key(monkeypatch, tmp_path):
    monkeypatch.setattr(updater, "RELEASE_PUBKEY", "")
    monkeypatch.setattr(updater, "REQUIRE_SIGNATURE", True)
    monkeypatch.setattr(updater.sys, "frozen", True, raising=False)
    monkeypatch.setattr(updater, "UPDATES_DIR", tmp_path / "up")
    started = []
    monkeypatch.setattr(updater.threading, "Thread", lambda **kw: started.append(kw))

    result = updater.start_download(
        {"asset_url": "https://example.invalid/exe", "latest": "9.9.9"},
        {"assets": []},
    )

    assert result["ok"] is False and result["state"] == "manual"
    assert updater.RELEASES_URL in result["error"]
    assert started == [], "nothing may be downloaded when the result cannot be attributed"
    assert not (tmp_path / "up").exists()


def test_a_direct_download_call_also_fails_closed(monkeypatch, tmp_path):
    exe = b"MZ" + b"\x20" * 1_100_000

    class Stream:
        status = 200
        content_length = len(exe)

        def iter_chunks(self, size):
            yield exe

        def close(self):
            pass

    monkeypatch.setattr(updater, "RELEASE_PUBKEY", "")
    monkeypatch.setattr(updater, "REQUIRE_SIGNATURE", True)
    monkeypatch.setattr(updater, "_open_stream", lambda url, timeout=0: Stream())
    monkeypatch.setattr(updater.sys, "platform", "win32", raising=False)
    monkeypatch.setattr(updater, "_job", {})
    monkeypatch.setattr(updater, "UPDATES_DIR", tmp_path / "up")
    dest = tmp_path / "up" / "new.exe"

    updater._download("https://example.invalid/Arena-Desktop.exe", dest, "", "9.9.9", expected=len(exe))

    status = updater.status()
    assert status["state"] == "error" and "signature" in status["error"].lower()
    assert not dest.exists() and not dest.with_suffix(".part").exists()


def test_the_pinned_key_is_a_valid_ed25519_public_key():
    key = updater.RELEASE_PUBKEY.strip()
    if not key:
        pytest.skip("no release key pinned yet - see docs/RELEASE_SIGNING.md")
    assert len(base64.b64decode(key, validate=True)) == 32


def test_pinning_a_key_closes_the_manual_gap(monkeypatch):
    """With a key pinned the gate opens, and only a signed file gets through."""
    pub, sec = signed_release.generate_keypair(bytes(range(32)))
    exe = b"MZ" + b"\x20" * 1_100_000
    monkeypatch.setattr(updater, "RELEASE_PUBKEY", base64.b64encode(pub).decode())
    assert updater.signature_state() == "verified"
    assert signed_release.verify(exe, signed_release.sign(exe, sec), pub)


# ---------- the build either signs or says so ----------

def test_the_windows_build_signs_and_checks_the_pinned_key():
    text = (ROOT / ".github" / "workflows" / "desktop-build.yml").read_text(encoding="utf-8")
    assert "scripts/sign_release.py sign" in text
    assert "scripts/check_release_signature.py" in text
    assert "Arena-Desktop.exe.sig" in text
    assert "secrets.RELEASE_SIGNING_KEY" in text
    # A tagged release without a key must stop the build, not ship unsigned.
    assert re.search(r"refs/tags/\*[\s\S]{0,200}throw", text)


def test_the_signature_checker_tells_unsigned_from_invalid(tmp_path, monkeypatch):
    import subprocess
    import sys

    exe = tmp_path / "Arena-Desktop.exe"
    exe.write_bytes(b"MZ" + b"\x00" * 2048)
    script = str(ROOT / "scripts" / "check_release_signature.py")

    unsigned = subprocess.run([sys.executable, script, str(exe)], capture_output=True, text=True)
    assert unsigned.returncode == 2, unsigned.stdout

    pub, sec = signed_release.generate_keypair(bytes(range(32)))
    (tmp_path / "Arena-Desktop.exe.sig").write_text(
        base64.b64encode(signed_release.sign(exe.read_bytes(), sec)).decode() + "\n", encoding="ascii")

    tampered = tmp_path / "tampered.exe"
    tampered.write_bytes(b"MZ" + b"\x00" * 2048 + b"x")
    (tmp_path / "tampered.exe.sig").write_text((tmp_path / "Arena-Desktop.exe.sig").read_text())
    bad = subprocess.run([sys.executable, script, str(tampered)], capture_output=True, text=True)
    assert bad.returncode == 1, bad.stdout


# ---------- 2. MCP children do not inherit credentials ----------

def test_inherited_env_drops_credentials_and_keeps_the_rest():
    source = {
        "PATH": "/usr/bin",
        "SystemRoot": r"C:\Windows",
        "HOME": "/home/u",
        "GITHUB_TOKEN": "ghp_secret",
        "OPENAI_API_KEY": "sk-secret",
        "AWS_SECRET_ACCESS_KEY": "aws-secret",
        "DB_PASSWORD": "hunter2",
        "NPM_CONFIG_TOKEN": "npm-secret",
        "SSH_AUTH_SOCK": "/tmp/agent.sock",
        "XDG_SESSION_TYPE": "wayland",
    }
    kept = mcp.inherited_env(source)

    assert kept == {"PATH": "/usr/bin", "SystemRoot": r"C:\Windows", "HOME": "/home/u"}
    for leaked in ("ghp_secret", "sk-secret", "aws-secret", "hunter2", "npm-secret"):
        assert leaked not in str(kept)


def test_a_server_gets_exactly_what_its_own_env_block_lists(monkeypatch):
    monkeypatch.setenv("GITHUB_TOKEN", "ghp_secret")
    """An env block is the opt-in: the user named the variable, so it is passed."""
    client = mcp.McpStdioClient(["node", "server.js"], env={"GITHUB_TOKEN": "explicit"})
    assert client.env["GITHUB_TOKEN"] == "explicit"


def test_without_an_env_block_the_token_never_reaches_the_child(monkeypatch):
    monkeypatch.setenv("GITHUB_TOKEN", "ghp_secret")
    client = mcp.McpStdioClient(["node", "server.js"])
    assert "GITHUB_TOKEN" not in client.env
    assert client.env.get("PATH") == mcp.inherited_env().get("PATH")


def test_the_real_environment_is_filtered_too(monkeypatch):
    monkeypatch.setenv("SOME_TEST_TOKEN", "t0ken")
    monkeypatch.setenv("SOME_TEST_PLAIN", "visible")
    env = mcp.inherited_env()
    assert "SOME_TEST_TOKEN" not in env
    assert env["SOME_TEST_PLAIN"] == "visible"
