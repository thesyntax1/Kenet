"""Cookies never land on disk in plain text.

accounts.json used to fall back to the raw cookie when DPAPI failed, which put a
live session token in a readable file. The contract now: if protection fails the
account is still remembered, but without a session - the user signs in again.
"""

import json

import arena.crypto as crypto
import arena.web.app as web


def _store():
    return json.loads(web.ACCOUNTS_FILE.read_text(encoding="utf-8"))


def _wipe():
    web.ACCOUNTS_FILE.unlink(missing_ok=True)


def test_a_cookie_that_cannot_be_protected_is_not_written(monkeypatch):
    _wipe()

    def boom(_data):
        raise OSError("CryptProtectData failed")

    monkeypatch.setattr(crypto, "encrypt", boom)
    account_id = web._register_account({"email": "someone@example.com"}, "session=SECRET-TOKEN")
    assert account_id

    raw = web.ACCOUNTS_FILE.read_text(encoding="utf-8")
    assert "SECRET-TOKEN" not in raw, "the session token must never reach the file"
    record = _store()["accounts"][0]
    assert record["cookie"] == ""
    assert record["cookie_persisted"] is False
    assert record["email"] == "someone@example.com"


def test_a_rotated_cookie_is_not_downgraded_to_plain_text(monkeypatch):
    _wipe()
    web._register_account({"email": "someone@example.com"}, "session=FIRST")
    before = _store()["accounts"][0]["cookie"]

    def boom(_data):
        raise OSError("CryptProtectData failed")

    monkeypatch.setattr(crypto, "encrypt", boom)
    web._sync_current_account_cookie("session=ROTATED")

    raw = web.ACCOUNTS_FILE.read_text(encoding="utf-8")
    assert "ROTATED" not in raw
    record = _store()["accounts"][0]
    assert record["cookie_persisted"] is False
    assert record["cookie"] == "", "a failed rotation leaves no session, not a plaintext one"
    assert before  # the earlier protected value existed


def test_a_working_protection_still_persists_the_session(monkeypatch):
    _wipe()
    monkeypatch.setattr(crypto, "encrypt", lambda data: b"enc:" + data)
    monkeypatch.setattr(crypto, "decrypt", lambda data: data[4:] if data.startswith(b"enc:") else data)
    web._register_account({"email": "someone@example.com"}, "session=KEEP")
    record = _store()["accounts"][0]
    assert record["cookie_persisted"] is True
    assert record["cookie"].startswith("enc:")
    assert web.crypto.decrypt(record["cookie"].encode("ascii")).decode() == "session=KEEP"
