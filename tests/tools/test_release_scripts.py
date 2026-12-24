"""mame-curator-1095 — static checks on the desktop-bundle packaging.

Reads ``packaging/mame-curator.spec`` (and, from later plan steps, the local
build scripts and ``release.yml``) without building anything. POSIX-only,
like ``test_run_sh_port.py``: the scripts these checks grow to cover are
bash. Contract: ``docs/specs/mame-curator-1095-desktop-bundles.md`` § 5.
"""

from __future__ import annotations

import ast
import os
import re
import subprocess
import sys
from pathlib import Path

import pytest

pytestmark = pytest.mark.skipif(sys.platform == "win32", reason="packaging checks are POSIX-only")

REPO = Path(__file__).resolve().parents[2]
SPEC = REPO / "packaging" / "mame-curator.spec"
ALLOWED_DATA = {"frontend/dist", "docs/help", "config.example.yaml", "packaging"}


def _assigned_literal(name: str) -> object:
    tree = ast.parse(SPEC.read_text(encoding="utf-8"))
    for node in ast.walk(tree):
        if isinstance(node, ast.Assign) and any(
            isinstance(t, ast.Name) and t.id == name for t in node.targets
        ):
            return ast.literal_eval(node.value)
    raise AssertionError(f"{SPEC.name} assigns no literal {name}")


def test_spec_datas_are_allowlisted() -> None:
    """INV-14 — every bundled data source is on the allowlist, and lands at
    the same relative path (config.example.yaml at the bundle root)."""
    entries = _assigned_literal("DATAS")
    assert isinstance(entries, list) and entries
    for src, dest in entries:
        assert src in ALLOWED_DATA, f"{src!r} is not on the datas allowlist"
        assert dest == ("." if src == "config.example.yaml" else src), (src, dest)


def test_spec_builds_datas_only_from_the_allowlisted_literal() -> None:
    """A second route into ``datas`` (Tree, collect_data_files, an append)
    would bypass the allowlist the test above reads."""
    text = SPEC.read_text(encoding="utf-8")
    for bypass in ("Tree(", "collect_data_files", "datas +=", "datas.append", "datas.extend"):
        assert bypass not in text, bypass


# ---- INV-12 / INV-20 / INV-15: the local scripts against release.yml ---------

RELEASE = REPO / ".github" / "workflows" / "release.yml"
SCRIPT_JOBS = {
    "local-appimage.sh": "build-appimage",
    "local-exe.sh": "build-exe",
    "local-macos.sh": "build-macos",
}


def _jobs() -> dict[str, dict[str, object]]:
    import yaml

    jobs = yaml.safe_load(RELEASE.read_text(encoding="utf-8"))["jobs"]
    assert isinstance(jobs, dict)
    return jobs


def _script_stages(script: str) -> set[str]:
    text = (REPO / script).read_text(encoding="utf-8")
    # A marker is a line that IS "# stage: <name>"; prose mentioning one is not.
    marked = (line.strip() for line in text.splitlines())
    return {line.removeprefix("# stage:").strip() for line in marked if line.startswith("# stage:")}


def _job_stages(job: str) -> set[str]:
    steps = _jobs()[job]["steps"]
    assert isinstance(steps, list)
    names = (str(step.get("name", "")) for step in steps)
    return {name.removeprefix("stage:").strip() for name in names if name.startswith("stage:")}


@pytest.mark.parametrize(("script", "job"), sorted(SCRIPT_JOBS.items()))
def test_local_scripts_mirror_release_yml(script: str, job: str) -> None:
    """INV-12 — the same named build stages on both sides; host setup is
    exempt, so only ``# stage:`` lines and ``stage: <name>`` steps count."""
    stages = _script_stages(script)
    assert stages, f"{script} marks no stages"
    assert stages == _job_stages(job)


def test_appimage_builds_in_bookworm() -> None:
    """INV-20 — both sides build inside the same bookworm image."""
    text = (REPO / "local-appimage.sh").read_text(encoding="utf-8")
    image = next(
        line.split("=", 1)[1].strip().strip('"')
        for line in text.splitlines()
        if line.startswith("BUILD_IMAGE=")
    )
    assert "python:3.13-slim-bookworm" in image
    # A tag can be moved to another image; a digest cannot (review-code 09.6).
    assert re.search(r"@sha256:[0-9a-f]{64}$", image), f"{image} is not pinned by digest"
    container = _jobs()["build-appimage"]["container"]
    container_image = container["image"] if isinstance(container, dict) else container
    assert container_image == image.removeprefix("docker.io/library/")


@pytest.mark.parametrize("script", sorted(SCRIPT_JOBS))
def test_scripts_carry_a_size_ceiling(script: str) -> None:
    """INV-15 — a numeric byte ceiling and a failing exit when it is passed."""
    text = (REPO / script).read_text(encoding="utf-8")
    ceiling = [line for line in text.splitlines() if line.startswith("SIZE_CEILING_BYTES=")]
    assert ceiling and ceiling[0].split("=", 1)[1].isdigit(), "no numeric SIZE_CEILING_BYTES"
    assert '-gt "$SIZE_CEILING_BYTES"' in text and "exit 1" in text


# ---- What a release downloads, and when it publishes -------------------------


def test_only_a_pushed_tag_publishes() -> None:
    """review-code 09.1 — a manual run started on a tag has a tag ref too."""
    condition = str(_jobs()["publish"]["if"])
    assert "github.event_name == 'push'" in condition
    assert "startsWith(github.ref, 'refs/tags/')" in condition
    assert "&&" in condition and "||" not in condition


def _stub(folder: Path, name: str, body: str) -> None:
    folder.mkdir(exist_ok=True)
    path = folder / name
    path.write_text(f"#!/usr/bin/env bash\n{body}\n")
    path.chmod(0o755)


# Stands in for a download that upstream, or someone else, has replaced.
_CURL_WRITES_OTHER_BYTES = """
while [ $# -gt 0 ]; do
    if [ "$1" = -o ]; then echo other-bytes > "$2"; exit 0; fi
    shift
done
echo other-bytes"""


def _bash(args: list[str], stubs: Path, **env: str) -> subprocess.CompletedProcess[str]:
    # S603: bash and the project's own scripts, in a tmp_path sandbox.
    return subprocess.run(  # noqa: S603
        ["/usr/bin/env", "bash", *args],
        env={"PATH": f"{stubs}{os.pathsep}{os.environ['PATH']}", **env},
        capture_output=True,
        text=True,
        check=False,
        timeout=60,
    )


@pytest.mark.skipif(sys.platform != "linux", reason="the job runs on ubuntu-latest only")
@pytest.mark.parametrize("workflow", ["ci.yml", "release.yml"])
def test_gitleaks_is_checked_before_it_is_installed(workflow: str, tmp_path: Path) -> None:
    """review-code 09.7 — a replaced gitleaks could pass every secret scan."""
    import yaml

    jobs = yaml.safe_load((RELEASE.parent / workflow).read_text(encoding="utf-8"))["jobs"]
    step = next(s for s in jobs["gitleaks"]["steps"] if s.get("name") == "Install gitleaks")
    stubs, installed = tmp_path / "bin", tmp_path / "installed"
    _stub(stubs, "curl", _CURL_WRITES_OTHER_BYTES)
    _stub(stubs, "sudo", f"touch '{installed}'")
    result = _bash(["-e", "-c", step["run"]], stubs, RUNNER_TEMP=str(tmp_path), **step["env"])
    assert not installed.exists(), "an unchecked download was installed"
    assert result.returncode != 0


@pytest.mark.parametrize("replaced", ["appimagetool", "type2-runtime"])
def test_appimage_downloads_are_checked(replaced: str, tmp_path: Path) -> None:
    """mame-curator-1295 — the build stops when either pinned file has changed."""
    stubs = tmp_path / "bin"
    _stub(stubs, "curl", _CURL_WRITES_OTHER_BYTES)
    # The real check's verdict, for one replaced file and one good one.
    _stub(stubs, "sha256sum", f"! grep -q '{replaced}'")
    script = str(REPO / "local-appimage.sh")
    result = _bash([script, "--stage", "tool"], stubs, MC_OUT=str(tmp_path / "out"))
    assert result.returncode == 1, result.stderr
    assert f"{replaced} sha256 changed upstream" in result.stderr


@pytest.mark.skipif(sys.platform != "linux", reason="the AppImage is built on Linux only")
def test_appimage_is_packed_with_the_checked_runtime(tmp_path: Path) -> None:
    """mame-curator-1295 — without --runtime-file, appimagetool fetches its own."""
    out = tmp_path / "out"
    out.mkdir()
    _stub(out / ".cache", "appimagetool-x86_64.AppImage", 'echo "$@" >&2; touch "${@: -1}"')
    script = str(REPO / "local-appimage.sh")
    result = _bash(
        [script, "--stage", "pack"],
        tmp_path / "bin",
        MC_SRC=str(REPO),
        MC_OUT=str(out),
        MC_WORK=str(tmp_path),
    )
    assert result.returncode == 0, result.stderr
    assert f"--runtime-file {out}/.cache/type2-runtime-x86_64" in result.stderr


# Stands in for the container: runs the inline script it is given, with a
# stand-in for the stage script, after taking on each "-e NAME=VALUE".
_PODMAN = r"""
while [ $# -gt 1 ]; do
    if [ "$1" = -e ]; then export "$2"; shift; fi
    shift
done
bash -c "${1//\/src\/local-appimage.sh/$FAKE_STAGE}"
"""


@pytest.mark.skipif(sys.platform != "linux", reason="the AppImage is built on Linux only")
@pytest.mark.parametrize("failing", ["", "appdir"])
def test_appimage_reports_a_task_per_stage(failing: str, tmp_path: Path) -> None:
    """mame-curator-1296 — the container has no quiet-machine, so the host
    counts each stage as the container reports it finished."""
    repo, stubs, calls = tmp_path / "repo", tmp_path / "bin", tmp_path / "calls"
    repo.mkdir()
    (repo / "local-appimage.sh").write_bytes((REPO / "local-appimage.sh").read_bytes())
    _stub(stubs, "podman", _PODMAN)
    # Reads stdin, so a call left on the output pipe would eat the next lines.
    _stub(stubs, "quiet-machine", f"echo \"$@\" >> '{calls}'; cat >/dev/null")
    _stub(stubs, "stage.sh", f'echo "ran $2"; [ "$2" != "{failing}" ]')
    result = _bash([str(repo / "local-appimage.sh")], stubs, FAKE_STAGE=str(stubs / "stage.sh"))
    finished = ["deps", "freeze"] if failing else ["deps", "freeze", "appdir", "tool", "pack"]
    assert (result.returncode != 0) == bool(failing), result.stderr
    assert calls.read_text().splitlines() == ["tasks 5"] + ["tasks +1"] * len(finished)
    assert [line for line in result.stdout.splitlines() if line.startswith("ran ")] == [
        f"ran {stage}" for stage in finished + ([failing] if failing else [])
    ]
