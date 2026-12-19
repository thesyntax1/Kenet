"""The installer must survive a Windows account whose name is not ASCII.

Reported from a real install: the account was `C:\\Users\\ALİ.MUSTAFA`, the
installer asked PowerShell for the Desktop path, decoded the answer through the
console code page, lost the `İ`, and then tried to create a brand new profile
folder under `C:\\Users` - which needs administrator rights, so the install died
with `[WinError 5] Access denied` *after* the files were already copied. No
uninstaller, no entry in Settings > Apps.

These tests pin both halves of the fix: the shell folder comes from the Unicode
API (with the profile path as fallback), and a step the install can live without
never aborts the rest.
"""

import importlib.util
import sys
import types
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]


def _load_installer():
    """installer/setup.py imports winreg, which only exists on Windows."""
    sys.modules.setdefault("winreg", types.ModuleType("winreg"))
    spec = importlib.util.spec_from_file_location("arena_setup_under_test", ROOT / "installer" / "setup.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


@pytest.fixture()
def setup(monkeypatch):
    module = _load_installer()
    monkeypatch.setattr(module.time, "sleep", lambda _s: None)
    monkeypatch.delenv("ARENA_SETUP_NO_KILL", raising=False)
    return module


def test_a_turkish_profile_path_survives_untouched(setup, monkeypatch):
    monkeypatch.setenv("USERPROFILE", r"C:\Users\ALİ.MUSTAFA")
    monkeypatch.setattr(setup, "_known_folder", lambda _csidl: None)  # not on Windows here

    assert setup.desktop_dir() == Path(r"C:\Users\ALİ.MUSTAFA") / "Desktop"


def test_the_shell_folder_wins_when_windows_answers(setup, monkeypatch):
    monkeypatch.setattr(setup, "_known_folder", lambda _csidl: Path(r"D:\OneDrive\Masaüstü"))
    assert setup.desktop_dir() == Path(r"D:\OneDrive\Masaüstü"), "a moved Desktop must be respected"


def test_no_profile_means_no_path_under_c_users(setup, monkeypatch):
    monkeypatch.delenv("USERPROFILE", raising=False)
    monkeypatch.setattr(setup, "_known_folder", lambda _csidl: None)
    assert setup.desktop_dir().name == "Desktop"


def _fake_install_environment(setup, monkeypatch, tmp_path, *, shortcut_error=None):
    payload = tmp_path / "payload" / "Arena-Desktop.exe"
    payload.parent.mkdir(parents=True)
    payload.write_bytes(b"MZ" + b"\0" * 64)
    (payload.parent / "version.txt").write_text("1.9.5", encoding="utf-8")

    monkeypatch.setattr(setup, "bundle", lambda name: payload.parent / (name if name.endswith(".txt") else "Arena-Desktop.exe"))
    monkeypatch.setattr(setup, "INSTALL_DIR", tmp_path / "programs" / "Arena Desktop")
    monkeypatch.setattr(setup, "START_MENU", tmp_path / "Start Menu")
    monkeypatch.setattr(setup, "desktop_dir", lambda: tmp_path / "Desktop")
    monkeypatch.setattr(setup, "stop_running_app", lambda: None)
    monkeypatch.setattr(setup, "find_old_copies", lambda: [])

    def shortcut(_link, _target):
        if shortcut_error:
            raise shortcut_error

    monkeypatch.setattr(setup, "make_shortcut", shortcut)

    called = {"uninstaller": 0, "registry": 0}
    monkeypatch.setattr(setup, "place_uninstaller", lambda: called.__setitem__("uninstaller", called["uninstaller"] + 1))
    monkeypatch.setattr(setup, "register_uninstall", lambda _v: called.__setitem__("registry", called["registry"] + 1))

    api = setup._Api("install")
    events, messages = [], []
    monkeypatch.setattr(api, "_emit", lambda i, status, info="": events.append((i, status, info)))
    monkeypatch.setattr(api, "_js", lambda code: messages.append(code))
    return api, called, events, messages


def test_a_failed_shortcut_does_not_cost_the_user_the_uninstaller(setup, monkeypatch, tmp_path):
    api, called, events, messages = _fake_install_environment(
        setup, monkeypatch, tmp_path, shortcut_error=PermissionError(5, "Erişim engellendi", r"C:\Users\ALİ.MUSTAFA"))

    api._run({"desktop": True})

    assert called == {"uninstaller": 1, "registry": 1}, "the rest of the install still has to happen"
    skipped = [e for e in events if e[1] == "skip"]
    assert skipped and "Erişim engellendi" in skipped[0][2]
    assert any("Some steps were skipped" in m for m in messages)
    assert (setup.INSTALL_DIR / "Arena-Desktop.exe").is_file()


def test_a_clean_install_reports_no_warnings(setup, monkeypatch, tmp_path):
    api, called, events, messages = _fake_install_environment(setup, monkeypatch, tmp_path)

    api._run({"desktop": True})

    assert called == {"uninstaller": 1, "registry": 1}
    assert not [e for e in events if e[1] == "skip"]
    assert any("onDone(true" in m and "skipped" not in m for m in messages)
