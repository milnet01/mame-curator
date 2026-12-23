# cli/ spec

- [Contract](#contract)
- [Subcommand inventory](#subcommand-inventory)
- [Top-level flags](#top-level-flags)
- [Exit codes](#exit-codes)
- [`serve` host, port and browser resolution](#serve-host-port-and-browser-resolution)
  - [Port](#port)
  - [Host](#host)
  - [Browser](#browser)
  - [One copy per data folder](#one-copy-per-data-folder)
  - [Entry points](#entry-points)
- [Output routing (per coding standards §9)](#output-routing-per-coding-standards-9)
- [Error messages](#error-messages)
- [Logging configuration](#logging-configuration)
- [Dispatch pattern](#dispatch-pattern)
- [Errors the CLI catches, and the ones it deliberately does not](#errors-the-cli-catches-and-the-ones-it-deliberately-does-not)
- [Out of scope](#out-of-scope)
- [Cold-eyes loop log](#cold-eyes-loop-log)

## Contract

A thin argparse-based command dispatcher that wires user-facing subcommands to the underlying library code (`parser/` for Phase 1; `filter/` for Phase 2; `copy/` for Phase 3; `api/` server-launch for Phase 4+). The CLI is an API surface in its own right: this spec pins the contract that shell scripts, CI tooling, and end users can depend on.

## Subcommand inventory

The set of subcommands grows phase-by-phase. Each subcommand's behavioral contract lives in **its host module's `spec.md`**, not here — this spec covers wiring discipline only. **Two deliberate exceptions, for two different reasons.** `setup` has no host module at all — it wraps the `AppConfig` schema directly, and its scope, flags and exit codes are stated below. `serve` does have a host module, but `api/spec.md` owns everything from the socket inwards and explicitly disclaims the entrypoint, so the launch wiring lives here in § "`serve` host, port and browser resolution".

| Phase | Subcommand | Status | Host module spec |
|---|---|---|---|
| 1 | `parse <DAT>` | shipped | `parser/spec.md` |
| 2 | `filter ...` | shipped | `filter/spec.md` |
| 3 | `copy ...` | shipped | `copy/spec.md` |
| 4 | `serve` | shipped — see § "`serve` host, port and browser resolution" | this spec (launch wiring) + `api/spec.md` (everything from the socket inwards) |
| — | `setup` | shipped | (no host module — wizard wraps `AppConfig` schema directly) |
| 7 | `refresh-inis ...` | shipped | `updates/spec.md` |
| 10 | `refresh-snaps ...` | shipped | `updates/spec.md` |
| — | `self-test` | shipped | `docs/specs/mame-curator-1095-desktop-bundles.md` § 4.13 (the checks live in `_selftest.py`) |

The `setup` subcommand is a small CLI-only bootstrap shipped ahead of the
P08 browser-based first-run wizard. Scope is deliberately minimal:
prompts for the four required `paths.*` fields (or accepts them via flags
for non-interactive use), validates that `source_roms` and `source_dat`
exist, creates the `dest_roms` folder and the playlist's folder when
they are absent (the in-app Settings save refuses a config naming a
missing one), then writes a starter config that omits the rest of the
sections so they fall back to `AppConfig` defaults. Anything richer
(filter chip lists, region priority, theme, …) is tweaked through the
in-app Settings page or by hand-editing — `setup`'s job is "get me to a
running app", not "configure every knob". A first run now happens in the
browser (mame-curator-1145): `run.sh` and `run.bat` no longer call `setup`, and
it stays as a command for scripts.

| `setup` flag | Effect |
|---|---|
| `--out <path>` | Where to write the config. Default: the file `serve` reads, by `resolve_config_path`: `./config.yaml` if present, else the per-user config. |
| `--force` | Overwrite the existing target file. |
| `--source-roms <dir>` | Skip that prompt. |
| `--source-dat <file>` | Skip that prompt. |
| `--dest-roms <dir>` | Skip that prompt. |
| `--retroarch-playlist <file>` | Skip that prompt. |

A typed path has `~` expanded; a flag's does not. An empty answer re-prompts.
A relative path is saved as an absolute one, except in a `./config.yaml`
found without `--out`, which `serve` reads only from that same folder.
With all four path flags supplied, `setup` never prompts.

| `setup` exit | When |
|---|---|
| `0` | The config was written. |
| `1` | The target file exists without `--force`; a running copy uses it (its next save would undo the change); stdin closes before a prompt is answered (the line names the four path flags); `source_roms` is not a directory; `source_dat` is not a file; a folder could not be created; or the write failed. Each prints one `error:` line on stderr. |
| `2` | argparse usage error. |

**`refresh-inis` and `refresh-snaps` find their config the same way.** With no `--config` they use `resolve_config_path`, so they read and update the file `serve` reads. None of the three creates the per-user starter; only `serve` does. `refresh-inis` updates only `paths.*` fields that are unset, and a relative `--dest` goes in as an absolute path, except into a `./config.yaml`, which `serve` reads only from that same folder. When it downloads files but updates nothing, it says so, and still exits by the downloads alone: there is no such file, the file cannot be read or written, the file or its `paths:` is not a mapping, a running copy uses it (its next save would undo the change), or every path was already set. `--no-config` skips the update and the message.

**`copy` finds its data folder another way.** That folder holds the activity log and the recycle bin. With `--config` it is that file's own, `data/` beside it, as the app uses; a `--config` that does not exist or is not a file is an error, exit `1`. Without `--config` it is `./data`, and never the folder of the file `serve` reads, since that would hide what earlier runs left in `./data`. Every mode prints the folder it uses on a `data folder:` line.

The CLI MUST refuse to run with no subcommand (argparse `required=True` on the subparsers group). Adding a subcommand is a change to `build_parser()` alone — register the subparser and attach its handler with `set_defaults(func=...)`; `run()` is never edited. See § "Dispatch pattern" for the mandatory form. Handlers live one-per-module in `cli/commands/<name>.py` (dashes in the subcommand name become underscores in the module name: `refresh-inis` → `cli/commands/refresh_inis.py`) and are re-exported from `cli/__init__.py` as `_cmd_<name>` so tests can import them from their historical location.

## Top-level flags

| Flag | Action |
|---|---|
| `-v` / `--verbose` | Toggles `logging.basicConfig` level from `INFO` (default) to `DEBUG`. |
| `--version` | Prints `mame-curator <version>` and exits 0 (uses `mame_curator.__version__`; wired in FP27). |

Subcommand-specific flags live on their respective subparsers, not here.

**A frozen bundle launched without a subcommand runs `serve`**
(mame-curator-1095 § 4.14): `main()` inserts `serve` after any leading
`-v` / `--verbose`, unless an argument is `-h`, `--help` or `--version`.
A source-tree or `pip install` run keeps the required-subcommand usage
error (exit 2).

## Exit codes

| Code | Meaning | Source |
|---|---|---|
| `0` | Success. | Library calls returned without raising. From `serve`, **only when another copy already runs** and its address was handed over (§ One copy per data folder); a server that ran returns 130. |
| `1` | Runtime / data error — DAT corrupt, listxml unreadable, override target missing, copy `PARTIAL_FAILURE` / `FAILED`, server failed to start, etc. | A `ParserError` / `FilterError` / `CopyError` / `ConfigError` was caught at the CLI boundary, or `_cmd_copy`'s report status was non-OK and not a cancel-family, or `_cmd_serve` hit one of its startup failures (below). |
| `2` | Usage error — unknown subcommand, missing required argument, malformed flag, etc. | argparse exits with this BEFORE `run()` is ever called. The one exception is `copy`'s inputs, required only in some modes, which `_cmd_copy` checks itself (`copy/spec.md` § CLI). The CLI MUST NOT use `2` for runtime errors (collides with argparse's reserved meaning; breaks shell-scripting around the tool). |
| `3` | User-prompt cancel — `mame-curator copy` was cancelled via the playlist-conflict prompt (`CopyReportStatus.CANCELLED_PLAYLIST_CONFLICT`). Distinct from SIGINT-driven cancel so shell scripts that special-case 130 don't mis-attribute prompt-cancels (FP05 B10). | `_cmd_copy` |
| `130` | SIGINT-family cancel — `mame-curator copy` was cancelled by Ctrl-C / signal-driven stop (`CopyReportStatus.CANCELLED`). Conventional POSIX exit code (128 + signal 2 = 130). Also **every non-error return from a `serve` whose server ran** (FP28 D1). | `_cmd_copy`, `_cmd_serve` |

`serve` returns `130` on **every** path where the server actually ran,
not just an observed `KeyboardInterrupt`. The current uvicorn catches
Ctrl-C internally and returns normally, so a healthy server that the user
stopped reaches the end of `_cmd_serve` indistinguishably from a clean
shutdown — and the only way a long-running server ends today is a signal.
Reporting `0` there would claim a graceful exit the CLI cannot observe.
This deliberately supersedes `docs/specs/P04-http-api.md` § "CLI integration"
(`P04-http-api.md:854-859`), which specified `0` on clean lifespan shutdown before
FP28 D1 measured the behaviour.

**The supersession is reciprocal as of 2026-08-04.** `P04-http-api.md` now states
`130` on every non-error path, records that its own `0` was superseded by
FP28 D1, and has ticked the matching acceptance checkbox. **This spec
remains canonical for `serve`'s exit code** — P04 owns the HTTP contract,
not the process's exit status. **It is canonical for `serve`'s flag
surface too**; `P04-http-api.md` § "Contract" says so and defers here.

`_cmd_serve`'s exit-`1` paths, in the order they are checked:

1. `--port` absent and `$PORT` set and invalid (see § Port).
2. `--config` names a file that does not exist, or the per-user starter
   cannot be created (`cannot create config at`).
3. The web-server packages cannot be imported (`ImportError` on `uvicorn` / `mame_curator.api`): a broken install, since both are core dependencies.
4. `config.yaml` is unreadable, is not a YAML mapping, or its
   `server:` block fails validation (`ConfigError`). Because `load_app_config`
   is deliberately not used here, `cli/` opens and parses the file itself,
   which means it **raises** this error rather than merely catching one.
   The reader is `cli/commands/serve.py:_load_server_config(path: Path) ->
   ServerConfig`; it wraps `OSError`, a file that is not UTF-8 and YAML
   parse errors (through `api.state.read_yaml_mapping`, as
   `load_app_config` does), and re-raises
   `pydantic.ValidationError`, as `api.errors.ConfigError` naming the file
   and the cause. `cli/` re-uses `api.errors.ConfigError` rather than
   defining a `CliError` of its own: the failure *is* an API-config
   failure, the same class the API lifespan raises for the same file, and
   coding-standards §9's "typed exceptions per module" bars raising bare
   `Exception` — not reusing a sibling module's typed error for the exact
   condition it names.
5. Another copy holds this config's data folder and recorded no address, or
   closed before it answered there (§ One copy per data folder).
6. `create_app` raised `ConfigError` / `ParserError` / `FilterError`.
7. The bind raised — `OSError`, or `OverflowError` (a **resolved** port
   outside 0-65535, which can come from `--port` or from `server.port` —
   neither is range-checked, see § Port rules (1) and (3)).
8. uvicorn exited — `SystemExit`, whatever its code (mame-curator-1139).
   uvicorn logs the cause and calls `sys.exit` itself: `1` when the address is
   in use or the privileged port is refused, `3` when the lifespan fails.
   Neither code passes through. `serve` prints one `error:` line and returns 1.
   When the lifespan raised `ConfigError`, `ParserError` or `FilterError`, it
   records that as `app.state.startup_error`. The line then names the config
   file and the cause, and uvicorn's traceback is hidden. Any other lifespan
   exception keeps its traceback, as § "Errors the CLI catches" requires.

## `serve` host, port and browser resolution

> **Status — shipped in full as of 2026-08-04** (mame-curator-1090 wired
> the resolution; mame-curator-1091 closed the nine defects a–i). This
> section was a forward contract until then, with every unbuilt clause
> carrying an inline `PENDING` marker; those markers are gone because the
> code caught up, not because the contract changed.

`_cmd_serve` resolves three settings. They do **not** share one precedence
rule — each is stated in full in its own subsection below, and the
differences are deliberate:

| Setting | Resolution |
|---|---|
| **Port** | `--port` → `$PORT` → `server.port` → `8080`; first present wins. Rules 3 and 4 are one read — see § Port rule 4. |
| **Host** | `--host` → `server.host` → `127.0.0.1`. **No environment layer** — see § Host. |
| **Browser** | Not a chain at all: a config default with a one-way suppress flag and marker. `--no-open-browser` and `LWSM_MANAGED=1` can only turn the open *off*, never on. See § Browser. |

The `config.yaml` layer is the `server:` block, typed by
`api.schemas.ServerConfig` (`host`, `port`, `open_browser_on_start`).

**Edge cases of the block, as `_load_server_config` reads them:**

- No `server:` key, or a `server:` value that is empty or null, reads as
  absent: every `ServerConfig` field takes its default. The read is
  `raw.get("server") or {}`, so any falsy value (`false`, `0`, `[]`,
  `""`) also counts as absent.
- A non-empty `server:` value that is not a mapping (`server: 5`,
  `server: [a]`) fails `ServerConfig` validation: exit 1.
- A key inside `server:` that `ServerConfig` has no field for is dropped,
  and one WARNING names it, as `load_app_config` does for the whole file
  (mame-curator-1131), so a rollback to older code still starts. The API
  lifespan's own `load_app_config` read names it in a second WARNING. A bad
  value for a known key still fails validation: exit 1.
- An empty file parses to null, which is not a mapping: exit 1.

**Only the `server:` block is read here, not the whole `AppConfig`**:
full config validation belongs to the API lifespan. A bad value in another
section therefore gets past this read and fails in the lifespan: exit-`1`
path 8. (Measured 2026-11-02, `filters.region_priority: 5`.)

**The block is read once, and unconditionally** — not lazily when a layer
below the flags turns out to be needed. So a malformed `server:` block
fails the command even when `--host`, `--port` and `--no-open-browser`
are all supplied and nothing from the file would have been consumed. This
is the stricter of the two conforming readings and it is chosen on
purpose: a config the user cannot see is broken is worse than a command
that refuses to start. Under the lazy alternative, the invocations that
supply every relevant flag are exactly the ones that never discover their
config is malformed — and those are the long-lived scripted callers
(`scripts/dev.sh` supplies `--port` and `--no-open-browser`; a supervisor
unit typically supplies all three), i.e. the callers whose config rots
longest before anyone looks at it. A `config.yaml` that is unreadable, is not a YAML
mapping, or whose `server:` block fails `ServerConfig` validation exits
**1** naming the file and the cause.

**"Unconditionally" is about the flags, not about ordering** — the read
still happens after the two checks that precede it. Resolution is
two-staged, and the stages straddle the exit-`1` ordering above:

- **Stage 1** — `$PORT` is validated before any config I/O (exit-`1` path
  1 precedes paths 2 and 4; § Port states the rationale).
- **Stage 2** — the `server:` block is read, only after the config file is
  known to exist and the web-server import has succeeded (exit-`1` paths
  2 and 3), and regardless of which flags were supplied.

**Ownership of the resolution is `_cmd_serve`, not `_resolve_port`.**
`_resolve_port(explicit: int | None) -> int` keeps its current signature
and its current meaning — flag → `$PORT` → `DEFAULT_PORT`. The config
value is **not** threaded into it as a second parameter.

`_cmd_serve` therefore **cannot infer rule (3) from `_resolve_port`'s
return value**: that function returns `8080` identically for "nothing was
set" and for an explicit `--port 8080` or `PORT=8080`, so a
`if port == DEFAULT_PORT: port = server.port` implementation would let
`server.port: 9000` silently beat an explicit `--port 8080` — a
precedence inversion no existing test catches. `_cmd_serve` MUST
re-derive presence directly instead:

**The two stages are two separate statements, and collapsing them into one
`if/else` breaks the stage-1 ordering.** The selection needs `server`, which
only exists after the stage-2 read; but the `$PORT` *raise* must happen before
any config I/O. So the presence test and the validation both run in stage 1,
and stage 2 only picks:

```python
# --- Stage 1: before any config I/O -------------------------------
# Validates $PORT and raises on an invalid one, exactly as today. The
# value is computed here; whether it WINS is decided in stage 2.
port_from_flag_or_env = _resolve_port(args.port)
use_config_port = args.port is None and not os.environ.get("PORT", "")

# ... exit-1 paths 2 and 3, then the server: block read ...

# --- Stage 2: after `server` exists -------------------------------
port = server.port if use_config_port else port_from_flag_or_env
```

`_resolve_port` is called **once**. Note that `port_from_flag_or_env` is
discarded when `use_config_port` is true — that is intentional, and it is what
lets the invalid-`$PORT` error fire before the config-existence check while
still allowing rule (3) to win when nothing was set.

Two existing tests in `tests/cli/test_serve_port_env.py` call
`_resolve_port(None)` and expect `8080` (the `$PORT`-unset and `PORT=""`
cases); they must keep passing unchanged, as must every other
`_resolve_port` caller in that module. An implementer who adds a required
parameter to `_resolve_port` reds all of them (a defaulted one reds none), which is the signal that
this clause was skipped rather than a licence to update them.

**Test surface for the config layer** (`tests/cli/test_serve_config_layer.py`):
a valid `server: {port: 9000}`
with no flag and no `$PORT` binds 9000; the same config with `--port 9500`
binds 9500; the same config with `PORT=9600` binds 9600.

**Two of these cases are the precedence-inversion regression and MUST NOT
be omitted: `--port 8080` against `server: {port: 9000}` binds 8080, and
`PORT=8080` against the same config binds 8080.** Only a flag or env value
*equal to `DEFAULT_PORT`* distinguishes the correct algorithm from the
`if port == DEFAULT_PORT: port = server.port` form — verified by running
both against all six cases: the 9500 and 9600 cases pass under the broken
form too, so a test surface without an 8080-vs-9000 pair ships the
inversion green.

Continuing: `server: {host: 0.0.0.0}` with no
`--host` binds the wildcard; a `server:` block omitting `port` falls to
8080; a `server:` block carrying a key `ServerConfig` has no field for
still starts, the key dropped with a WARNING naming it; an unreadable `config.yaml`, a non-mapping `config.yaml`, and a
`server:` block failing `ServerConfig` validation each exit 1 naming the
file and the cause **even when `--host`, `--port` and
`--no-open-browser` are all supplied**; and a config whose *other*
sections are invalid still reaches `uvicorn.run` (only `server:` is parsed
here; `tests/cli/test_serve_startup_failure.py` pins what the lifespan then does).

### Port

1. **`--port <n>`** — explicit beats implicit. Passed through as given (including `--port 0`, which uvicorn reads as "any free port" — see § Browser for why that value suppresses the browser open); only argparse's `type=int` constrains it. **The 1024-65535 check does NOT apply to the flag** — a caller who names a port explicitly is taken at their word (a privileged port under `sudo` is the motivating case). `$PORT` is not read at all when the flag is present, so a malformed `$PORT` alongside `--port 9000` is ignored, not an error.
2. **`$PORT`** — read only when `--port` is absent. **An unset `$PORT` and a set-but-empty `PORT=""` both count as absent** and fall through to (3); this matches bash's `${PORT:-…}` and is what the two existing `_resolve_port(None) == 8080` tests pin. Otherwise it MUST match `[0-9]+` in full and fall inside **1024-65535, inclusive**. Leading zeros are accepted (`08080` → 8080); a leading `+`, surrounding whitespace, underscores, and non-ASCII digits are NOT — `int()` and `str.isdigit()` both accept some of those, so neither is a conforming implementation on its own.
3. **`server.port`** — read when neither of the above is set. Constrained only by `ServerConfig`'s `int` type, on the same "taken at their word" grounds as (1): a hand-edited config naming port 80 is as deliberate as a typed flag. Because it is unconstrained, it can reach the bind out of range — see exit-`1` path 7.
4. **`8080`** — `ServerConfig.port`'s own default, reached when `config.yaml` has no `server:` block **or has one that omits `port`** (every `ServerConfig` field carries its own default, so a partial block is valid). `serve.DEFAULT_PORT` mirrors it as the fallback for `_resolve_port`'s unit-level callers. **A test MUST pin `serve.DEFAULT_PORT == ServerConfig.model_fields["port"].default` so the two cannot drift** — `tests/cli/test_serve_config_layer.py::test_default_port_tracks_server_config_default`.

A `$PORT` that is non-empty and does not satisfy (2) MUST exit **1** with `error: PORT='<value>' is not a valid port — expected an integer in 1024-65535.` on stderr, where `<value>` is the environment value **verbatim, modulo `repr` quoting** per § "Error messages" — rich markup in it (`[abc]`) MUST be escaped, not interpreted. It MUST NOT fall back to 8080 or to `server.port`, and MUST NOT be allowed to reach argparse (whose `invalid int value:` message omits the range) or the bind call (whose `permission denied` names neither). The check runs **before** the config-existence check, so a bad `$PORT` reports as itself rather than as a missing config.

A port that passes resolution but lies outside the OS socket range (`--port 99999`, `--port -1`, or a `server.port` of either) raises `OverflowError` from `socket.bind`, which is **not** an `OSError` subclass. `_cmd_serve` MUST catch it alongside `OSError` and report exit 1 (both catches live in its `_run_server` helper); letting it escape is the traceback § "Errors the CLI catches" forbids.

**A taken port.** When the port came from (3) or (4) and another program holds it, `serve` uses the first free one of the next ten, and prints one line to stdout naming the taken port and the address it will open. When none of them is free it keeps the first port, so the bind fails and is reported as before.

- **A `--port` or `$PORT` is never swapped:** the user named it. Nor is any port under `LWSM_MANAGED=1`, because LocalWebServerManager's Open button points at the port it knows.
- **The check comes before the one-copy claim, the line after it.** A second launch finds the first copy's port taken, and still hands over silently (§ One copy per data folder), since the first copy's address is in `data/instance.url`.
- **The check binds and lets go.** Another program can still take the port before uvicorn binds; that is the bind failure of exit-`1` path 8.
- Only "in use" and "not permitted" count as taken. Any other failure, such as an unknown host, is left for the bind to report.

**Test surface** (`tests/cli/test_mame_curator_1293_free_port.py`): each rule above against a real listening socket. `tests/cli/conftest.py` makes every other test in the folder see every port as free, so they pass on a machine where 8080 is taken.

### Host

1. **`--host <addr>`**, else 2. **`server.host`**, else 3. **`127.0.0.1`** (`ServerConfig.host`'s default). **`--host` counts as present only when non-empty** — `--host ""` is treated as absent and falls through to (2), matching the current `args.host or "127.0.0.1"`. An empty bind host therefore reaches uvicorn only from `server.host: ""`, which is the one route by which § Browser's empty-string wildcard case arises. There is deliberately no `$HOST` layer: `$PORT` has an environment layer because process supervisors and PaaS runtimes set it by convention, and nothing sets `$HOST` the same way.

### Browser

The browser opens on start iff `server.open_browser_on_start` is true AND `--no-open-browser` was not passed AND `LWSM_MANAGED` is not exactly `1`. LocalWebServerManager sets that marker on what it starts and has its own Open button, so the user picks the browser there; RetroDB and Contact_List do the same. Any other value is the unchanged path. **The flag is a one-way suppression, not a two-way override**: it can turn an open off, and there is deliberately no flag that forces one on against a config saying false. That asymmetry is what lets `scripts/dev.sh` suppress the open without editing anyone's config.

It is opened from a **daemon thread that polls the resolved address until this server answers there**, then calls `webbrowser.open`. A fixed delay is not a conforming implementation: uvicorn runs the application lifespan — which parses a ~48 MB DAT, tens of seconds on a cold cache — *before* it creates the listening socket, so any constant is simultaneously too short on a cold start (the browser shows "unable to connect") and too long on a warm one. Polling makes the open coincide with the port actually accepting.

**A port that accepts is not enough.** Another program, or another copy of this app, may hold it, and this copy is then about to fail to bind. Each `serve` run makes a random value and hands it to uvicorn as the `x-mame-curator-instance` header, which uvicorn adds to every reply. Each poll sends `HEAD /` and opens only when the reply carries this run's value. The value identifies, and guards nothing.

**Poll budget** — all three constants are module-level in `cli/commands/_browser.py` so a test can monkeypatch them:

| Constant | Value | Why |
|---|---|---|
| `_BROWSER_POLL_INTERVAL_S` | `0.1` | Sleep between connect attempts. Without it "polls until it accepts" permits a tight `connect()` loop for the whole giveup window. |
| `_BROWSER_CONNECT_TIMEOUT_S` | `0.25` | Per-attempt socket timeout, for the connection and the reply. Bounds one attempt against a host that blackholes rather than refusing, or a service that accepts and stays silent. |
| `_BROWSER_POLL_TIMEOUT_S` | `300.0` | Total giveup. Sized for a cold-cache DAT parse with headroom. |

The poll is **best-effort and MUST NOT be able to fail the server**: it returns rather than raising on every failure path, never touches the exit code, and the thread is a daemon so a failed open can never hold the process open at shutdown.

**Each non-open outcome logs its own distinguishable line**, so a test can tell them apart and `-v` shows the user which happened. All are `logger.debug` — a browser that did not open is not a malfunction, and § "Logging configuration" pins the default level to `INFO`, so **these lines are observable under `-v` and in caplog, not on a default run**. That is the intended visibility: the URL is already on stdout for the user to click.

| Outcome | Line |
|---|---|
| Poll exhausted `_BROWSER_POLL_TIMEOUT_S` | `browser open gave up: <url> not accepting after <n>s`, also when something else held the port throughout |
| Resolved port is `0` | `browser open skipped: port 0 (bound port not knowable before listen)` |
| `--no-open-browser` passed | `browser open skipped: disabled by flag` |
| `LWSM_MANAGED=1` | `browser open skipped: started by LocalWebServerManager` |
| `open_browser_on_start` false | `browser open skipped: disabled by config` |
| `webbrowser.open` raised | `browser open failed: <exc>` |
| `webbrowser.open` returned false | `browser open failed: no browser could be started` |

**When more than one skip applies, one line is logged**, checked in this order: the flag, then the marker, then the config, then port `0`.

**The browser open is skipped entirely when the resolved port is `0`.** `--port 0` means "any free port", so the port uvicorn actually binds is not knowable to the resolver — the address the poller would be given is unconnectable by construction, and it would burn the full 300 s budget before giving up.

When the bind host is a wildcard, **both the poll target and the opened URL** use `127.0.0.1` instead — a wildcard is an address to listen on, not one every platform can connect to. Polling the wildcard itself would never connect on some platforms and would burn the whole budget. Wildcards are the empty string, `0.0.0.0`, and every unspecified IPv6 form (`::`, `[::]`, `::0`). Any other IPv6 literal gets brackets in the opened URL and none on the socket (`http://[::1]:8080/`).

**A bare `ipaddress.ip_address(host).is_unspecified` is NOT a conforming test** — it raises `ValueError` on the empty string, which is itself one of the wildcard forms, and on any hostname (`--host localhost`, `--host myhost.local`), for which the spec's answer is "not a wildcard". The predicate is:

```python
def _is_wildcard(host: str) -> bool:
    if not host:                       # empty string IS a wildcard
        return True
    try:
        return ipaddress.ip_address(host.strip("[]")).is_unspecified
    except ValueError:                 # a hostname, not a literal address
        return False                   # use it as given
```

**Test surface** (`tests/cli/test_serve_browser.py`): the open is skipped when `open_browser_on_start` is false; skipped when `--no-open-browser` is passed with config true; skipped when `LWSM_MANAGED=1` with config true, and not skipped for any other value of it; skipped when the resolved port is `0`; fires once this server answers at the poll target; does not fire for another program's reply, another copy's reply, or a port that accepts and stays silent; gives up after `_BROWSER_POLL_TIMEOUT_S` (monkeypatched small); each of the outcomes above emits its own distinct line; `_is_wildcard` returns true for `""`, `0.0.0.0`, `::`, `[::]`, `::0` and false for `127.0.0.1`, `192.168.1.5` and `localhost`; and a `webbrowser.open` that raises does not change the exit code.

**Every test-built `serve` Namespace carries `no_open_browser`**, because `_cmd_serve` reads it unconditionally and a missing attribute raises `AttributeError`. `_serve_args` in `tests/cli/test_serve_port_env.py` defaults it to argparse's own `False`; `tests/cli/test_fp28_serve_signal.py` sets it explicitly. Production code MUST NOT paper the gap over with `getattr(args, …, False)`, which would hide a genuinely missing argparse registration.

### One copy per data folder

Two copies sharing one data folder would overwrite each other's edits. So `serve` claims the folder before `create_app`, once the `server:` block is read and the host and port are resolved. The data folder is the one the API uses, `data/` beside `config.yaml` (`api.state.data_dir_for`).

**The claim is an exclusive, non-blocking OS lock on `data/instance.lock`**, held until `_cmd_serve` returns. The OS also drops it when the process dies, so a crash leaves no stale claim. On a claim, `serve` writes the address the browser would open to `data/instance.url`, or an empty file when the port is `0`. When that write fails, the last run's address is deleted.

**When another copy holds the lock, `serve` hands over and starts nothing.** It reads `data/instance.url`.

- **An `http://` address** → it prints `MAME Curator is already running at <url>` to stdout, opens that address in the browser, and exits `0`. The open follows § Browser's three conditions (flag, marker, config), each skip logging its § Browser line.
- **The open waits for the other copy.** A copy claims the folder before it loads its library, so it may not answer yet. The second launch says so once, then polls on § Browser's budget until a reply carries the `x-mame-curator-instance` header, whatever its value. If the lock is dropped first, it prints one `error:` line and exits `1` (path 5). If the budget runs out, it logs § Browser's line and exits `0`. Ctrl-C while it waits exits `130`.
- **No usable address**, which includes one with no valid port → one `error:` line saying MAME Curator is already running with this config, and exit `1` (path 5).

**A lock the filesystem cannot take is not a held one.** When locking fails for any other reason, such as a share that does not support it, `serve` logs a WARNING and runs unlocked. Windows reports both cases alike, so there any failure counts as held.

**Test surface** (`tests/cli/test_mame_curator_1226_single_instance.py`): a held lock with an address exits `0`, prints the address and opens it once, and never creates the app; the open waits for the header, ends when the lock is dropped, and gives up on budget; a failed address write leaves no old address; the flag suppresses that open; a held lock with no address exits `1`; a running `serve` holds the lock and has written its address, and releases the lock when it returns; a lock the filesystem refuses gives a WARNING and the server still runs.

### Entry points

`run.sh` MUST forward `--port "${PORT}"` **only when `$PORT` is non-empty**; with `$PORT` unset it must exec `mame-curator serve` with no port flag, so `server.port` is honoured. Forwarding an unconditional `--port 8080` makes rule (1) fire on every bootstrap and the config layer unreachable through the project's primary entry point.

**Three changes made this work, and omitting the third would have broken the default bootstrap:**

1. Drop the `:-8080` default, so an unset `$PORT` stays empty.
2. **Guard the `$PORT` validation block on `[ -n "${PORT}" ]`.** The check is `if ! [[ "${PORT}" =~ ^[0-9]{1,5}$ ]] || …`, and it never saw an empty string while `PORT=${PORT:-8080}` ran first — but **once change (1) dropped that default, an empty `$PORT` would reach the regex and fail it** (verified in bash: the block then exits 1 with `error: PORT='' is not a valid port`). Left unguarded, change (1) alone makes *every* no-`$PORT` launch abort. An empty `$PORT` skips validation entirely, exactly as it falls through to rule (3) on the Python side.
3. Make the `--port` flag conditional on the same non-empty test.

`tests/tools/test_run_sh_port.py` asserts `"run mame-curator serve"` **with a zero exit code** for both absent and empty `$PORT` (one parametrised case). The exit code is asserted alongside the argv — a `--port`-less serve line and an aborted script are otherwise indistinguishable in the `serve_argv` helper, which returns `None` for both.

`run.sh` still performs its own `$PORT` check before the exec. The two checks are deliberate duplicates across a language boundary: `run.sh` must reject the value before it `exec`s, and it cannot import Python to do so. Its regex carries a `{1,5}` digit bound the Python side does not need — a wider digit string makes `test -lt` error out instead of comparing, which would read as "in range". The **plain-text** messages are identical for every value either check accepts as *reaching* the message. Two axes on which the emitted bytes still differ, neither of which is a defect: the Python side prints through `rich` with `[red]error:[/red]`, so on a tty it carries ANSI styling the bash `echo` does not; and quoting differs for values containing a quote or a newline (bash prints `PORT='<raw>'`, Python uses `repr`). Assert on the text, never on the byte stream.

**`run.sh`'s Python check accepts `python3`, `python3.14`, `python3.13` or `python3.12`**, whichever is 3.12 or newer, because installing `python3.12` beside an older system Python leaves `python3` old. uv finds those names on `PATH` (measured 2026-11-02 with a `python3.13`-only `PATH`). Every refusal prints the install words.

`run.sh` MUST NOT open the browser — `_cmd_serve` does, per § Browser above. The shell script cannot see when the socket starts accepting without polling it in bash, and duplicating the poll across the language boundary buys nothing here (unlike the `$PORT` check, which must happen before the exec).

`run.sh` used to open it from a backgrounded subshell that slept 2 s and then called `xdg-open` / `open`. That block was **deleted** alongside the Python poller — keeping both gives every bootstrap two browser opens, and the blind 2 s sleep was the "Unable to connect" first-load wart the poller exists to fix. `run.sh` keeps an announce line — it is the manual fallback when no opener is available — but **the line had to change, because `URL` is built from `$PORT`.** With the `:-8080` default dropped and `$PORT` unset, `URL="http://127.0.0.1:${PORT}/"` renders as `http://127.0.0.1:/`, and the real port is not knowable to the shell at all once it can come from `server.port`. So:

- **`$PORT` non-empty** — announce as today, `http://127.0.0.1:${PORT}/`. The shell knows the port because it is the one being forwarded.
- **`$PORT` empty** — announce without a URL (`Starting MAME Curator — the address will be printed once the server binds`). `serve` owns the address in this case, and uvicorn already logs `Uvicorn running on http://<host>:<port>` on bind.

Pin both cases in `tests/tools/test_run_sh_port.py`; the existing `PORT=5999` case already asserts `http://127.0.0.1:5999/` is announced, and the empty case must assert that no `http://127.0.0.1:/` appears.

**`run.bat` (the Windows bootstrap) MUST NOT forward `--port` at all.** It runs `mame-curator serve` with no port flag and leaves `%PORT%` in the environment, so `_resolve_port` validates it and an unset `%PORT%` falls through to `server.port`. It has no check of its own: batch has no regex, and `serve` validates before it reads config or binds. It announces `http://127.0.0.1:<PORT>/` when `%PORT%` is defined and the no-URL line otherwise, as `run.sh` does. It does not open the browser. `tests/tools/test_run_bat_port.py` pins this on CI's `windows-latest` leg, and `tests/tools/test_launcher_text.py` pins what can be read as text on every platform.

**How `run.bat` fails.** The Microsoft Store shortcut named `python` counts as no Python: `where` finds it, it prints only to stderr and it exits 9009 (measured 2026-11-02, Windows 10), so an empty answer to the version check prints the install words. A failed `cd`, uv install or `uv sync` prints its own `error:` line and stops, with the failing command's exit code where it has one. Every non-zero exit other than `serve`'s 130 waits for a key when the script was double-clicked, so the window keeps the message. It does not wait from an open Command Prompt, a PowerShell prompt or another program. The test is the command line: only a double-click ends in space-quote (`cmd.exe /c ""path\run.bat" "`). `.gitattributes` keeps the file CRLF, as a precaution for its `goto` labels: an LF copy ran correctly on Windows 10 (2026-11-02).

**The installer.** `run.sh`'s curl flags refuse plain HTTP and TLS below 1.2. `run.bat` sets the same TLS floor; Windows PowerShell has no flag to refuse a redirect to plain HTTP. Neither launcher pins the installer's version or checks a hash of it.

Before mame-curator-1089 `run.bat` forwarded an unconditional `--port`, so a bad `PORT` reached argparse (exit 2) and `server.port` was ignored on Windows. `scripts/dev.sh` passes `--port 8080` and `--no-open-browser` explicitly, for two different reasons: `--port 8080` because Vite proxies `/api` and `/media` to a hardcoded `http://127.0.0.1:8080`, so a developer with `PORT` exported would otherwise move the backend out from under the proxy; `--no-open-browser` because dev.sh already opens the Vite dev server at `:5173`, and a second tab on the backend port is noise.

## Output routing (per coding standards §9)

- **Success / summary output → stdout.** One `rich.console.Console()` (default `file=sys.stdout`) for the user-facing summary lines (`machines: 43579`, `winners: 2847`, `report: report.json`).
- **Errors → stderr.** A separate `rich.console.Console(stderr=True)` for any user-facing error message. Shell scripts using `2>err.log` rely on this; collapsing errors to stdout breaks the pattern.
- **Library code MUST NOT print.** Anything going to the user's terminal goes through one of the two Consoles above (or through `logging`, which the CLI configures in `main()`). `print()` outside `cli/` is a coding-standards violation.

## Error messages

Error messages must be actionable per coding standards §9. At minimum every CLI-surfaced error MUST include:

1. The category prefix (`error:` styled red via rich markup).
2. The offending input identifier — the path the user gave, the URL, the override key, the line number — verbatim, so the user can grep/replace/inspect it without reading any other text.
3. The cause sentence from the underlying typed exception (`DATError.__str__`, `FilterError.__str__`, etc., which already includes the `path=` attribute when the parser sets one).
4. (Where useful) the next user action to take. If the next action depends on configuration the user can change, name the config key.

Example (good): `error: failed to parse /mnt/Games/MAME/foo.zip — DAT zip contains zero .xml files (path=/mnt/Games/MAME/foo.zip). Re-download from <link> or set paths.source_dat in config.yaml.`

Example (bad — bare exception, no path prefix at CLI layer): `error: invalid XML`.

**Every interpolated user-supplied value MUST pass through
`rich.markup.escape`.** `rich` reads `[...]` as a style tag, so an
unescaped f-string prints `PORT='[abc]'` as `PORT=''` — silently deleting
the offending value, which is precisely the part requirement (2) exists to
guarantee. This binds the whole class, not one message: any path, port,
URL, override key or exception string reaching a `Console.print` in `cli/`
is user input for this purpose. Style markup the CLI itself writes
(`[red]error:[/red]`) is not, and is the only markup that should survive.

**Enforced class-wide in every command that prints with markup** (all but
`self-test`, which prints with `markup=False`). Every `Console.print` site
escapes its interpolated values. A user's path goes through one helper,
`shown_path` in `cli/commands/_text.py`. It prints the path in single quotes,
writes a character that cannot be printed as its escape, so a newline cannot
split the line, and escapes it for `rich`. It never reads `PosixPath('...')`,
and a backslash prints once, not doubled as `repr` would (mame-curator-1180). Their
consoles use `soft_wrap=True`, so a long path stays on one line.

## Logging configuration

`logging.basicConfig(...)` is called **inside `main()`** — never at module import. Importing `mame_curator.cli` from tests, the FastAPI application factory, or a Python REPL must not mutate the global root logger. The level is set from `args.verbose`: `DEBUG` if set, else `INFO`. The format string is `"%(asctime)s %(levelname)s %(name)s: %(message)s"`.

## Dispatch pattern

Each subparser registers its handler via `set_defaults(func=_cmd_<name>)` at
the time it is added in `build_parser()`. `run()` then dispatches with a
single `return int(args.func(args))`, after the missing-`func` guard below.
Adding a new subcommand is a two-line
registration in `build_parser()` (the `add_parser()` + the `set_defaults()`)
plus the new `_cmd_<name>` function — no edit to `run()` required.

This pattern is mandatory; the prior `if args.command == "parse"` chain was
acceptable for one subcommand but does not scale and was migrated in
indie-review pass 3 (Tier 1 C1). New subcommands MUST follow the
`set_defaults(func=...)` form.

**Missing-`func` discipline.** `run()` is only reached after argparse has
accepted a known subcommand (`required=True` rejects anything else with
exit code 2 *before* `run()` is called). A code path where `args.func` is
absent therefore means a subparser was added without the matching
`set_defaults(func=...)` call — a developer bug, not a user error. `run()`
MUST raise `AssertionError(...)` in that case rather than returning a
runtime-error exit code; the assertion surfaces the bug loudly in tests
and CI instead of masking it as a silent runtime failure.

## Errors the CLI catches, and the ones it deliberately does not

The CLI is the outermost user-facing layer. It catches the **typed** library
errors (`ParserError`, `FilterError`, `CopyError`, `ConfigError` and their
subclasses) plus the specific stdlib errors a bad user input or a missing
install can reach: `ValueError` from `_resolve_port` (an invalid `$PORT`),
`ImportError` (a broken install), and `OSError`, `OverflowError` and
uvicorn's `SystemExit` around `uvicorn.run`. Each converts into a
`(stderr message, exit code 1)` pair. `KeyboardInterrupt` is also caught
at `_cmd_serve`, but maps to 130 rather than 1 and so is not part of this
class. Every `_cmd_<name>` function wraps its
library call in a `try` that catches the exception classes its phase's
module actually raises.

It does **not** catch bare `Exception`, and a traceback from a *programmer*
error — `RuntimeError`, `AttributeError`, `TypeError` — is an intended
outcome, not a CLI bug (FP28 D2). The distinction is who can act on it:

- **User-caused failure** (bad path, bad port, corrupt DAT, missing config)
  → typed catch, one actionable line, exit 1. A traceback here is a defect:
  it buries the one sentence the user needed under a stack they cannot use.
- **Bug in our own code** → propagate. The stack *is* the actionable
  content, and it is what a bug report needs. Flattening it to
  `error: internal error` discards the only evidence of where it happened.

The practical test when adding a catch: name the exception classes the call
can raise on valid inputs. If the list is "anything", the catch is too wide.

## Out of scope

- Argument parsing for subcommand flags — that's the host module's responsibility (it adds the flags to the subparser).
- Business logic of any subcommand — the CLI dispatches to a one-line library call and prints results; logic lives in the library module.
- Web-server *lifecycle* for `serve` — `_cmd_serve` calls `uvicorn.run` itself and owns only what surrounds it: resolving host/port/browser, and mapping startup failure to an exit code. Everything from the socket inwards — application lifespan, startup/shutdown ordering, request handling — belongs to `api/` and `api/spec.md`.
- Per-phase contract details (how `parse` counts BIOSes, how `filter` orders tiebreakers, etc.) — see the host module's `spec.md`.

## Cold-eyes loop log

Amendments since the last row, none gated by a review (global rule 14, settled 2026-10-31), are in `CHANGELOG.md` and `git log`.

| Loop | Date | Lanes | Severity (verified) | Dimensions | Outcome |
|---|---|---|---|---|---|
| 1 | 2026-08-04 | 3 × general-purpose | C 3 · H 5 · M 7 · L 8 · I 0 (23 verified / 1 unverified) | dim 2×6, dim 5×4, dim 6×5, dim 7×2, dim 15×2, dim 4×1, dim 9×1, dim 10×1, dim 11×1 | 23 fixed. Dominant defect: the whole § "`serve` host, port and browser resolution" was written in present-tense indicative while unimplemented, with no shipped-vs-pending marker — fixed with a status banner plus inline `PENDING` tags. Also fixed: the "same precedence rule" generalisation (false for host and browser), a drift test asserted to exist that does not, the unstated owner of the config layer, and the unstated read discipline for the `server:` block. 1 dismissed (`refresh-snaps` "shipped" is correct — P10 closed 2026-07-02). Surfaced, not fixed: the reciprocal `docs/specs/P04-http-api.md` exit-code edit; two test-module docstrings citing this spec's former section name. |
| 3 | 2026-08-04 | 3 × general-purpose | C 3 · H 4 · M 8 · L 9 · I 0 (24 verified / 0 unverified) | dim 7×6, dim 5×5, dim 4×5, dim 2×4, dim 15×2, dim 6×1, dim 10×1, dim 11×1, dim 1×1 | **Converged-by-cap. 11 fixed, 13 filed as mame-curator-1094.** Origin split: 12 fix collateral vs 8 draft defects — with loop 2's 14-vs-4 that is the "collateral outnumbers draft defects two loops running" trigger, so this run stops rather than looping a fourth time. Fixed (all build-changing): loop 2's normative snippet validated `$PORT` *after* the config read and would have redded the pinned ordering test — restructured into two statements and **verified by executing both forms across all six precedence cases**; the same run proved loop 2's test surface could not catch the precedence inversion it named (the naive `port == DEFAULT_PORT` form passes the 9500 and 9600 cases, and only an 8080-vs-9000 pair reds it). Also fixed: the "one other section carries pending clauses" rule was false — replaced with "grep for `PENDING`"; the `server:` reader was never named though the design requires `cli/` to *raise* `ConfigError`, not just catch it; the class-wide escape rule is violated by four shipped call sites; the dev.sh rationale rested on a flag it does not pass. Remaining tail is MEDIUM/LOW and filed, not lost. |
| 2 | 2026-08-04 | 3 × general-purpose | C 5 · H 3 · M 7 · L 3 · I 0 (18 verified / 0 unverified) | dim 5×5, dim 2×4, dim 6×4, dim 7×3, dim 15×3, dim 10×2, dim 4×2, dim 1×1 | 18 fixed, 1 dismissed. **14 of 18 were loop-1 fix collateral, 4 draft defects** — loop 1 answered prose defects with substantive new contract text, and the new text carried its own. Four were verified by execution rather than reading: `ipaddress.ip_address("")` and `("localhost")` both raise, so the prescribed wildcard predicate crashed on two inputs the same sentence mandated handling; bash rejects an empty `$PORT`, so loop 1's two-step `run.sh` change list would have broken the default bootstrap; only 2 tests (not the stated eleven) call `_resolve_port(None)` expecting 8080; bash and Python agree on leading zeros, confirming the message-parity claim. Both prescribed code blocks now parse, and `_is_wildcard` was run against its own stated test surface. Draft defects fixed: the `setup`/`serve` carve-out to the host-module rule (missed in loop 1), `run.bat`'s second-half divergence under 1090, `PORT=""` presence, the `run()` guard. Dismissed: moving the exit-`1` list out of § "Exit codes" — a structural tidy that would strand § Port's "path 6" cross-references. |
| amend | 2026-10-30 | none — amendment, no reviewer dispatched | — | — | Added the `server:` unknown-key edge case (review-code 2026-10-30 #1, `docs/reviews/review-code-2026-10-30/lane-01-api.md`): `serve` drops keys `ServerConfig` has no field for, as `load_app_config` does (mame-curator-1131). Gated by the next row. |
| 4 | 2026-10-30 | 2 × review-lane (neutral-lane), every lane every question | Q1 2 · Q2 0 · Q3 3 · Q4 0 (1 verified / 4 dismissed) | — (Q-tagged; see Outcome) | review-contract gate on the `amend` row, before implementation. 1 fixed: [Q3] the test surface for the config layer had no case for the new unknown-key edge case; added one (both lanes). Dismissed: [Q1] the bullet is false against `_load_server_config` and its `bogus_key` exit-1 tests — the code change is the build this gate precedes (user ruling 2026-10-30); [Q3] "one WARNING" count and name format — the bullet sits under the edge cases of `_load_server_config`, and no other code binds the log line; [Q3] the mapping check must precede the drop — the neighbouring bullet already fixes the outcome (exit 1), measured `_drop_unknown_keys` raising `TypeError` on `5` and `['a']`, and the existing `server: 3` test reds a drop-first build; [Q1, orchestrator] the § Status banner's "shipped in full" is untrue until the code lands — no built line changes. Mechanical: `doc_integrity` clean, `tests/docs` green. Loop 2 dispatched. |
| 5 | 2026-10-30 | 2 × review-lane (neutral-lane), every lane every question | Q1 2 · Q2 1 · Q3 1 · Q4 0 (2 verified / 2 dismissed) | — (Q-tagged; see Outcome) | Second loop of the row-4 run; **capped (spec cap 2), calm.** 1 fixed: [Q3] "one WARNING" read two ways, since the lifespan's `load_app_config` names the same key again — the bullet now says so, and the test surface says "a WARNING" (both lanes; this reverses row 4's dismissal of the same point). 1 verified, out of radius, handed to the caller to file: [Q1, orchestrator, from a lane's open question] a lifespan failure under `serve` exits 3 (measured: `uvicorn.run` raises `SystemExit(3)` when the lifespan raises), which § Exit codes gives only to `copy`. Dismissed: [Q1] the drop is unbuilt and the `bogus_key` tests pin refusal (both lanes) — the build this gate precedes, user ruling 2026-10-30; [Q2] the all-flags exit-1 test loses its `bogus_key` fixture — no two passages of the document disagree, and the replacement fixture binds no other code. Final-loop share on text this run wrote: 0 of 1 by primary anchor (the bullet is the armed draft; its test-surface echo is this run's). Run share inside the armed span: 1 of 2. The final fix is read by no lane. |
