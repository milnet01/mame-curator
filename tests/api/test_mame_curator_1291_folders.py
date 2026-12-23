"""mame-curator-1291 — the folder picker's review findings (02.*, 01.6).

Each test names the finding it covers; the contract is ``api/spec.md``
§ Filesystem sandbox.
"""

from __future__ import annotations

import os
import sys
import threading
import time
from collections.abc import Iterator
from pathlib import Path, PureWindowsPath
from typing import Any

import pytest

from mame_curator.api import fs
from mame_curator.api.routes import fs as fs_routes

_posix_only = pytest.mark.skipif(sys.platform == "win32", reason="names Linux and macOS folders")


def _grant(client: Any, folder: Path) -> Any:
    return client.post("/api/fs/allowed-roots", json={"path": str(folder)})


@pytest.fixture
def listed(client: Any, tmp_path: Path) -> Path:
    folder = tmp_path / "listed"
    folder.mkdir()
    assert _grant(client, folder).status_code == 200
    return folder


# ---- 02.3: no grant of the whole disk or a system folder -------------------


@_posix_only
@pytest.mark.parametrize("path", ["/", "/etc", "/usr/bin"])
def test_a_grant_refuses_the_whole_disk_and_system_folders(client: Any, path: str) -> None:
    before = client.get("/api/fs/allowed-roots").json()

    reply = client.post("/api/fs/allowed-roots", json={"path": path})

    assert reply.status_code == 403, reply.text
    assert reply.json()["code"] == "fs_too_wide"
    assert client.get("/api/fs/allowed-roots").json() == before


@_posix_only
@pytest.mark.parametrize(
    ("path", "refused"),
    [
        ("/", True),
        ("/home", True),
        ("/etc/ssl", True),
        ("/var", True),
        ("/var/log", True),
        ("/run/user", True),
        ("/run/user/1000", True),
        ("/srv", True),
        ("/var/srv", True),
        ("/var/opt", True),
        ("/var/usrlocal", True),
        ("/home/me/Games", False),
        ("/mnt/Games", False),
        ("/run/media/me/USB STICK", False),
        ("/srv/roms", False),
        ("/opt/mame/roms", False),
        ("/etcetera", False),
        # Bazzite and Silverblue keep /home and /mnt under /var.
        ("/var/home/me/Games", False),
        ("/var/mnt/Games", False),
        # And /srv, /opt and /usr/local.
        ("/var/srv/roms", False),
        ("/var/opt/mame/roms", False),
        ("/var/usrlocal/share/games/mame/roms", False),
        # Where the file manager mounts a network share.
        ("/run/user/1000/gvfs/smb-share:server=nas,share=roms", False),
        ("/run/user/1000/kio-fuse-AbCdEf/smb/nas/roms", False),
        # Where Linux packages of MAME look for games.
        ("/usr/local/share/games/mame/roms", False),
        ("/usr/share/games/mame/roms", False),
    ],
)
def test_which_folders_hold_system_files(path: str, refused: bool) -> None:
    assert fs.is_system_folder(Path(path)) is refused


@_posix_only
@pytest.mark.parametrize(
    ("path", "refused"),
    [
        ("/USERS", True),
        ("/LIBRARY/Fonts", True),
        ("/private/ETC", True),
        ("/USERS/me/roms", False),
        ("/USR/Local/share/roms", False),
    ],
)
def test_macos_system_folders_are_known_in_any_case(
    path: str, refused: bool, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(sys, "platform", "darwin")
    assert fs.is_system_folder(Path(path)) is refused


@pytest.mark.parametrize(
    ("path", "refused"),
    [
        ("C:\\Windows", True),
        ("c:\\windows\\System32", True),
        ("C:\\Users", True),
        # The picker's only way to C:\\ROMs is through the drive it lists.
        ("C:\\", False),
        ("D:\\", False),
        ("C:\\ROMs", False),
        ("C:\\Users\\me\\ROMs", False),
        ("\\\\nas\\roms", False),
    ],
)
def test_which_windows_folders_hold_system_files(path: str, refused: bool) -> None:
    windows = PureWindowsPath("C:\\Windows")
    assert fs._is_windows_system_folder(PureWindowsPath(path), windows) is refused


def test_another_site_cannot_grant_a_network_folder(client: Any) -> None:
    """A NAS may be granted, so the cross-site guard must cover the route."""
    body = {"path": "\\\\nas\\roms"}
    for headers in ({"Origin": "https://evil.example"}, {"Sec-Fetch-Site": "cross-site"}):
        reply = client.post("/api/fs/allowed-roots", json=body, headers=headers)
        assert reply.status_code == 403, reply.text
        assert reply.json()["code"] == "cross_site_blocked"


# ---- 01.6: a backup's paths do not open the whole disk ---------------------


@_posix_only
@pytest.mark.parametrize("path", ["/", "/etc"])
def test_an_imported_path_does_not_open_the_disk_to_the_picker(client: Any, path: str) -> None:
    bundle = client.post("/api/config/export").json()
    bundle["config"]["paths"]["source_roms"] = path
    assert client.post("/api/config/import", json=bundle).status_code == 200

    reply = client.get("/api/fs/list", params={"path": "/etc"})

    assert reply.status_code == 403, reply.text
    assert reply.json()["code"] == "fs_sandboxed"
    assert client.get("/api/config").json()["paths"]["source_roms"] == path


# ---- 02.4: a link out of the allowed folders -------------------------------


@pytest.mark.skipif(sys.platform == "win32", reason="symlinks need privilege on Windows")
def test_a_link_out_of_the_allowed_folders_shows_nothing_of_its_target(
    client: Any, listed: Path, tmp_path: Path
) -> None:
    secret = tmp_path / "secret.txt"
    secret.write_text("0123456789", encoding="utf-8")
    os.utime(secret, (1_000_000_000, 1_000_000_000))
    outside = tmp_path / "outside"
    outside.mkdir()
    inside = listed / "inside.txt"
    inside.write_text("abc", encoding="utf-8")
    (listed / "to-file").symlink_to(secret)
    (listed / "to-folder").symlink_to(outside)
    (listed / "to-inside").symlink_to(inside)

    reply = client.get("/api/fs/list", params={"path": str(listed)})

    rows = {e["name"]: e for e in reply.json()["entries"]}
    assert rows["to-file"]["size"] is None
    assert not rows["to-file"]["mtime"].startswith("2001-09-09")
    # Still a folder, so the picker can open it and ask for a grant.
    assert rows["to-folder"]["is_dir"] is True
    assert rows["to-inside"]["size"] == 3


# ---- 02.5: a network drive that does not answer ----------------------------


@pytest.fixture
def dead_drive(client: Any, tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Iterator[Path]:
    """A granted folder whose every check then blocks, as on a dead network mount."""
    from mame_curator.api import disk_check

    drive = tmp_path / "nas"
    drive.mkdir()
    assert _grant(client, drive).status_code == 200
    release = threading.Event()
    real = os.path.isdir

    def blocking_isdir(path: Any) -> bool:
        if str(path) == str(drive):
            release.wait(timeout=5)
        return real(path)

    monkeypatch.setattr(os.path, "isdir", blocking_isdir)
    monkeypatch.setattr(Path, "is_dir", lambda self, **_kw: blocking_isdir(self))
    monkeypatch.setattr(disk_check, "WAIT_S", 0.2)
    yield drive
    release.set()


def test_a_dead_network_drive_does_not_hang_the_allowed_folders(
    client: Any, dead_drive: Path
) -> None:
    started = time.monotonic()
    first = client.get("/api/fs/allowed-roots").json()
    second = client.get("/api/fs/allowed-roots").json()

    assert time.monotonic() - started < 3
    for reply in (first, second):
        assert str(dead_drive) not in [r["path"] for r in reply["roots"]]
        assert [r["path"] for r in reply["missing"]] == [str(dead_drive)]


def test_a_dead_network_drive_can_still_be_removed(client: Any, dead_drive: Path) -> None:
    started = time.monotonic()
    root = client.get("/api/fs/allowed-roots").json()["missing"][0]

    reply = client.delete(f"/api/fs/allowed-roots/{root['id']}")

    assert reply.status_code == 200, reply.text
    assert reply.json()["missing"] == []
    assert time.monotonic() - started < 3


@pytest.mark.skipif(os.name == "nt", reason="reads /proc/mounts")
def test_a_dead_network_drive_does_not_hang_the_drive_list(
    client: Any, dead_drive: Path, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    good = tmp_path / "games"
    good.mkdir()
    mounts = tmp_path / "mounts"
    mounts.write_text(
        f"//nas/roms {dead_drive} cifs rw 0 0\n/dev/sdb1 {good} ext4 rw 0 0\n", encoding="utf-8"
    )
    monkeypatch.setattr(fs, "_PROC_MOUNTS", mounts)

    started = time.monotonic()
    assert client.get("/api/fs/roots").json()["roots"] == [str(good)]
    assert time.monotonic() - started < 3


# A trimmed Bazzite /proc/mounts: /mnt is a link to /var/mnt there.
_BAZZITE_MOUNTS = """composefs / overlay ro 0 0
/dev/nvme0n1p3 /etc btrfs rw 0 0
/dev/nvme0n1p3 /sysroot btrfs ro 0 0
/dev/nvme0n1p3 /var btrfs rw 0 0
/dev/nvme0n1p3 /var/home btrfs rw 0 0
/dev/nvme0n1p3 /var/lib/containers btrfs rw 0 0
/dev/nvme0n1p2 /boot ext4 rw 0 0
/dev/sdb1 /var/mnt/Games ext4 rw 0 0
"""


def test_drives_under_var_mnt_are_listed_but_no_system_mount() -> None:
    assert fs.mount_roots(_BAZZITE_MOUNTS) == ("/var/mnt/Games",)


@pytest.mark.skipif(os.name == "nt", reason="reads /proc/mounts, and needs a symlink")
def test_a_drive_reached_by_two_names_is_listed_once(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    real = tmp_path / "var-mnt" / "Games"
    real.mkdir(parents=True)
    (tmp_path / "mnt").symlink_to(tmp_path / "var-mnt")
    mounts = tmp_path / "mounts"
    mounts.write_text(
        f"/dev/sdb1 {tmp_path / 'mnt' / 'Games'} ext4 rw 0 0\n/dev/sdb1 {real} ext4 rw 0 0\n",
        encoding="utf-8",
    )
    monkeypatch.setattr(fs, "_PROC_MOUNTS", mounts)

    assert fs.os_drive_roots() == (str(real),)


def test_one_check_at_a_time_runs_on_a_dead_drive(dead_drive: Path) -> None:
    from mame_curator.api import disk_check

    before = threading.active_count()
    for _ in range(5):
        assert disk_check.check_paths([dead_drive]) == [disk_check.Found(dead_drive)]

    assert threading.active_count() <= before + 1


class _SlowDrive:
    """A drive mounted at ``real``, also reached through a link, as /mnt is on Bazzite."""

    def __init__(self, tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
        from mame_curator.api import disk_check

        self.real = tmp_path / "var-mnt" / "Games"
        (self.real / "roms").mkdir(parents=True)
        (tmp_path / "mnt").symlink_to(tmp_path / "var-mnt")
        self.linked = tmp_path / "mnt" / "Games"
        self.awake = threading.Event()
        self.awake.set()
        look = disk_check._look

        def slow_look(raw: Path) -> Any:
            if raw in (self.linked, self.real):
                self.awake.wait(timeout=10)
            return look(raw)

        monkeypatch.setattr(disk_check, "_look", slow_look)
        monkeypatch.setattr(disk_check, "WAIT_S", 0.5)

    def wake(self) -> None:
        from mame_curator.api import disk_check

        self.awake.set()
        give_up = time.monotonic() + 5
        while disk_check._running and time.monotonic() < give_up:
            time.sleep(0.01)


@pytest.fixture
def slow_drive(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Iterator[_SlowDrive]:
    drive = _SlowDrive(tmp_path, monkeypatch)
    yield drive
    drive.awake.set()


@pytest.mark.skipif(sys.platform == "win32", reason="symlinks need privilege on Windows")
def test_a_slow_drive_reached_through_a_link_opens_once_it_answers(
    client: Any, slow_drive: _SlowDrive
) -> None:
    """The list of allowed folders was made while the drive slept, so it held the link."""
    bundle = client.post("/api/config/export").json()
    bundle["config"]["paths"]["source_roms"] = str(slow_drive.linked)
    slow_drive.awake.clear()
    assert client.post("/api/config/import", json=bundle).status_code == 200
    slow_drive.wake()

    reply = client.get("/api/fs/list", params={"path": str(slow_drive.linked / "roms")})

    assert reply.status_code == 200, reply.text
    assert reply.json()["path"] == str(slow_drive.real / "roms")
    assert reply.json()["parent"] == str(slow_drive.real)
    made = client.post("/api/fs/folders", json={"parent": str(slow_drive.linked), "name": "new"})
    assert made.status_code == 200, made.text
    other = client.get("/api/fs/list", params={"path": str(slow_drive.real.parent)})
    assert other.json()["code"] == "fs_sandboxed"


@pytest.mark.skipif(sys.platform == "win32", reason="symlinks need privilege on Windows")
def test_a_granted_folder_on_a_slow_drive_opens_once_it_answers(
    client: Any, slow_drive: _SlowDrive
) -> None:
    assert _grant(client, slow_drive.linked).status_code == 200
    slow_drive.awake.clear()
    assert client.patch("/api/config", json={"ui": {"theme": "light"}}).status_code == 200
    slow_drive.wake()

    reply = client.get("/api/fs/list", params={"path": str(slow_drive.linked)})

    assert reply.status_code == 200, reply.text


# ---- a link that leads to itself -------------------------------------------


@pytest.fixture
def looping_link(listed: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    """A link to itself, on a Python whose ``Path.resolve`` raises for one, as 3.12's does."""
    link = listed / "loop"
    link.symlink_to(link)
    resolve = Path.resolve

    def resolve_312(self: Path, strict: bool = False) -> Path:
        if self == link:
            raise RuntimeError(f"Symlink loop from {str(self)!r}")
        return resolve(self, strict)

    monkeypatch.setattr(Path, "resolve", resolve_312)
    return link


@pytest.mark.skipif(sys.platform == "win32", reason="symlinks need privilege on Windows")
def test_a_save_naming_a_looping_link_is_refused_by_name(client: Any, looping_link: Path) -> None:
    reply = client.patch("/api/config", json={"paths": {"source_roms": str(looping_link)}})

    assert reply.status_code == 422, reply.text
    assert [(f["loc"], f["type"]) for f in reply.json()["fields"]] == [
        ("paths.source_roms", "path_not_found")
    ]


@pytest.mark.skipif(sys.platform == "win32", reason="symlinks need privilege on Windows")
def test_the_picker_says_a_looping_link_is_not_there(client: Any, looping_link: Path) -> None:
    reply = client.get("/api/fs/list", params={"path": str(looping_link)})

    assert reply.status_code == 404, reply.text


# ---- 02.7: a missing grant that is also a settings folder ------------------


def test_a_missing_grant_that_is_also_a_settings_folder_is_listed_once(
    client: Any, tmp_path: Path
) -> None:
    folder = tmp_path / "roms2"
    folder.mkdir()
    assert _grant(client, folder).status_code == 200
    saved = client.patch("/api/config", json={"paths": {"source_roms": str(folder)}})
    assert saved.status_code == 200, saved.text
    folder.rmdir()

    reply = client.get("/api/fs/allowed-roots").json()

    ids = [r["id"] for r in (*reply["roots"], *reply["missing"])]
    assert len(ids) == len(set(ids))
    assert [r["source"] for r in reply["roots"] if r["path"] == str(folder)] == ["config"]


# ---- 02.8: a very large folder ---------------------------------------------


def test_a_listing_past_the_limit_keeps_the_folders_and_says_so(
    client: Any, listed: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    for name in ("a.zip", "b.zip", "c.zip"):
        (listed / name).write_text("", encoding="utf-8")
    (listed / "z-folder").mkdir()
    whole = client.get("/api/fs/list", params={"path": str(listed)}).json()
    assert len(whole["entries"]) == 4
    # Sent only when true: the page's schema refuses a key it does not know.
    assert "truncated" not in whole

    monkeypatch.setattr(fs_routes, "_MAX_LISTED", 2, raising=False)
    cut = client.get("/api/fs/list", params={"path": str(listed)}).json()

    assert [e["name"] for e in cut["entries"]] == ["a.zip", "z-folder"]
    assert cut["truncated"] is True
