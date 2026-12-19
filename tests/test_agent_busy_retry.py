"""Arena Agent answers 409 while the previous turn is still settling.

Reported from a real run: the chat showed "Could not send the message to the
agent (HTTP 409)." with no hint about what to do. The reply before it had just
finished, and pressing Send again worked - so the honest handling is one short
retry, then a sentence a person can act on instead of a bare status code.
"""

import pytest

import arena.web.app as web  # the assembled backend: parts share one namespace


def _fake_append(monkeypatch, statuses):
    calls = []

    def append(_client, _address, _payload):
        calls.append(1)
        return (len(calls), statuses[min(len(calls) - 1, len(statuses) - 1)])

    sleeps = []
    monkeypatch.setattr(web, "_native_append", append)
    monkeypatch.setattr(web.time, "sleep", lambda s: sleeps.append(s))
    return calls, sleeps


def test_a_busy_session_is_retried_once(monkeypatch):
    calls, sleeps = _fake_append(monkeypatch, [409, 200])

    status = web._append_retrying_busy(object(), "addr", {"x": 1})

    assert status == 200 and len(calls) == 2
    assert sleeps == [3.0], "one short pause, not a tight loop"


def test_a_second_conflict_is_reported_not_hammered(monkeypatch):
    calls, sleeps = _fake_append(monkeypatch, [409, 409])

    assert web._append_retrying_busy(object(), "addr", {}) == 409
    assert len(calls) == 2 and sleeps == [3.0], "two attempts at most"


def test_a_clean_send_is_not_delayed(monkeypatch):
    calls, sleeps = _fake_append(monkeypatch, [200])

    assert web._append_retrying_busy(object(), "addr", {}) == 200
    assert len(calls) == 1 and sleeps == []


def test_other_errors_keep_their_status(monkeypatch):
    calls, sleeps = _fake_append(monkeypatch, [500])

    assert web._append_retrying_busy(object(), "addr", {}) == 500
    assert len(calls) == 1 and sleeps == []


@pytest.mark.parametrize("expected", [401, 403, 404])
def test_session_errors_are_left_to_the_caller(monkeypatch, expected):
    calls, _sleeps = _fake_append(monkeypatch, [expected])
    assert web._append_retrying_busy(object(), "addr", {}) == expected
    assert len(calls) == 1, "reopening the session is the caller's job, not a blind retry"


def test_the_busy_message_tells_the_user_what_to_do():
    from pathlib import Path

    part = (Path(__file__).resolve().parents[1] / "arena/web/server/arena_agent.py").read_text(encoding="utf-8")
    assert "409" in (web._append_retrying_busy.__doc__ or "")
    assert "still busy on arena.ai" in part
    assert "Could not send the message to the agent (HTTP 409)" not in part, (
        "a bare 409 must be explained to the user, not printed raw"
    )
