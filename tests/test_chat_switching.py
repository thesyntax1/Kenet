"""Switching between chats must be exact, not approximately exact.

Three things went wrong between chats:

* ``/api/history`` answered with whatever chat the server had loaded last, so a
  refresh or an automation finishing at the wrong moment could put another
  chat's transcript on screen;
* deleting a chat while its reply was running stopped nothing, and the reply's
  final save recreated the chat a minute later (it reappeared in the sidebar);
* (front end) opening a chat inherited the previous chat's Agent backend and
  going to the home page threw the draft away -- covered by the bundle tests
  and the build, not here.

These tests drive the routes the UI calls, in the order it calls them.
"""

import pytest

from arena.web import app as web_app


# Ids no other test uses: deleting a chat is remembered for the whole
# session (that is the fix), and test_core's fixtures reuse fixed ids.
CHAT_A = "d1d1d1d1-d1d1-7d1d-8d1d-d1d1d1d1d1d1"
CHAT_B = "e2e2e2e2-e2e2-7e2e-8e2e-e2e2e2e2e2e2"


@pytest.fixture()
def app_ctx(tmp_path, monkeypatch):
    monkeypatch.setattr(web_app, "CHATS_DIR", tmp_path / "chats")
    monkeypatch.setattr(web_app, "_current_chat_id", None)
    monkeypatch.setattr(web_app, "_conversation_history", [])
    (tmp_path / "chats").mkdir(parents=True, exist_ok=True)
    return web_app, web_app.app.test_client()


def _save(app_mod, chat_id, text, **extra):
    app_mod._save_chat(chat_id, title=text, mode="direct", modality="text",
                       model_a="m1", parent_id=None,
                       messages=[{"role": "user", "text": text},
                                 {"role": "assistant", "text": f"reply to {text}"}],
                       **extra)


def test_history_is_about_the_chat_that_was_asked_for(app_ctx):
    app_mod, client = app_ctx
    _save(app_mod, CHAT_A, "alpha")
    _save(app_mod, CHAT_B, "bravo")

    # The window opens A, then B, the way the sidebar does.
    assert client.get(f"/api/chats/{CHAT_A}").status_code == 200
    assert client.get(f"/api/chats/{CHAT_B}").status_code == 200

    # A late request for A must still describe A, not what was opened after it.
    history_a = client.get(f"/api/history?chat_id={CHAT_A}").get_json()
    assert [m["text"] for m in history_a] == ["alpha", "reply to alpha"]

    history_b = client.get(f"/api/history?chat_id={CHAT_B}").get_json()
    assert [m["text"] for m in history_b] == ["bravo", "reply to bravo"]

    # The open chat keeps answering from the live copy (the file lags while a
    # reply streams), so a request without an id keeps its old meaning.
    assert [m["text"] for m in client.get("/api/history").get_json()] == ["bravo", "reply to bravo"]


def test_the_live_copy_of_the_open_chat_is_not_replaced_by_the_file(app_ctx):
    app_mod, client = app_ctx
    _save(app_mod, CHAT_A, "alpha")
    client.get(f"/api/chats/{CHAT_A}")          # open it: the server loads it
    live = [{"role": "user", "text": "streaming now"}]
    app_mod._conversation_history = live         # a reply is mid-flight

    assert client.get(f"/api/history?chat_id={CHAT_A}").get_json() == live


def test_history_of_a_chat_that_is_gone_says_so(app_ctx):
    _app_mod, client = app_ctx
    res = client.get("/api/history?chat_id=f3f3f3f3-f3f3-7f3f-8f3f-f3f3f3f3f3f3")
    assert res.status_code == 404
    assert res.get_json()["code"] == "not_found"


def test_deleting_a_chat_that_is_replying_stops_it_for_good(app_ctx, monkeypatch):
    app_mod, client = app_ctx
    _save(app_mod, CHAT_A, "alpha")
    monkeypatch.setattr(app_mod, "_signed_in_somewhere", lambda client: False)
    app_mod._generation_started(CHAT_A)
    try:
        result = client.post(f"/api/chats/{CHAT_A}/delete").get_json()
        assert result["ok"] is True
        assert result["stopped"] is True
        assert app_mod._chat_stop_event(CHAT_A).is_set()

        # The reply's last save arrives after the delete: it must not
        # resurrect the chat in the sidebar.
        _save(app_mod, CHAT_A, "alpha")
        assert app_mod._load_chat(CHAT_A) is None
        assert not (app_mod.CHATS_DIR / CHAT_A).exists()
    finally:
        app_mod._generation_finished(CHAT_A)

    # Once that reply is over the id is free again: a restored backup (or a
    # later chat) that reuses it is not silently dropped.
    _save(app_mod, CHAT_A, "restored")
    assert app_mod._load_chat(CHAT_A) is not None
    app_mod._delete_chat(CHAT_A)


def test_deleting_an_idle_chat_does_not_touch_stop(app_ctx, monkeypatch):
    app_mod, client = app_ctx
    _save(app_mod, CHAT_B, "bravo")
    monkeypatch.setattr(app_mod, "_signed_in_somewhere", lambda client: False)
    result = client.post(f"/api/chats/{CHAT_B}/delete").get_json()
    assert result["ok"] is True and result["stopped"] is False
    assert not app_mod._chat_stop_event(CHAT_B).is_set()
