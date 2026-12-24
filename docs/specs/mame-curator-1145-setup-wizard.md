<!-- ants-spec-format: 1 -->
# mame-curator-1145 — Set up MAME Curator in the browser, one question per screen

**Status:** accepted (2026-10-30); amended 2026-12-04 (mame-curator-1284: Back hidden during the list check and a repeat press's refetch; the save sends only its keys; §4.2, §4.3, INV-10); amended 2026-12-23 (mame-curator-1261: the questions can run again from Settings; §4.6, INV-15, INV-17 to INV-20).
**Kind:** accessibility.
**Source:** ROADMAP mame-curator-1145 (user, 2026-10-30: "That wizard is basically all I wanted right from the beginning.").

**Blocked by:** mame-curator-1144.

**Layman:** A new user answers three questions in large text, in the browser: where their games are, where their game list is, and where to copy to. The Library then works straight away, with no terminal and no restart.

## 1. Goal

A user with no configuration opens MAME Curator and, without a terminal, Settings or a restart, reaches the guide's first question with their games loaded.

## 2. Problem

1. **The guide stops at setup.** `SetupNeededStep` offers only "Open Settings", which is the page the user could not use.
2. **A save does not load the games.** `patch_config` calls `replace_world`, which passes `machines` through, so `setup_required` stays true until the server restarts. A person who started the app by double-clicking has no plain way to restart it.
3. **A same-path save does nothing.** `patch_config` returns early when `new_config == world.config`, so a DAT dropped at the path the config already names is never read.
4. **The launchers ask first.** `run.sh` and `run.bat` run `mame-curator setup` in a terminal when `config.yaml` is absent, so a user who clones the project never reaches a browser wizard. Bundles already reach it: `ensure_starter_config` writes a starter config whose DAT is absent.
5. **The picker speaks jargon.** `strings.settings.fsBrowser*` and `fsGrant*` say "allowlist", "directory" and "dir", and `FsBrowser` lists folders in `text-sm`.

## 3. Scope decisions (agreed with the user)

From the user, 2026-10-30: one question per screen, large text, plain words, nothing extra, and the smallest wizard that reaches a working Library.

Author's calls, open to the cold review and the user:

- **Three questions, four keys.** The roadmap's Layman names three answers and its body names four keys. The fourth, `paths.retroarch_playlist`, becomes `mame.lpl` inside the chosen destination, the example `mame-curator setup` prompts with. Settings can change it.
- **Ending setup mode needs no restart.** §4.1 re-reads the DAT on a save. §8 says why a "please restart" screen lost.
- **The launchers stop asking.** With no `config.yaml`, `run.sh` and `run.bat` go straight to `serve`, which writes the per-user starter config. `mame-curator setup` stays as a command for scripts and for people who want it.
- **No welcome or finished screen.** The wizard's last answer leads straight to "Which games would you like?".
- **Nothing is pre-filled on a first run** (§4.6 for a later one). The starter config's folders are empty ones the app made, so offering them would invite a user to accept a folder with no games.

## 4. Design

### 4.1 Backend: a save in setup mode retries the DAT

In `api/state.py`:

```python
def retry_setup(world: WorldState) -> WorldState:
    """Re-read everything from disk; return `world` unless the DAT now loads."""
```

It calls `build_world(world.config_path)` and returns the result when `setup_required` is false. It returns `world` when the DAT is still unreadable, or when `build_world` raises `ParserError`, `FilterError`, `ConfigError` or `OSError`, logging a WARNING for the raise. `build_world` is used rather than a DAT-only parse because the listxml's driver status and clone data are not held on the world.

In `patch_config`, under the existing `world_lock`:

- The no-op return gains `and not world.setup_required`, so a same-path save still retries (§2.3).
- After `write_yaml_atomic` and `replace_world`, `set_world` runs first, so an unexpected failure in the retry cannot leave the running config behind the file. Then, when `world.setup_required` holds, `retried = await asyncio.to_thread(retry_setup, new_world)`, and `set_world` again when it ended setup mode.
- The reply's `restart_required` means: `server` differs from what this server started with, or a save in setup mode left setup mode on. `GET /api/config` gives the same answer, so a refetch keeps the prompt.
- The reply gains `setup_ended`: true only in the reply to the save that ended setup mode, and in every other reply false. It is independent of `restart_required`, because one save can end setup mode and change `server`.
- A retry that ends setup mode clears any stored INI preview. It was computed from the empty library, and applying it would put its context over the rebuilt one.

Every save in setup mode retries, not only one that changes `source_dat`, for the reason mame-curator-1095 §4.2b gives. This replaces that section's condition. **Restoring a snapshot and importing a backup in setup mode retry the same way**, under the same lock, and their replies carry the same two fields.

`_validate_paths` still skips the DAT check in setup mode, so 1095 INV-9 holds. It gains two refusals:

- Any path holding a NUL byte is refused, in setup mode too, because it would stop the next start. `compose_allowlist` also skips such a path rather than raise, so a config that already holds one still starts.
- When a save changes `source_roms` or `dest_roms`, and the two resolve to the same folder, `paths.dest_roms` is refused with §4.3's sentence. A save that changes neither is not refused, and loading a config never runs this check, so an existing config with the two the same keeps working.

### 4.2 The wizard

```
frontend/src/components/guide/steps/SetupWizard.tsx   replaces SetupNeededStep.tsx
frontend/src/lib/playlistPath.ts                      playlistIn(dest)
```

`GuidePage` renders `SetupWizard` when `setup_required` is true. Each step renders through `GuideStep`, with `stepNumber` and `stepCount={3}`, and uses `GuideAction`. Text lives in `strings.guide.setup`.

| Step | Heading before a choice | Line below it | Heading after a choice | Actions after a choice |
|---|---|---|---|---|
| 1 | "Where are your MAME games?" | "Choose the folder that holds your game files. They are usually .zip files." | "Use this folder for your games?" | "Yes, use this folder", "Choose another folder" |
| 2 | "Where is your game list?" | "This is the file that lists every MAME game. It ends in .xml or .zip, and is often called a DAT file." | "Use this game list?" | "Yes, use this file", "Choose another file" |
| 3 | "Where should copied games go?" | "Choose the folder your chosen games will be copied to. Your original games are not changed." | "Copy games to this folder?" | "Yes, finish setup", "Choose another folder" |

- Before a choice the one action is "Choose a folder" or "Choose a file", which opens `FsBrowser` (`mode="file"` on step 2).
- After a choice the path shows as large text in a `role="status"` element, which is on the page, empty, before the choice, so a screen reader hears the first choice too. Focus moves to the heading. `GuideStep` gains `focusKey?: number`, added to its focus effect's dependencies. The wizard changes it on each choice, so focus moves although the heading stays the same. Cancel leaves focus to the picker, which gives it back to the button that opened it (mame-curator-1206).
- Every step has the exit "Look around on my own". Steps 2 and 3 have Back, which keeps the answers given. Back is hidden while step 2 checks a file, so a late answer cannot land on step 1.
- `FsBrowser` opens at the current answer on steps 1 and 3 and at the home folder if there is none. Step 2 opens at the folder of its current answer, else at step 1's folder, where many users keep the list; the picker draws only the rows near the window, so a big folder is no cost (mame-curator-1208).
- Step 2 asks `GET /api/setup/dat-check` about each chosen file before taking it. The server reads up to the first machine, so it answers at once. A file that does not start as a game list is not taken: the step says §4.3's sentence in a `role="alert"` element and stays unanswered. A file broken further on still passes here and is caught by the save (mame-curator-1208).

### 4.3 The save

"Yes, finish setup" sends one `PATCH /api/config` through `useConfigPatch`, with its toasts off: the wizard says the outcome itself, so a "saved" toast cannot sit beside its alert and a failure is not spoken twice.

```ts
{ paths: { source_roms, source_dat, dest_roms, retroarch_playlist } }
```

`retroarch_playlist` is `config.paths.retroarch_playlist` when `dest_roms` equals `config.paths.dest_roms`, so a user repairing a working setup keeps a playlist they placed themselves. Otherwise it is `playlistIn(dest_roms)`, which joins with the separator `dest_roms` uses and adds none after a trailing one. The server merges the four keys into the saved paths, so the others are kept.

While the save runs, its refetch included, Back and the exit are hidden, the action shows busy, and a `role="status"` element says "Reading your game list. This can take a minute."

| The save's answer | What the wizard does |
|---|---|
| Success, `restart_required` false | `useConfigPatch` has already refetched everything (below). `GuidePage` then sees `setup_required` false and shows the guide's first step, and marks the guide seen. The wizard shows `strings.guide.loadFailed` only if the cached setup check still says `setup_required` once the refetch is over (§6). A reply with `setup_ended` false here is a repeat press after that alert. It names a game list, so the hook refetches again (§4.6) |
| Success, `restart_required` true | Returns to step 2 with `role="alert"`: "That file could not be read as a game list. Please choose another." |
| Refused or failed | Stays on step 3 with `apiErrorMessage` in a `role="alert"` element. Actions and Back return |

Choosing the games folder as the destination is stopped on step 3 before any save, with `role="alert"`: "Please choose a different folder from the one holding your games." The guide's Where step stops it the same way. Both compare the two paths as text, because the page cannot resolve them; the server's refusal (§4.1) catches the same folder reached by another route, and says the same sentence.

`useConfigPatch`'s `onSuccess` refreshes everything when the reply's `setup_ended` is true, or the save named a game list, and reads no cached answer to decide. The mutation therefore stays pending, and the action busy, until the refetch settles or 30 seconds pass, so one hung request cannot leave the wizard busy for ever. A Settings save that ends setup mode refreshes too, and no prompt is needed.

"Everything" leaves out `["updates", "startup"]`, which is one check per session and can wait 30 seconds on a network failure. `useSnapshotRestore` and `useConfigImport` always refresh everything the same way, because both replace most of what the page holds.

Before writing a reply to the cache, these hooks cancel any `["config"]` request still running, so an older answer cannot overwrite it.

The Settings banner for `restart_required` names no false cause. While setup mode is on it says the games are not loaded because a file could not be read, and points at the Paths section. Otherwise it says some settings changed and asks the user to close and reopen the app.

### 4.4 The picker

`FsBrowser` gains `large?: boolean`. When set, all its text is `text-xl`, messages and buttons included, and its rows and buttons are at least `3rem` tall, and it has no small close button. `ConfirmationDialog`, which draws the grant prompt, gains the same prop. The picker and the prompt scroll rather than run off the window, and a long path wraps rather than push a button out of it, for every caller. A path button wraps after a separator where it can. The picker is held near the top of the window, not centred, so a folder's height does not move it. In large, a narrow window keeps its edges small. `FsBrowser` gains `simple?: boolean` too, which leaves out hidden folders and allowed folders whose `source` is `config`, such as the starter config's own. A drive that is also such a folder stays, as a drive. `SetupWizard` sets both. The guide's Where step sets `large`. The title follows `mode`: "Choose a folder" or "Choose a file".

Hidden is the server's word, in `FsEntry.hidden`: a name starting with a dot, Windows' hidden attribute, or macOS's hidden flag. `simple` hides folders only, so a dot-file stays in file mode.

A listing failure is said by the picker alone, with no toast, and a folder that failed or is still loading cannot be chosen. Listings are never treated as fresh, so a folder made elsewhere shows on return. A folder with very many rows draws only those near the window; every row can still be reached by keyboard and by scrolling. While a grant is under way the prompt ignores its buttons and Esc, and keeps focus. Opening a folder from its row puts focus on the new folder's first row, or on Up when it has none, and the current path is read out as it changes (mame-curator-1206).

When choosing a folder, a **New folder** button opens a name box where you are. **Make folder** makes it there through `POST /api/fs/folders`, then opens it, with focus as when a folder is opened from its row; it stays greyed out while the name is blank. A name already taken, or a folder that cannot be made, is said under the box, with no toast, and the picker stays where it was. **Cancel** puts the button back and focus on it. Moving to another folder closes the box (mame-curator-1169).

Settings' Paths tab ends with "Drives and folders the app may use": every `granted` root, then every `missing` one marked "Not there now", or a line saying none has been granted. The app's own folders are not listed, since nothing there can remove them. Each row's **Remove** asks first; confirming sends `DELETE /api/fs/allowed-roots/{id}` and the row goes (mame-curator-1175).

`PathField` opens a file row's picker at the folder that holds the file, which need not exist yet. A field holds typed text only while typing, then shows what is saved, so a path the server refused does not stay in it.

After "Allow", the picker stays open on the allowed folder, for every caller. Today `ConfirmationDialog`'s confirm also calls its `onOpenChange(false)`, which closes the picker. Cancel still closes it.

Its strings change for every caller, to plain words:

| Key | Text |
|---|---|
| `fsBrowserDescription` | "Open folders until you reach the one you want, then choose Use this folder." |
| `fsBrowserDescriptionFile` (new) | "Open folders until you find the file, then press it." |
| `fsBrowserUseDirectory` | "Use this folder" |
| `fsBrowserDirTag` | "folder" |
| `fsBrowserListError` | "This folder could not be opened." |
| `fsBrowserNoFolders` (new) | "No folders here." |
| `fsBrowserOnlyFiles` (new), a folder with files in directory mode | "This folder holds only files, so there are no folders to open. You can still use it." |
| `fsBrowserEmpty`, file mode | "No files or folders here." |
| `fsBrowserUpAtTop` | "Already at the top." |
| `fsBrowserHomeError` | "Your home folder could not be found. Choose a drive to carry on." |
| `fsGrantTitle` | "Allow MAME Curator to look here?" |
| `fsGrantConfirm(path, kind)` | The wording lives in `frontend/src/strings_internal.ts` (`fsGrantConfirm`), which says how wide the grant is. |
| `fsGrantActionLabel(path)` | "Allow {path}" |

### 4.5 The launchers

`run.sh` and `run.bat` lose their "config.yaml — interactive setup if missing" block, and their closing `serve` line is unchanged. `serve` with no `--config` already resolves `./config.yaml`, then creates the per-user starter (`resolve_config_path`, `ensure_starter_config`). A user with a `./config.yaml` sees no change.

### 4.6 The questions again, from Settings (mame-curator-1261)

Settings has a link, "Answer the setup questions again", to `/settings/setup`. `SetupAgainPage` renders the same `SetupWizard` with `again`, which changes this much and nothing else:

- **Every answer is filled in** with the setting in use, marked "In use now" while it is unchanged. The first screen says so, and that nothing is saved until the last question is finished.
- **The way out is "Back to Settings"**, on every screen, a running save included. A save that fails after the user has left says so in a toast.
- **The last question saves only what changed**, in one `PATCH /api/config`. With nothing changed there is no save, and the page says so. The playlist follows the destination only when it sat directly in the old one, as in the guide's Where step.
- **A refused save returns to the question it is about**, with the reason in a `role="alert"` element and every answer kept.
- **A finished run ends on "Your answers are saved."**, not in the guide.

While setup mode is on, `/settings/setup` goes to `/start`, because that run is still the first.

**A new game list takes effect at once.** Outside setup mode the server reads a changed `source_dat` through before saving. One that does not read is a 422 `game_list_unreadable` on `paths.source_dat`, with nothing saved: kept, it would leave the app on the old games and in setup mode at the next start. One that reads is loaded as a new reference file is (`src/mame_curator/api/spec.md`). A list changed on the Paths tab is saved the same way.

## 5. Invariants

- **INV-1** — In setup mode, a save naming a readable DAT loads its games and ends setup mode, with `restart_required` false and no restart.
  *Test:* `tests/api/test_setup_mode.py::test_setup_save_with_readable_dat_ends_setup_mode`, asserting the PATCH reply, then `/api/setup/check` and a non-empty `/api/games`.
  *Breaks when:* `patch_config` keeps only `replace_world`, which passes the empty `machines` through.

- **INV-2** — In setup mode, a save naming an unreadable DAT is kept, setup mode stays on, `restart_required` is true, and stays true on `GET /api/config`. This amends mame-curator-1095 INV-10.
  *Test:* `tests/api/test_setup_mode.py::test_dat_change_requests_restart`, re-pointed at a malformed DAT, and asserting `setup_required` stays true; `tests/api/test_setup_save.py` for the GET.
  *Breaks when:* `restart_required` is computed from the old world, or from `server_changed` alone, or held only in the reply.

- **INV-3** — In setup mode, a save that changes nothing still retries the DAT.
  *Test:* `tests/api/test_setup_mode.py::test_setup_save_same_path_rereads_dat`: start with the DAT absent, write it at the configured path, PATCH the current paths, assert setup mode ended.
  *Breaks when:* the no-op return fires in setup mode.

- **INV-4** — A failure elsewhere in the retry leaves the save kept and the app in setup mode, not a 500. A file that is not valid UTF-8 is such a failure. An unexpected failure still leaves the running config matching the saved file.
  *Test:* `tests/api/test_setup_mode.py::test_setup_save_survives_other_unreadable_input`, with a malformed `overrides.yaml` and one PATCH naming a readable DAT (a bad listxml or reference INI no longer fails the retry, mame-curator-1168 and mame-curator-1200); `tests/api/test_setup_save.py` for undecodable files and for the running config.
  *Breaks when:* `retry_setup` lets a `FilterError` from the overrides escape, a loader lets `UnicodeDecodeError` escape, or `set_world` runs only after the retry.

- **INV-5** — The retry does not run on the event loop, so other requests are answered during a long read.
  *Test:* `tests/api/test_setup_mode.py::test_setup_retry_runs_off_the_event_loop`, patching `build_world` with a recorder that compares its thread with the loop's.
  *Breaks when:* `retry_setup` is called directly from the coroutine.

- **INV-6** — In setup mode `/start` shows the three steps of §4.2 in order, nothing else of the guide is reachable, and `GUIDE_SEEN_KEY` stays unset. This amends mame-curator-1144 INV-14.
  *Test:* `frontend/src/pages/__tests__/GuidePage_setup.test.tsx`, and `GuidePage_entry.test.tsx`.
  *Breaks when:* `GuidePage` renders `GuideSteps`, or `SetupNeededStep`, in setup mode.

- **INV-7** — The answers are saved by exactly one PATCH, sent by the last step, holding all four keys. Leaving early sends none. The playlist follows §4.3's rule.
  *Test:* `GuidePage_setup.test.tsx`, counting PATCH bodies through a full walk, an exit from step 3, a changed destination and an unchanged one.
  *Breaks when:* a step saves its own answer, which `_validate_paths` could refuse because of another path not yet answered; or the playlist is always overwritten.

- **INV-8** — After a successful save the guide's first step shows without a page load. Every query on screen is refetched then, and every other query is refetched the next time it is viewed, the startup update check excepted. The trigger is the reply's `setup_ended`, so a Settings save that ends setup mode does the same, whatever the cached setup check says. The wizard waits at most 30 seconds, and no failure alert appears on a good save.
  *Test:* `GuidePage_setup.test.tsx`, whose setup-check handler flips after the PATCH, `frontend/e2e/setup-wizard.spec.ts`, and `frontend/src/hooks/__tests__/useConfig.test.tsx` for the hook.
  *Breaks when:* only the setup check is invalidated, which leaves the empty games list cached for its `staleTime`; the invalidation lives in the wizard alone; or the trigger reads a cached answer.

- **INV-9** — Step 2 refuses a file that does not start as a game list, with §4.3's sentence. A DAT the save cannot read returns the user to step 2 with the same sentence, their other answers kept. A refused save stays on step 3 and says why in a `role="alert"` element, and Back works again.
  *Test:* `GuidePage_setup_failures.test.tsx`, with a refusing `dat-check`, a reply of `restart_required: true`, a 422 naming `paths.source_roms`, and a 500; `tests/api/test_mame_curator_1208_dat_check.py` and `tests/parser/test_mame_curator_1208_dat_start.py` for the server's answer.
  *Breaks when:* a kept-but-unreadable save is treated as success, or a refused save leaves the step busy.

- **INV-10** — Every step has the exit, steps 2 and 3 have Back, and neither shows during the save or a repeat press's refetch. Back does not show while step 2 checks a file. Focus moves to the heading on each step change and on each choice. Cancel returns focus to the button that opened the picker. The guide's Where step returns focus the same way.
  *Test:* `GuidePage_setup.test.tsx` for the actions and for Cancel, `GuidePage_where.test.tsx` for the Where step's Cancel, and `frontend/e2e/setup-wizard.spec.ts` and `folder-picker.spec.ts` for focus, walking a second choice too, because jsdom does not run the dialog's focus return against the frame `GuideStep` waits for.
  *Breaks when:* the dialog's returning focus lands after the heading's, or a second choice does not change `focusKey`.

- **INV-11** — Choosing the games folder as the destination is refused before any save, in the wizard and the Where step. The server refuses a save that changes either path so that both resolve to one folder, a symlink included, and refuses no other save.
  *Test:* `GuidePage_setup.test.tsx` and `GuidePage_where.test.tsx`, asserting the alert and no PATCH; `tests/api/test_setup_save.py` for the server.
  *Breaks when:* either check is removed, which leaves "All of these are already copied." as the user's only clue; or the server refuses a config that already held the two the same.

- **INV-12** — The wizard's picker asks before looking outside the existing allowed folders, stays open on a folder the user allows, fits the window with its grant prompt whatever the path's length and the text size, shows only what `simple` leaves, and step 2 picks a file. `large` changes only size.
  *Test:* `GuidePage_setup.test.tsx` for a `fs_sandboxed` listing, and `frontend/src/components/settings/__tests__/FsBrowser*.test.tsx` for the title by mode, `large`, `simple` and the open picker after a grant, and `frontend/e2e/setup-wizard.spec.ts` and `folder-picker.spec.ts` for the fit.
  *Breaks when:* the wizard adds its own listing, skips `FsBrowser`'s grant, a confirmed grant closes the picker, or the picker's own buttons or a long path fall outside the window.

- **INV-13** — With no `config.yaml`, neither launcher runs `mame-curator setup`, and both reach `serve`.
  *Test:* `tests/tools/test_run_sh_port.py::test_no_config_goes_straight_to_serve`, running a copy with no config against the stub `uv`, and `tests/tools/test_run_sh_port.py::test_run_bat_never_runs_setup`, reading the script. It lives there because `test_run_bat_port.py` skips itself off Windows.
  *Breaks when:* the block stays in either file.

- **INV-14** — In a real browser against a real server started in setup mode, a new user can walk the three steps with the real picker and reach a Library with games.
  *Test:* `frontend/e2e/setup-wizard.spec.ts` starts its own `mame-curator serve` from a temporary starter config on its own port, with its own origin, so the browser holds no guide key. It uses the fixture DAT `tests/parser/fixtures/mini.dat.xml`.
  *Breaks when:* any link in the journey is missing, which is what the unit tests' fake handlers cannot show.

- **INV-15** — In setup mode, restoring a snapshot or importing a backup retries the DAT exactly as a save does, and says so in `setup_ended` and `restart_required`. Outside setup mode neither retries, though one naming another game list loads it (§4.6). Both hooks refresh everything.
  *Test:* `tests/api/test_setup_save.py`, and `useConfig.test.tsx` for the hooks.
  *Breaks when:* a route keeps only `replace_world`, or a hook refreshes only the snapshots.

- **INV-16** — A snapshot whose files will not load leaves the disk as it was before the restore, so the next save cannot mix the two.
  *Test:* `tests/api/test_setup_save.py`.
  *Breaks when:* the route reloads the files without putting back what it replaced.

- **INV-17** — Run again, the questions hold the answers in use, and keeping them all sends no save.
  *Test:* `frontend/src/pages/__tests__/SetupAgainPage.test.tsx`.
  *Breaks when:* the answers start empty, or a finish always sends a PATCH.

- **INV-18** — Run again, every screen has the way back to Settings, and leaving before the last answer sends no save.
  *Test:* `SetupAgainPage.test.tsx`, and `frontend/e2e/setup-again.spec.ts`, comparing the config file.
  *Breaks when:* a question saves its own answer, or the exit hides during a save.

- **INV-19** — Run again, the save holds only the settings the user changed, and the playlist only when it sat in the old destination. No override, session, note or picture file changes.
  *Test:* `SetupAgainPage.test.tsx` for the save, `tests/api/test_mame_curator_1261_setup_again.py` for the files.
  *Breaks when:* the first run's four keys are sent, which moves a playlist the user placed.

- **INV-20** — Outside setup mode, a save naming another game list loads its games before it answers, and one naming a list that does not read is refused with nothing saved. Neither read runs on the event loop.
  *Test:* `tests/api/test_mame_curator_1261_setup_again.py`, and `setup-again.spec.ts` for the journey.
  *Breaks when:* `source_dat` leaves `state.REFERENCE_PATHS`, or the check is skipped.

## 6. Failure modes

- **The chosen file is not a game list:** INV-9. The user picks again without losing the other answers.
- **The user chooses a wrong games folder:** nothing checks it here. The guide's Check step says "N could not be found in your ROM folder".
- **A folder the user wants does not exist yet:** `FsBrowser` cannot make one, and `_validate_paths` refuses a missing destination. The user makes it elsewhere first. §9 keeps this out of scope.
- **The folder or file vanishes between choice and save:** the save is refused, INV-9.
- **The user closes the page during the read:** the server finishes the save. On the next load, setup mode is already over.
- **The user leaves the wizard during the read,** by the page's other links: the server finishes the save and the wizard's answers are gone. If the list was good, setup mode is over when they return to `/start`, and the hook has already refreshed. If it was not, they get no message, because the wizard that would say it has closed: they return to step 1 with nothing filled in and answer again. Their other answers are saved, and the wizard does not offer them.
- **The setup check fails after a good save, or a refresh takes over 30 seconds:** the query keeps its old answer, so the wizard stays. It then shows `strings.guide.loadFailed` on step 3, and pressing the action again is safe: the server has nothing to change, so the reply says `setup_ended` false, and the wizard repeats the refresh. A check that lands after the 30 seconds still moves the user on.
- **Another input fails during the retry:** an overrides file that went bad after the server started. INV-4 keeps the save and §4.1 asks for a restart. The wizard shows §4.3's sentence, which then blames the wrong file, and the next start fails. A new user cannot reach this, because neither the starter config nor the wizard names those files. §9 keeps the repair out of scope.
- **The listxml is missing or will not parse:** since mame-curator-1168, `build_world` skips it with a WARNING, so the retry and the next start both succeed without its clone data (`src/mame_curator/api/spec.md`, `build_world`).
- **A reference INI is missing or cannot be read:** since mame-curator-1200, `build_world` skips it the same way, so the retry and the next start both succeed without its data.
- **A second tab is open:** its own queries catch up when they next refetch. Nothing else depends on it.
- **A copy is running:** setup mode has no games, so no copy can be.

## 7. Tests

| Invariant | Test |
|---|---|
| INV-1, INV-2, INV-3, INV-4, INV-5 | `tests/api/test_setup_mode.py`, `tests/api/test_setup_save.py` |
| INV-6 | `frontend/src/pages/__tests__/GuidePage_setup.test.tsx`, `GuidePage_entry.test.tsx` |
| INV-7, INV-9 | `GuidePage_setup.test.tsx`, `GuidePage_setup_failures.test.tsx` |
| INV-11 | `GuidePage_setup.test.tsx`, `GuidePage_where.test.tsx`, `tests/api/test_setup_save.py` |
| INV-8 | `GuidePage_setup.test.tsx`, `frontend/e2e/setup-wizard.spec.ts`, `frontend/src/hooks/__tests__/useConfig.test.tsx` |
| INV-10 | `GuidePage_setup.test.tsx`, `frontend/e2e/setup-wizard.spec.ts`, `frontend/e2e/folder-picker.spec.ts` |
| INV-12 | `GuidePage_setup.test.tsx`, `frontend/src/components/settings/__tests__/FsBrowser*.test.tsx`, `frontend/e2e/folder-picker.spec.ts` |
| INV-13 | `tests/tools/test_run_sh_port.py` |
| INV-14 | `frontend/e2e/setup-wizard.spec.ts` |
| INV-15, INV-16 | `tests/api/test_setup_save.py`, `frontend/src/hooks/__tests__/useConfig.test.tsx` |
| INV-17, INV-18, INV-19 | `frontend/src/pages/__tests__/SetupAgainPage.test.tsx`, `frontend/e2e/setup-again.spec.ts`, `tests/api/test_mame_curator_1261_setup_again.py` |
| INV-20 | `tests/api/test_mame_curator_1261_setup_again.py`, `frontend/e2e/setup-again.spec.ts` |

**Existing tests that change:** `test_dat_change_requests_restart` (INV-2), `GuidePage_entry.test.tsx`'s setup case (INV-6), and `FsBrowser.test.tsx`'s literals for the changed strings.

Each new test must be seen to fail before its code exists. `frontend/e2e` runs by hand: `cd frontend && npm run build && npm run e2e`.

## 8. Alternatives considered (and rejected)

- **End on "Please close the app and open it again."** No backend change, and 1095 §4.2b's prompt already exists. It lost because the user may not know how to close a server started by double-click, the browser tab then dies, and the goal is a working Library at the end of the wizard.
- **A restart endpoint.** The server restarting itself differs by bundle, launcher and platform, and the page must then survive the outage. Re-reading in place is one guarded call.
- **Ask a fourth question for the playlist.** "Playlist" needs explaining, most new users have no answer, and Settings can change it.
- **Save each answer as it is given.** `_validate_paths` checks all paths on every save, so one answer can be refused for another's fault, and leaving early would change the config.
- **Pre-fill the starter folders.** See §3.

## 9. Out of scope

- Asking for the optional reference files or `paths.listxml` — deferred; not yet queued. The Library's existing `ListxmlBanner` says what they add.
- Changing the DAT outside setup mode, which still needs a restart (1095 §4.2b) — deferred; not yet queued.
- Refusing a save whose reference INI or `paths.listxml` will not read — not planned: a bad listxml is skipped at startup since mame-curator-1168, and a bad reference INI since mame-curator-1200.
- Removing `mame-curator setup`, which `cli/spec.md` says the browser wizard replaces — it stays for scripts.

## 10. What checks this

| Rule | What catches a breach |
|------|----------------------|
| INV-1, INV-2, INV-3, INV-4, INV-5 | `tests/api/test_setup_mode.py`, `tests/api/test_setup_save.py` |
| INV-6, INV-7, INV-9 | `GuidePage_setup.test.tsx`, `GuidePage_setup_failures.test.tsx` |
| INV-11 | `GuidePage_setup.test.tsx`, `GuidePage_where.test.tsx`, `tests/api/test_setup_save.py` |
| INV-8 | `GuidePage_setup.test.tsx` and `useConfig.test.tsx`, for the refetch; the real journey only by hand |
| INV-10 | Partial: `GuidePage_setup.test.tsx` for the actions; focus is `setup-wizard.spec.ts` and `folder-picker.spec.ts`, which no gate runs |
| INV-12 | Partial: `GuidePage_setup.test.tsx`, `FsBrowser*.test.tsx`; the fit is `folder-picker.spec.ts`, which no gate runs |
| INV-13 | `test_run_sh_port.py` |
| INV-14 | **nothing automatic** — `setup-wizard.spec.ts` runs by hand, because no gate runs `frontend/e2e` |
| INV-15, INV-16 | `tests/api/test_setup_save.py`, `useConfig.test.tsx` |
| INV-17, INV-18, INV-19, INV-20 | `SetupAgainPage.test.tsx`, `test_mame_curator_1261_setup_again.py` |
| The words and the large text suit this user | **nothing** — only the user can judge this, on the running app |

## 11. Cross-doc impact

- `CHANGELOG.md`: a user-facing entry.
- `docs/help/01-getting-started.md` and `04-command-line.md`, `README.md`: first run happens in the browser.
- `docs/specs/mame-curator-1144-guided-library.md` §4.8 and INV-14, `docs/specs/mame-curator-1095-desktop-bundles.md` §4.2b and INV-10: a pointer to this spec.
- `src/mame_curator/api/spec.md`: `patch_config`'s setup-mode behaviour and `build_world`'s callers. `src/mame_curator/cli/spec.md`: `setup` stays beside the browser wizard.

## 12. Cold-eyes loop log

Rows live in `../reviews/mame-curator-1145-setup-wizard-loop-log.md`.

## 13. Migration / compatibility

No config or file format changes. The Backup export file does not change: `setup_ended` is on the HTTP reply only, which `versioning-overrides.md` says is not a breaking surface. `restart_required` keeps its type and its meaning for the Settings banner, is now false when a setup-mode save ends setup mode without changing `server`, and is now also reported by `GET /api/config`. A user with a `./config.yaml` is unaffected by §4.5. A user who runs `./run.sh` with none now gets the per-user config rather than one in the project folder.
