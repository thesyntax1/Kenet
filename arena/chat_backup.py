"""Automatic chat backups.

Chats live only on this machine, so the app keeps its own copies: a zip of the
chat store, written at most once a week, with a small retention window. The
module is pure enough to test without Flask or a running server.
"""
from __future__ import annotations

import json
import time
import zipfile
from pathlib import Path
from typing import Dict, List, Optional

BACKUP_PREFIX = "arena-chats-"
BACKUP_SUFFIX = ".zip"
DEFAULT_EVERY_DAYS = 7
DEFAULT_KEEP = 3


def backup_name(stamp: Optional[str] = None) -> str:
    when = stamp or time.strftime("%Y-%m-%d")
    return f"{BACKUP_PREFIX}{when}{BACKUP_SUFFIX}"


def list_backups(folder: Path) -> List[Dict[str, object]]:
    """Newest first: name, size in bytes, and the ISO-ish timestamp of writing."""
    found: List[Dict[str, object]] = []
    if not folder.exists():
        return found
    for path in folder.glob(f"{BACKUP_PREFIX}*{BACKUP_SUFFIX}"):
        try:
            stat = path.stat()
        except OSError:
            continue
        found.append({"name": path.name, "bytes": stat.st_size, "written": int(stat.st_mtime)})
    # Names carry the date, so they break ties when two backups land in the
    # same second (a fast test, or a manual run right after the weekly one).
    found.sort(key=lambda item: (item["written"], str(item["name"])), reverse=True)
    return found


def newest_age_seconds(folder: Path) -> Optional[float]:
    backups = list_backups(folder)
    if not backups:
        return None
    return max(0.0, time.time() - float(backups[0]["written"]))


def is_due(folder: Path, every_days: int = DEFAULT_EVERY_DAYS) -> bool:
    age = newest_age_seconds(folder)
    if age is None:
        return True
    return age >= max(1, int(every_days)) * 86400


def create_backup(chats_dir: Path, folder: Path, keep: int = DEFAULT_KEEP,
                  stamp: Optional[str] = None) -> Optional[Path]:
    """Write one zip of every chat.json. Returns the path, or None when there is
    nothing to back up. Old backups beyond `keep` are pruned afterwards."""
    if not chats_dir.exists():
        return None
    chats = sorted(p for p in chats_dir.iterdir() if (p / "chat.json").is_file())
    if not chats:
        return None
    folder.mkdir(parents=True, exist_ok=True)
    target = folder / backup_name(stamp)
    tmp = target.with_suffix(".part")
    with zipfile.ZipFile(tmp, "w", zipfile.ZIP_DEFLATED) as bundle:
        for chat in chats:
            bundle.write(chat / "chat.json", f"{chat.name}/chat.json")
        # A tiny manifest makes a backup self-describing without opening a chat.
        bundle.writestr("backup.json", json.dumps({
            "app": "Arena Desktop",
            "kind": "chat-backup",
            "chats": len(chats),
            "created": int(time.time()),
        }))
    tmp.replace(target)
    prune(folder, keep=keep)
    return target


def prune(folder: Path, keep: int = DEFAULT_KEEP) -> List[str]:
    """Keep the newest `keep` backups and delete the rest. Returns removed names."""
    removed: List[str] = []
    for item in list_backups(folder)[max(1, int(keep)):]:
        try:
            (folder / str(item["name"])).unlink()
            removed.append(str(item["name"]))
        except OSError:
            continue
    return removed


def ensure_backup(chats_dir: Path, folder: Path, every_days: int = DEFAULT_EVERY_DAYS,
                  keep: int = DEFAULT_KEEP) -> Optional[Path]:
    """The one call the app makes on start and once a day."""
    if not is_due(folder, every_days):
        return None
    return create_backup(chats_dir, folder, keep=keep)
