#!/usr/bin/env bash
#
# local-CI.sh — run the exact same checks as .github/workflows/ci.yml locally.
#
# This is a faithful local mirror of the GitHub CI workflow. Every command
# below is byte-for-byte the command CI runs, in the same order, grouped by
# the same three jobs (lint-types-test / frontend-lint-types-test / gitleaks).
# One addition runs here only: the Playwright browser tests (local_only_in).
# A clean run here means CI will pass, with three caveats that a single local
# machine cannot remove:
#
#   1. OS matrix. CI runs the backend job on ubuntu-latest, macos-latest, AND
#      windows-latest. This script runs on the local OS only. Cross-platform
#      code paths (Windows path semantics, macOS fsync) are only exercised on
#      CI's other runners.
#      This caveat has bitten once for real (mame-curator-1088): a test that
#      shells out to `bash` passed every local gate and reddened both Windows
#      legs. The class is now caught locally by
#      tests/docs/test_posix_only_tests_skip_on_win32.py, which runs inside
#      the `pytest` step below. When you add a check that can only fail on a
#      runner this script cannot be, add the local stand-in there rather than
#      widening this caveat.
#   2. Python matrix. CI runs the backend job on Python 3.12 AND 3.13. This
#      script runs on whatever interpreter `uv` resolves for the project.
#   3. Node and gitleaks. This script uses the ones installed here. The heading
#      it prints names their versions beside the ones CI uses.
#
# Everything else matches CI exactly: the versions uv.lock and package-lock.json
# hold, the command flags, the step order. Keep this file and ci.yml in
# lockstep: when one changes, change the other.
# tests/docs/test_local_ci_mirrors_ci_yml.py fails when their check commands
# differ (mame-curator-1129).
#
# This script runs BEFORE EVERY PUSH, documentation-only pushes included
# (local-gate.md § 2.1). .git/hooks/pre-push hands off to the machine-wide
# hook, which secret-scans the pushed commits and then runs this script in
# place, refusing while uncommitted edits exist (.ants/gate.conf). Install
# the hand-off once per clone — see docs/dev-commands.md.
# Running it by hand first is still the faster loop; the hook is the backstop.
#
# Usage:
#   ./local-CI.sh            # run all checks against the already-installed env
#   ./local-CI.sh --docs     # documentation-only push: the Markdown-reading
#                            # tests and the secret scan (mame-curator-1128)
#   ./local-CI.sh --fresh    # provision first (uv sync + npm ci),
#                            # exactly as CI's cold-start "Install dependencies"
#                            # steps do, then run the checks
#
# Note: the dev tools are the `dev` dependency group, which a plain `uv sync`
# installs (mame-curator-1106). `uv sync --no-dev` removes them, and every
# `uv run` below puts them back: uv run syncs the default groups first.
#
# Exit code: 0 iff every check passed; 1 otherwise. Unlike CI (which fail-fasts
# each job on the first failing step), this script runs ALL checks and prints a
# summary at the end, so one pass surfaces every failure.

set -uo pipefail

# Always operate from the repo root (the directory this script lives in).
REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$REPO_ROOT" || exit 1

FRESH=0
DOCS=0
for arg in "$@"; do
    case "$arg" in
        --fresh) FRESH=1 ;;
        --docs) DOCS=1 ;;
        -h|--help) sed -n '2,/^$/p' "${BASH_SOURCE[0]}"; exit 0 ;;
        *) echo "unknown argument: $arg (see --help)" >&2; exit 2 ;;
    esac
done

# Fail on a uv.lock that is out of step with pyproject.toml, as CI's
# `uv sync --locked` does. Without this, `uv run` rewrites the file and passes.
export UV_LOCKED=1

CI_NODE="$(sed -n 's/^ *"node": "\(.*\)".*/\1/p' frontend/package.json)"
CI_GITLEAKS="$(sed -n 's/^ *GITLEAKS_VERSION: "\(.*\)"/\1/p' .github/workflows/ci.yml)"

# ANSI helpers (fall back to plain text when stdout is not a TTY).
if [[ -t 1 ]]; then
    BOLD=$'\033[1m'; RED=$'\033[31m'; GREEN=$'\033[32m'; DIM=$'\033[2m'; RESET=$'\033[0m'
else
    BOLD=""; RED=""; GREEN=""; DIM=""; RESET=""
fi

FAILURES=()

# tasks <n | +1> — progress for `quiet-machine queue`, which exists only on the
# maintainer's machine; anywhere else this does nothing.
tasks() {
    command -v quiet-machine >/dev/null 2>&1 && quiet-machine tasks "$1" || true
}

# run <label> <command...> — echo the exact command, run it, record pass/fail.
run() {
    local label="$1"; shift
    echo
    echo "${BOLD}▶ ${label}${RESET}"
    echo "${DIM}\$ $*${RESET}"
    if "$@"; then
        echo "${GREEN}✓ ${label}${RESET}"
    else
        echo "${RED}✗ ${label} (exit $?)${RESET}"
        FAILURES+=("$label")
    fi
    tasks +1
}

# run_in <dir> <label> <command...> — same, but from a subdirectory (frontend).
run_in() {
    local dir="$1"; shift
    local label="$1"; shift
    echo
    echo "${BOLD}▶ ${label}${RESET}"
    echo "${DIM}\$ (cd $dir && $*)${RESET}"
    if ( cd "$dir" && "$@" ); then
        echo "${GREEN}✓ ${label}${RESET}"
    else
        echo "${RED}✗ ${label} (exit $?)${RESET}"
        FAILURES+=("$label")
    fi
    tasks +1
}

# local_only_in <dir> <label> <command...> — a check ci.yml does not run, so
# the mirror test (tests/docs/test_local_ci_mirrors_ci_yml.py) skips it.
local_only_in() {
    run_in "$@"
}

echo "${BOLD}=== local-CI.sh — mirror of .github/workflows/ci.yml ===${RESET}"
echo "Repo:    $REPO_ROOT"
echo "OS:      $(uname -srm)"
echo "Python:  $(uv run python --version 2>/dev/null || echo '(uv not resolved yet)')"
echo "Node:    $(node --version 2>/dev/null || echo '(node not found)') (CI: ${CI_NODE})"
echo "Secrets: gitleaks $(gitleaks version 2>/dev/null || echo '(not found)') (CI: ${CI_GITLEAKS})"

# One task per check below: adding or removing a check changes these numbers.
if [[ "$DOCS" -eq 1 ]]; then TASKS=2; else TASKS=16; fi
if [[ "$FRESH" -eq 1 ]]; then TASKS=$((TASKS + 2)); fi
tasks "$TASKS"

# --- Optional provisioning (CI's "Install dependencies" steps) ---------------
if [[ "$FRESH" -eq 1 ]]; then
    run "Provision backend (uv sync)" uv sync --locked
    run_in frontend "Provision frontend (npm ci)" npm ci --prefer-offline --no-audit --no-fund
fi

if [[ "$DOCS" -eq 1 ]]; then
    # --docs (mame-curator-1128): a documentation-only push, which the
    # machine-wide hook classes by .ants/gate.conf's docsGlob. Only the tests
    # that read Markdown run: tests/docs, the two that parse a module
    # spec.md, and the Help-route tests that serve docs/help. The secret
    # scan below still runs. GitHub CI runs everything regardless.
    run "Docs checks (pytest)" uv run pytest -q --no-cov tests/docs \
        tests/cli/test_version.py tests/parser/test_exports.py \
        tests/api/test_routes_help.py tests/api/test_fp09_fixes.py
else
    # --- Job 1: lint-types-test (backend) ----------------------------------------
    # Order matches ci.yml exactly: ruff check → ruff format --check → mypy →
    # bandit → zizmor → pytest → api-type-sync.
    run "Ruff check"                uv run ruff check
    run "Ruff format check"         uv run ruff format --check
    run "mypy"                      uv run mypy
    # ci.yml's Windows jobs read the code as Windows does.
    local_only_in . "mypy (as Windows)" uv run mypy --platform win32
    run "Bandit"                    uv run bandit -c pyproject.toml -r src
    run "zizmor (workflow security)" uv run zizmor --offline .github/workflows
    run "pytest"                    uv run pytest
    run "API type sync (Python ↔ TS)" python3 tools/check_api_types_sync.py

    # --- Job 2: frontend-lint-types-test -----------------------------------------
    # ci.yml sets `working-directory: frontend`; we mirror via run_in. Order:
    # ESLint → Prettier → build (tsc -b && vite build) → committed-dist check →
    # bundle size → Vitest.
    if [[ ! -d frontend/node_modules ]]; then
        echo
        echo "${RED}✗ frontend/node_modules is missing — run './local-CI.sh --fresh' (or 'cd frontend && npm ci') first${RESET}"
        FAILURES+=("frontend deps missing")
    else
        run_in frontend "ESLint"                   npm run lint
        run_in frontend "Prettier"                 npm run format
        run_in frontend "Build (type-check + bundle)" npm run build
        # dist/ is committed and served as-is (and packaged into the desktop
        # bundles), so the build just run must reproduce it byte for byte.
        # shellcheck disable=SC2016  # the inner bash expands $(...), not this one
        run_in frontend "Committed dist matches the build" \
            bash -c 'test -z "$(git status --porcelain -- dist)" || { git status --short -- dist; exit 1; }'
        run_in frontend "Bundle size (size-limit)"  npm run size
        run_in frontend "Vitest"                   npm test
        # Local only (user, 2026-11-11): the browser walk-throughs run here
        # before every push, not in ci.yml. They use ports 18080 and 4173.
        local_only_in frontend "Playwright (local only)" npx playwright test --reporter=line
    fi
fi

# --- Job 3: gitleaks (secret scan) -------------------------------------------
# ci.yml pins GITLEAKS_VERSION and runs a full-repo scan.
if command -v gitleaks >/dev/null 2>&1; then
    run "gitleaks (secret scan)" gitleaks detect --verbose --redact --no-banner --exit-code 1
else
    echo
    echo "${RED}✗ gitleaks not installed (CI pins ${CI_GITLEAKS}) — install it to match CI${RESET}"
    FAILURES+=("gitleaks not installed")
fi

# --- Summary -----------------------------------------------------------------
echo
echo "${BOLD}=== Summary ===${RESET}"
if [[ ${#FAILURES[@]} -eq 0 ]]; then
    echo "${GREEN}${BOLD}All checks passed.${RESET} CI should be green (modulo the OS/Python matrix — see header)."
    exit 0
else
    echo "${RED}${BOLD}${#FAILURES[@]} check(s) failed:${RESET}"
    for f in "${FAILURES[@]}"; do echo "  ${RED}✗ $f${RESET}"; done
    exit 1
fi
