"""Local API rate limiting.

The app is single-user and already needs the per-launch token, so the limit is
not about other people: it keeps a stuck page, a runaway script or a bug in this
codebase from hammering the backend without bound. These tests pin the contract:
over budget answers 429 with Retry-After, a fresh window restores service, and
reads and writes are counted in separate buckets.
"""

import arena.web.app as web


def _reset():
    web._RATE_STATE.clear()


def test_over_budget_answers_429_with_retry_after(monkeypatch):
    _reset()
    monkeypatch.setitem(web._RATE_LIMITS, "default", 3)
    client = web.app.test_client()

    codes = [client.get("/api/chats").status_code for _ in range(3)]
    assert codes == [200, 200, 200]

    blocked = client.get("/api/chats")
    assert blocked.status_code == 429
    assert int(blocked.headers["Retry-After"]) >= 1
    assert "Too many requests" in blocked.get_json()["error"]


def test_a_new_window_restores_service(monkeypatch):
    _reset()
    monkeypatch.setitem(web._RATE_LIMITS, "default", 1)
    monkeypatch.setattr(web._wallclock, "monotonic", lambda: 1000.0)
    client = web.app.test_client()
    assert client.get("/api/chats").status_code == 200
    assert client.get("/api/chats").status_code == 429

    # Same clock + 10 s: the window has rolled over.
    monkeypatch.setattr(web._wallclock, "monotonic", lambda: 1010.5)
    assert client.get("/api/chats").status_code == 200


def test_writes_and_reads_use_separate_budgets(monkeypatch):
    _reset()
    monkeypatch.setitem(web._RATE_LIMITS, "default", 2)
    monkeypatch.setitem(web._RATE_LIMITS, "expensive", 2)
    client = web.app.test_client()

    for _ in range(2):
        assert client.get("/api/chats").status_code == 200
    assert client.get("/api/chats").status_code == 429

    # The cheap bucket being exhausted must not lock the user out of writes.
    assert client.post("/api/terminal", json={"cmd": "echo hi"}).status_code != 429


def test_the_limiter_never_answers_429_at_normal_rates(monkeypatch):
    """A realistic burst of page loads stays well under the shipped budgets."""
    _reset()
    client = web.app.test_client()
    for _ in range(40):
        assert client.get("/api/chats").status_code == 200
    for _ in range(10):
        assert client.get("/api/engine").status_code == 200
