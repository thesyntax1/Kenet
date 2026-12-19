"""Ctrl+F reaches the find bar that was already in the app.

The transcript search (mark.find-hit, the counter, Enter/Shift+Enter) shipped
earlier but nothing opened it: WebView2 has no built-in page find, so the one
place it was needed had no way in. These tests keep the key bound.
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BOOT = ROOT / "arena/web/static/js/14-boot.js"
RENDER = ROOT / "arena/web/static/js/07-render.js"
THREAD = ROOT / "arena/web/static/js/08-render2.js"


def test_ctrl_f_opens_the_find_bar():
    boot = BOOT.read_text(encoding="utf-8")
    assert "toggleFindBar()" in boot
    assert "key === 'f' && !event.shiftKey" in boot, "plain Ctrl+F must not collide with Shift+F (files)"


def test_escape_closes_the_find_bar_before_anything_else():
    boot = BOOT.read_text(encoding="utf-8")
    mark = boot.index("function handleGlobalKeydown")
    esc = boot.index("document.getElementById('findBar')", mark)
    popover = boot.index("if (activePopover)", mark)
    assert esc < popover, "Escape should dismiss the find bar first"


def test_highlights_are_cleared_when_the_thread_re_renders():
    thread = THREAD.read_text(encoding="utf-8")
    start = thread.index("function renderMessages(")
    body = thread[start:start + 600]
    assert "clearFindHighlights()" in body, "stale marks would point at removed nodes"


def test_the_find_bar_still_counts_and_walks_matches():
    render = RENDER.read_text(encoding="utf-8")
    assert "function runFind(" in render and "function stepFind(" in render
    assert "find-hit-current" in render


def test_turkish_casing_does_not_hide_matches():
    """'İ' and 'I' both have to match a typed 'i' in Turkish text.

    The folding itself lives in one helper (see tests/test_search_folding.py);
    what matters here is that the find bar uses it instead of rolling its own.
    """
    render = RENDER.read_text(encoding="utf-8")
    assert "foldText(" in render
    assert "toLocaleLowerCase('en')" not in render, "an English fold breaks İ/I for Turkish chats"
