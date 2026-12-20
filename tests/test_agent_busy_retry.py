"""Arena Agent answers 409 while the previous turn is still settling.

Reported from a real run: the chat showed "Could not send the message to the
agent (HTTP 409)." with no hint about what to do. The reply before it had just
finished, and pressing Send again worked - so the honest handling is one short
retry, then a sentence a person can act on instead of a bare status code.
"""

import pytest

import arena.web.app as web  # the assembled backend: parts share one namespace


def _fake_append(monkeypatch, statuses):
    """Every send is recorded with its payload, so a stop can be told apart."""
    calls = []
    stops = []

    def append(_client, _address, payload):
        if payload.get("kind") == "stop":
            stops.append(payload)
            return (None, 200)
        calls.append(1)
        return (len(calls), statuses[min(len(calls) - 1, len(statuses) - 1)])

    sleeps = []
    monkeypatch.setattr(web, "_native_append", append)
    monkeypatch.setattr(web.time, "sleep", lambda s: sleeps.append(s))
    return calls, sleeps, stops


def test_a_busy_session_is_retried_once(monkeypatch):
    calls, sleeps, stops = _fake_append(monkeypatch, [409, 200])

    status = web._append_retrying_busy(object(), "addr", {"x": 1})

    assert status == 200 and len(calls) == 2
    assert sleeps == [3.0], "one short pause, not a tight loop"
    assert stops == [], "no stop while one retry is enough"


def test_the_session_is_rearmed_before_the_stop(monkeypatch):
    calls, sleeps, stops = _fake_append(monkeypatch, [409, 409, 409, 200])
    rearmed = []

    status = web._append_retrying_busy(object(), "addr", {}, recover=lambda: rearmed.append(1))

    assert status == 200
    assert rearmed == [1], "the session is reopened before the stop is sent"
    assert len(calls) == 4 and len(stops) == 1
    assert sleeps == [3.0, 0.5, 1.5]


def test_recovery_that_works_skips_the_stop(monkeypatch):
    calls, sleeps, stops = _fake_append(monkeypatch, [409, 409, 200])

    assert web._append_retrying_busy(object(), "addr", {}, recover=lambda: None) == 200
    assert stops == [] and sleeps == [3.0, 0.5]


def test_a_failing_recover_does_not_break_the_send(monkeypatch):
    calls, sleeps, stops = _fake_append(monkeypatch, [409, 409, 200])

    def boom():
        raise RuntimeError("reopen failed")

    assert web._append_retrying_busy(object(), "addr", {}, recover=boom) == 200
    assert len(calls) == 3


def test_a_stuck_session_is_cleared_with_the_stop_message(monkeypatch):
    """The real report: every send answered 409 for minutes, even after waiting.

    A turn had ended without its finish record, so arena.ai kept the session
    flagged as running. Sending the Stop button's message clears that.
    """
    calls, sleeps, stops = _fake_append(monkeypatch, [409, 409, 200])

    assert web._append_retrying_busy(object(), "addr", {}) == 200
    assert len(calls) == 3 and len(stops) == 1
    assert stops[0]["kind"] == "stop"
    assert sleeps == [3.0, 1.5], "no session reopen when the caller offers none"


def test_a_dead_session_gives_up_after_the_stop(monkeypatch):
    calls, sleeps, stops = _fake_append(monkeypatch, [409, 409, 409])

    assert web._append_retrying_busy(object(), "addr", {}) == 409
    assert len(calls) == 3 and len(stops) == 1, "three attempts, one stop, then the user decides"


def test_a_stuck_session_is_renewed_rather_than_left_to_the_user():
    """The turn forks itself: the same chat continues in a fresh session.

    Telling the user to press Fork worked, but it put the work on them; the
    app already knows how to start a session and seed it with a digest.
    """
    from pathlib import Path
    part = (Path(__file__).resolve().parents[1] / "arena/web/server/arena_agent.py").read_text(encoding="utf-8")
    block = part.split("if status == 409:", 1)[1].split("elif status != 200:", 1)[0]
    assert "_native_create_session" in block and "_renewal_seed" in block
    assert block.index("_renewal_seed") < block.index("Fork from here"), (
        "the app renews first; fork advice is only the fallback")
    assert "notice" in block, "the switch is announced in the chat, not done silently"
    assert "Fork from here" in part, "the advice stays as the last resort if renewal fails"


def test_a_clean_send_is_not_delayed(monkeypatch):
    calls, sleeps, stops = _fake_append(monkeypatch, [200])

    assert web._append_retrying_busy(object(), "addr", {}) == 200
    assert len(calls) == 1 and sleeps == [] and stops == []


def test_other_errors_keep_their_status(monkeypatch):
    calls, sleeps, stops = _fake_append(monkeypatch, [500])

    assert web._append_retrying_busy(object(), "addr", {}) == 500
    assert len(calls) == 1 and sleeps == [] and stops == []


@pytest.mark.parametrize("expected", [401, 403, 404])
def test_session_errors_are_left_to_the_caller(monkeypatch, expected):
    calls, _sleeps, stops = _fake_append(monkeypatch, [expected])
    assert web._append_retrying_busy(object(), "addr", {}) == expected
    assert len(calls) == 1, "reopening the session is the caller's job, not a blind retry"
    assert stops == []


def test_the_busy_message_tells_the_user_what_to_do():
    from pathlib import Path

    part = (Path(__file__).resolve().parents[1] / "arena/web/server/arena_agent.py").read_text(encoding="utf-8")
    assert "409" in (web._append_retrying_busy.__doc__ or "")
    assert "still marks this chat's session as busy" in part, "the notice explains why"
    assert "nothing to do" in part, "and says the user has nothing to fix"
    assert "Could not send the message to the agent (HTTP 409)" not in part, (
        "a bare 409 must be explained to the user, not printed raw"
    )
