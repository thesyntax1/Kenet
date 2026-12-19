"""The weekly chat backup and the restore path.

A backup nobody can restore is decoration, so both halves are tested: the module
that decides when to write one, and the routes that let the user see, restore and
configure it.
"""
import json
import time
import zipfile
from pathlib import Path

import pytest

from arena import chat_backup
from arena.web import app as web

CHAT_A = "11111111-1111-7111-8111-111111111111"
CHAT_B = "22222222-2222-7222-8222-222222222222"


def _chat(chats, chat_id, title="Selam"):
    folder = chats / chat_id
    folder.mkdir(parents=True, exist_ok=True)
    (folder / "chat.json").write_text(json.dumps(
        {"id": chat_id, "title": title, "messages": [{"role": "user", "text": "x"}]}),
        encoding="utf-8")


# ---------------- the module ----------------

def test_first_run_is_due_and_a_fresh_backup_is_not(tmp_path):
    chats = tmp_path / "chats"
    backups = tmp_path / "backups"
    _chat(chats, CHAT_A)
    assert chat_backup.is_due(backups, 7) is True
    written = chat_backup.create_backup(chats, backups, keep=3)
    assert written and written.exists()
    assert chat_backup.is_due(backups, 7) is False


def test_a_week_old_backup_is_due_again(tmp_path):
    folder = tmp_path / "backups"
    folder.mkdir()
    old = folder / chat_backup.backup_name("2026-12-01")
    old.write_bytes(b"PK")
    eight_days = 8 * 86400
    import os
    os.utime(old, (time.time() - eight_days, time.time() - eight_days))
    assert chat_backup.is_due(folder, 7) is True


def test_only_the_newest_few_are_kept(tmp_path):
    chats = tmp_path / "chats"
    backups = tmp_path / "backups"
    _chat(chats, CHAT_A)
    for day in ("2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04"):
        chat_backup.create_backup(chats, backups, keep=3, stamp=day)
        time.sleep(0.05)
    names = [item["name"] for item in chat_backup.list_backups(backups)]
    assert len(names) == 3
    assert "arena-chats-2026-12-01.zip" not in names, "the oldest goes first"


def test_no_chats_means_no_file(tmp_path):
    chats = tmp_path / "chats"
    chats.mkdir()
    assert chat_backup.create_backup(chats, tmp_path / "backups") is None
    assert not (tmp_path / "backups" / "x").exists()


def test_a_backup_carries_a_manifest_and_every_chat(tmp_path):
    chats = tmp_path / "chats"
    _chat(chats, CHAT_A)
    _chat(chats, CHAT_B)
    path = chat_backup.create_backup(chats, tmp_path / "backups")
    names = zipfile.ZipFile(path).namelist()
    assert f"{CHAT_A}/chat.json" in names and f"{CHAT_B}/chat.json" in names
    manifest = json.loads(zipfile.ZipFile(path).read("backup.json"))
    assert manifest["kind"] == "chat-backup" and manifest["chats"] == 2


# ---------------- the routes ----------------

@pytest.fixture()
def env(tmp_path, monkeypatch):
    chats = tmp_path / "chats"
    chats.mkdir()
    cfg = {"chat_backup": {"enabled": True, "keep": 3}}
    monkeypatch.setattr(web, "CHATS_DIR", chats)
    monkeypatch.setattr(web, "load_config", lambda: dict(cfg))
    monkeypatch.setattr(web, "save_config", lambda new: cfg.update(new))
    return web.app.test_client(), chats, tmp_path / "backups"


def test_the_status_route_explains_itself(env):
    client, chats, backups = env
    _chat(chats, CHAT_A)
    payload = client.get("/api/chats/backups").get_json()
    assert payload["enabled"] is True and payload["due"] is True
    assert payload["items"] == [] and payload["age_seconds"] is None


def test_creating_a_backup_and_restoring_it(env):
    client, chats, backups = env
    _chat(chats, CHAT_A, title="original")
    created = client.post("/api/chats/backups/create", json={}).get_json()
    assert created["ok"] and created["name"].startswith("arena-chats-")
    assert len(created["items"]) == 1

    # Lose the chat, then restore it from the backup.
    import shutil
    shutil.rmtree(chats / CHAT_A)
    result = client.post(f"/api/chats/backups/{created['name']}/restore", json={}).get_json()
    assert result["added"] == [CHAT_A]
    saved = json.loads((chats / CHAT_A / "chat.json").read_text(encoding="utf-8"))
    assert saved["title"] == "original"


def test_restore_keeps_a_chat_that_still_exists(env):
    client, chats, backups = env
    _chat(chats, CHAT_A, title="original")
    name = client.post("/api/chats/backups/create", json={}).get_json()["name"]
    _chat(chats, CHAT_A, title="edited after the backup")
    result = client.post(f"/api/chats/backups/{name}/restore", json={}).get_json()
    assert result["skipped"] == [CHAT_A]
    kept = json.loads((chats / CHAT_A / "chat.json").read_text(encoding="utf-8"))
    assert kept["title"] == "edited after the backup"


def test_restore_never_leaves_the_backup_folder(env):
    client, chats, backups = env
    # Werkzeug refuses an encoded slash outright; either way nothing is read
    # from outside the folder and no file outside it is written.
    resp = client.post("/api/chats/backups/..%2F..%2Fetc%2Fpasswd/restore", json={})
    assert resp.status_code in (400, 404, 405)
    assert not (chats.parent.parent / "etc").exists()


def test_creating_a_backup_without_chats_says_so(env):
    client, chats, backups = env
    resp = client.post("/api/chats/backups/create", json={})
    assert resp.status_code == 404
    assert "no local chats" in resp.get_json()["error"].lower()


def test_the_interval_setting_is_clamped(env):
    client, _chats, _backups = env
    client.post("/api/chats/backups/config", json={"every_days": 0, "keep": 99})
    status = client.get("/api/chats/backups").get_json()
    assert status["every_days"] == 1, "zero days would back up on every tick"
    assert status["keep"] == 20, "and twenty copies is already generous"


def test_a_name_that_is_not_a_backup_is_refused(env):
    client, _chats, _backups = env
    resp = client.post("/api/chats/backups/notes.zip/restore", json={})
    assert resp.status_code == 400
    assert "not a backup name" in resp.get_json()["error"]


def test_a_damaged_backup_file_is_reported(env):
    client, chats, backups = env
    backups.mkdir(parents=True, exist_ok=True)
    (backups / "arena-chats-2026-12-01.zip").write_bytes(b"not a zip")
    resp = client.post("/api/chats/backups/arena-chats-2026-12-01.zip/restore", json={})
    assert resp.status_code == 400
    assert "damaged" in resp.get_json()["error"]


# ---------------- the panel ----------------

def test_the_settings_panel_shows_backup_state_and_actions():
    root = Path(__file__).resolve().parents[1]
    settings = (root / "arena/web/static/js/12-settings.js").read_text(encoding="utf-8")
    data = (root / "arena/web/static/js/06-data.js").read_text(encoding="utf-8")
    api = (root / "arena/web/static/js/02-api.js").read_text(encoding="utf-8")
    assert "Back up now" in settings and "Restore a backup" in settings
    assert "describeChatBackups" in settings and "describeChatBackups" in data
    for method in ("getChatBackups", "createChatBackup", "restoreChatBackup", "setChatBackupConfig"):
        assert method in api, method


def test_the_restore_dialog_asks_before_replacing():
    data = (Path(__file__).resolve().parents[1] / "arena/web/static/js/06-data.js").read_text(encoding="utf-8")
    assert "Restore this backup?" in data
    assert "Keep existing" in data and "Replace" in data
