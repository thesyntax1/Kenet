"""The window, not just the server, must treat chats as separate things.

These are source-level checks on the hand-written parts (the bundle is
generated from them): each assertion caught a real cross-chat leak.

* the transcript request named no chat, so a late answer could describe
  another conversation;
* opening a chat inherited the previous chat's Agent backend, so a follow-up
  could run on this PC instead of on Arena;
* going to the home page refused while a reply was running and threw the
  typed draft away, unlike switching to another chat.
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
JS = ROOT / "arena" / "web" / "static" / "js"
COMPOSER = JS / "09-composer.js"
BOOT = JS / "14-boot.js"
API = JS / "02-api.js"


def _open_chat_body() -> str:
    text = COMPOSER.read_text(encoding="utf-8")
    start = text.index("async function openChat(")
    end = text.index("async function createNewChat(", start)
    return text[start:end]


def test_the_transcript_request_names_the_chat_it_is_for():
    assert "API.getHistory(chatId)" in _open_chat_body()
    assert "chat_id=${encodeURIComponent(chatId)}" in API.read_text(encoding="utf-8")


def test_opening_a_chat_takes_that_chats_agent_not_the_previous_one():
    body = _open_chat_body()
    assert "applyChatAgentKind(chat.agent_backend)" in body
    composer = COMPOSER.read_text(encoding="utf-8")
    start = composer.index("function applyChatAgentKind(")
    helper = composer[start:start + 700]
    assert "savedAgentKind()" in helper, "a chat with no stored backend falls back to the preference"
    assert "'arena'" in helper and "'local'" in helper


def test_going_home_keeps_the_draft_and_does_not_require_stopping():
    boot = BOOT.read_text(encoding="utf-8")
    start = boot.index("case 'home':")
    body = boot[start:boot.index("case 'new-chat':", start)]
    assert "saveComposerDraft()" in body, "the draft of the chat you leave must be kept"
    assert "restoreComposerDraft()" in body, "the home screen has its own draft"
    assert "stashActiveTurns()" in body
    assert "Stop generation before going to the main page" not in body


def test_coming_back_restores_where_you_were_reading():
    assert "restoreChatScroll(chatId)" in _open_chat_body()


def test_an_idle_chat_transcript_comes_from_the_one_read_that_opened_it():
    body = _open_chat_body()
    assert "chat?.raw?.messages" in body, "a second request was a second chance to mismatch"
    assert "normalizeHistory(historyRaw)" in body


def test_the_app_comes_back_to_the_chat_you_were_in():
    composer = COMPOSER.read_text(encoding="utf-8")
    assert "rememberLastChat(chatId);" in _open_chat_body()
    assert "forgetLastChat(chatId);" in composer, "deleting the open chat must forget the pointer"
    boot = BOOT.read_text(encoding="utf-8")
    assert "resumeLastChat()" in boot and "openChat(wanted, { quiet: true })" in boot
    home = boot[boot.index("case 'home':"):]
    home = home[:home.index("case 'new-chat':")]
    assert "rememberLastChat(null)" in home, "leaving for the home page is not 'where you were'"


def test_a_slow_status_answer_cannot_put_the_old_folder_back():
    data = (JS / "06-data.js").read_text(encoding="utf-8")
    start = data.index("async function loadStatus(")
    body = data[start:start + 2200]
    assert "const wsSeq = state.workspaceSeq;" in body
    assert "state.workspaceSeq === wsSeq" in body
    ui = (JS / "11-ui.js").read_text(encoding="utf-8")
    assert "state.workspaceSeq = (state.workspaceSeq || 0) + 1;" in ui
