"""Search must work in Turkish, on both sides of the wire.

Before this, an English lowercase left "İ" as two code points and turned "I"
into a plain i: typing "istanbul" found neither "İstanbul" nor "ISTANBUL" in
the chat list or in message search results.
"""
import json
from pathlib import Path

import pytest

from arena.searchfold import fold
from arena.web import app as web

# _validate_chat_id only accepts real UUIDs, so fake short ids load nothing.
CHAT_A = "11111111-1111-7111-8111-111111111111"
CHAT_B = "22222222-2222-7222-8222-222222222222"

ROOT = Path(__file__).resolve().parents[1]


@pytest.mark.parametrize("original, folded", [
    ("İstanbul", "istanbul"),
    ("ISTANBUL", "istanbul"),
    ("Istanbul", "istanbul"),
    ("Fıstık", "fistik"),
    ("Kadıköy", "kadiköy"),
])
def test_turkish_letters_fold_onto_i(original, folded):
    assert fold(original) == folded


def test_folding_keeps_the_length_so_offsets_still_slice_the_original():
    for text in ("İstanbul'da yağmur", "IŞIK", "Fıstık ezmesi"):
        assert len(fold(text)) == len(text)


def test_typing_lowercase_i_finds_every_spelling():
    for haystack in ("İstanbul", "ISTANBUL", "Istanbul", "istanbul"):
        assert "i" in fold(haystack)


def _chat(tmp_path, chat_id, title, text):
    folder = tmp_path / chat_id
    folder.mkdir(parents=True, exist_ok=True)
    (folder / "chat.json").write_text(json.dumps({
        "id": chat_id, "title": title,
        "messages": [{"role": "user", "text": text}],
    }), encoding="utf-8")


def test_message_search_finds_turkish_capital_i(tmp_path, monkeypatch):
    chats = tmp_path / "chats"
    chats.mkdir()
    _chat(chats, CHAT_A, "Kadıköy notları", "İSTANBUL'a gidiyoruz, Fıstık da gelsin")
    monkeypatch.setattr(web, "CHATS_DIR", chats)
    monkeypatch.setattr(web, "_accounts_load", lambda: {})  # one ownerless chat

    hits = web.app.test_client().get("/api/search?q=istanbul").get_json()
    assert [h["chat_id"] for h in hits] == [CHAT_A]
    # The snippet quotes the original text, not the folded copy.
    assert "İSTANBUL" in hits[0]["snippet"]


def test_message_search_handles_dotless_i_typed_as_i(tmp_path, monkeypatch):
    chats = tmp_path / "chats"
    chats.mkdir()
    _chat(chats, CHAT_B, "Alışveriş", "Fıstık ezmesi aldım")
    monkeypatch.setattr(web, "CHATS_DIR", chats)
    monkeypatch.setattr(web, "_accounts_load", lambda: {})

    hits = web.app.test_client().get("/api/search?q=fistik").get_json()
    assert [h["chat_id"] for h in hits] == [CHAT_B]


def test_every_search_box_in_the_ui_uses_the_shared_fold():
    """One helper, or the next box someone adds brings the bug back."""
    offenders = []
    for path in sorted((ROOT / "arena/web/static/js").glob("*.js")):
        text = path.read_text(encoding="utf-8")
        if "toLocaleLowerCase('en')" in text:
            offenders.append(path.name)
    assert offenders == [], f"still folding English-only in {offenders}"
    core = (ROOT / "arena/web/static/js/01-core.js").read_text(encoding="utf-8")
    assert "function foldText(" in core
