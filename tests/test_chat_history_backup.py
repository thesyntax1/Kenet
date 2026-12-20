"""Backing up the local chat history.

Chats exist only on this machine, so a reinstall used to lose them silently.
The zip is deliberately dull: one chat.json per conversation, nothing else, and
an import that merges instead of replacing.
"""
import io
import json
import zipfile
from pathlib import Path

import pytest

from arena.web import app as web

ROOT = Path(__file__).resolve().parents[1]
CHAT_A = "11111111-1111-7111-8111-111111111111"
CHAT_B = "22222222-2222-7222-8222-222222222222"


@pytest.fixture()
def env(tmp_path, monkeypatch):
    chats = tmp_path / "chats"
    chats.mkdir()
    monkeypatch.setattr(web, "CHATS_DIR", chats)
    return web.app.test_client(), chats


def _chat(chats, chat_id, title="Selam", text="merhaba"):
    folder = chats / chat_id
    folder.mkdir(parents=True, exist_ok=True)
    (folder / "chat.json").write_text(json.dumps(
        {"id": chat_id, "title": title, "messages": [{"role": "user", "text": text}]},
        ensure_ascii=False), encoding="utf-8")


def _zip_upload(data, name="chats.zip"):
    return {"file": (io.BytesIO(data), name)}


def test_usage_counts_chats_and_bytes(env):
    client, chats = env
    _chat(chats, CHAT_A)
    usage = client.get("/api/chats/usage").get_json()
    assert usage["chats"] == 1 and usage["bytes"] > 0


def test_export_contains_one_json_per_chat(env):
    client, chats = env
    _chat(chats, CHAT_A)
    _chat(chats, CHAT_B, title="Kanka")
    resp = client.get("/api/chats/export.zip")
    assert resp.status_code == 200 and resp.headers["X-Chat-Count"] == "2"
    names = zipfile.ZipFile(io.BytesIO(resp.data)).namelist()
    assert sorted(names) == sorted([f"{CHAT_A}/chat.json", f"{CHAT_B}/chat.json"])


def test_export_with_no_chats_says_so(env):
    client, _chats = env
    resp = client.get("/api/chats/export.zip")
    assert resp.status_code == 404
    assert "no local chats" in resp.get_json()["error"].lower()


def test_import_merges_and_keeps_existing_chats(env):
    client, chats = env
    _chat(chats, CHAT_A, text="original")
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w") as bundle:
        bundle.writestr(f"{CHAT_A}/chat.json", json.dumps({"id": CHAT_A, "messages": [], "title": "from backup"}))
        bundle.writestr(f"{CHAT_B}/chat.json", json.dumps({"id": CHAT_B, "messages": [], "title": "new"}))
    result = client.post("/api/chats/import", data=_zip_upload(buffer.getvalue()),
                         content_type="multipart/form-data").get_json()
    assert result["added"] == [CHAT_B]
    assert result["skipped"] == [CHAT_A]
    kept = json.loads((chats / CHAT_A / "chat.json").read_text(encoding="utf-8"))
    assert kept["messages"][0]["text"] == "original", "the existing chat is untouched"


def test_import_can_replace_when_asked(env):
    client, chats = env
    _chat(chats, CHAT_A, text="original")
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w") as bundle:
        bundle.writestr(f"{CHAT_A}/chat.json", json.dumps({"id": CHAT_A, "messages": [], "title": "replaced"}))
    client.post("/api/chats/import", data={**_zip_upload(buffer.getvalue()), "overwrite": "1"},
                content_type="multipart/form-data")
    saved = json.loads((chats / CHAT_A / "chat.json").read_text(encoding="utf-8"))
    assert saved["title"] == "replaced"


def test_import_refuses_paths_that_escape_the_chats_folder(env):
    client, chats = env
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w") as bundle:
        bundle.writestr("../../evil/chat.json", json.dumps({"messages": []}))
        bundle.writestr("not-a-uuid/chat.json", json.dumps({"messages": []}))
    result = client.post("/api/chats/import", data=_zip_upload(buffer.getvalue()),
                         content_type="multipart/form-data").get_json()
    assert result["added"] == []
    assert len(result["invalid"]) == 2
    assert not (chats.parent.parent / "evil").exists()


def test_import_refuses_a_file_that_is_not_a_zip(env):
    client, _chats = env
    resp = client.post("/api/chats/import", data=_zip_upload(b"definitely not a zip"),
                       content_type="multipart/form-data")
    assert resp.status_code == 400
    assert "not a zip" in resp.get_json()["error"]


def test_import_needs_a_multipart_upload(env):
    """A JSON POST must not be able to pretend to be a backup."""
    client, _chats = env
    assert client.post("/api/chats/import", json={}).status_code == 415


def test_the_settings_panel_offers_both_directions():
    settings = (ROOT / "arena/web/static/js/12-settings.js").read_text(encoding="utf-8")
    api = (ROOT / "arena/web/static/js/02-api.js").read_text(encoding="utf-8")
    assert "Export chats" in settings and "Import chats" in settings
    assert "describeChatUsage" in settings
    assert "getChatUsage" in api and "downloadChatsZip" in api and "importChatsZip" in api
