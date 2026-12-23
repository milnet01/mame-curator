"""mame-curator-1129 — the local CI mirror runs exactly the checks ci.yml runs.

The local mirror promises "the same commands, in the same order" as
.github/workflows/ci.yml, and until this test nothing compared the two.
Compared: every check command, in order. Exempt on both sides: setup
(installing Python, dependencies or gitleaks), which each side does its own
way, and the local mirror's --docs branch, which ci.yml has no twin for.
Steps the mirror runs through local_only_in are local by design and not
compared. release.yml re-runs the same checks at the tagged commit, so it is
compared with ci.yml as well.

The mirror is found by glob, not by name (tests/docs/test_posix_only_tests_
skip_on_win32.py flags a quoted shell-script name).
"""

from __future__ import annotations

import re
from collections.abc import Iterable
from pathlib import Path
from typing import Any

import yaml

REPO = Path(__file__).resolve().parents[2]
SETUP_STEPS = re.compile(r"^(Set up Python|Install )")
RUN_LINE = re.compile(r'^\s*(?:run_in\s+(\S+)|run)\s+"[^"]*"\s+(.+)$')


def _norm(cmd: str) -> str:
    cmd = " ".join(cmd.split())
    # The mirror wraps a shell snippet in bash -c '...' to run it as one step.
    wrapped = re.fullmatch(r"bash -c '(.*)'", cmd)
    return wrapped.group(1) if wrapped else cmd


def _jobs(workflow: str) -> dict[str, Any]:
    text = (REPO / ".github" / "workflows" / workflow).read_text(encoding="utf-8")
    jobs: dict[str, Any] = yaml.safe_load(text)["jobs"]
    return jobs


def _workdir(job: dict[str, Any], step: dict[str, Any]) -> str:
    default = job.get("defaults", {}).get("run", {}).get("working-directory", ".")
    return str(step.get("working-directory", default))


def _check_commands(jobs: Iterable[dict[str, Any]]) -> list[tuple[str, str]]:
    return [
        (_workdir(job, step), _norm(step["run"]))
        for job in jobs
        for step in job["steps"]
        if "run" in step and not SETUP_STEPS.match(step.get("name", ""))
    ]


def _install_command(job: dict[str, Any]) -> str:
    return _norm(next(s["run"] for s in job["steps"] if s.get("name") == "Install dependencies"))


def _mirror_text() -> str:
    (mirror,) = sorted(REPO.glob("local-CI.*"))
    return mirror.read_text(encoding="utf-8").replace("\\\n", " ")


def _mirror_commands(start: str, end: str) -> list[tuple[str, str]]:
    text = _mirror_text()
    body = text[text.index(start) : text.index(end)]
    return [
        (m.group(1) or ".", _norm(m.group(2)))
        for line in body.splitlines()
        if (m := RUN_LINE.match(line))
    ]


def test_local_ci_runs_the_same_checks_as_ci_yml_in_order() -> None:
    ci = _check_commands(_jobs("ci.yml").values())
    mirror = _mirror_commands("# --- Job 1", "# --- Summary")
    assert ci, "no check steps parsed from ci.yml"
    assert mirror == ci


def test_local_ci_fresh_installs_as_ci_yml_does() -> None:
    """review-code 09.8 — the same install commands, flags included."""
    jobs = _jobs("ci.yml")
    ci = [
        (_workdir(jobs[name], {}), _install_command(jobs[name]))
        for name in ("lint-types-test", "frontend-lint-types-test")
    ]
    assert _mirror_commands("# --- Optional provisioning", 'if [[ "$DOCS" -eq 1 ]]; then\n') == ci


def test_a_stale_uv_lock_fails_every_gate() -> None:
    """review-code 09.3 — a plain `uv sync` or `uv run` rewrites a stale lock."""
    assert _install_command(_jobs("ci.yml")["lint-types-test"]) == "uv sync --locked"
    assert _install_command(_jobs("release.yml")["verify-ci"]) == "uv sync --locked"
    assert "\nexport UV_LOCKED=1\n" in _mirror_text()


def test_release_runs_the_same_checks_as_ci_yml() -> None:
    """review-code 09.2 — a release ships frontend/dist, so its gate checks it too."""
    release = _jobs("release.yml")
    names = ("verify-ci", "frontend-lint-types-test", "gitleaks")
    gate = [release[name] for name in names]
    assert _check_commands(gate) == _check_commands(_jobs("ci.yml").values())
    # And every build waits for them.
    builds = [job for name, job in release.items() if name.startswith("build")]
    assert builds
    for job in builds:
        assert set(names) <= set(job["needs"])
