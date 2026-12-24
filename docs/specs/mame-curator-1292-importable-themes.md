<!-- ants-spec-format: 1 -->
# mame-curator-1292 — Let people make their own themes and import them

**Status:** accepted (2026-12-22).
**Kind:** feature.
**Source:** ROADMAP mame-curator-1292 (user, 2026-12-22).

**Pairs with:** mame-curator-1039 (quality pass on the built-in themes).

**Layman:** Make your own colour scheme in a small file, or use one somebody shared, and load it into the app.

## 1. Goal

A user saves a starter file, changes its colours in any text editor and imports it. The app shows the theme straight away and goes back by itself unless the user keeps it. The same file works on another person's copy, and in later versions. A Help page explains each step.

## 2. Problem

1. **Themes are fixed.** `UiConfig.theme` (`src/mame_curator/api/schemas.py`) is a closed list of six names. `ThemeNameSchema` (`frontend/src/api/schemas.ts`) repeats it, and `index.css` holds the colours.
2. **Adding names to that list breaks going back a version.** A value outside the list refuses the whole `config.yaml` at start (`test_a_bad_value_for_a_known_key_still_refuses`). An unknown *key* is dropped with a warning (`normalise_raw_config` in `api/state.py`), in v1.4.0 and later. Older releases refuse either.
3. **Some colours follow the computer, not the theme.** `index.css` does not define `dark:`, so Tailwind uses the computer's own light or dark setting (`prefers-color-scheme`; probed on 4.3.5, 2026-12-22. Source: <https://tailwindcss.com/docs/dark-mode>, read 2026-12-22). A light theme on a computer set to dark gets the dark styles.
4. **The red button ignores its text colour.** The `destructive` variant in `components/ui/button.tsx` draws `text-white`, and `dark:bg-destructive/60` fades its fill. A contrast check on the file's two colours would describe a button the app does not draw.

## 3. Scope decisions (agreed with the user)

Decided by the user, 2026-12-22:

- A theme is a data file of named colours plus corner roundness. Never CSS, fonts or pictures.
- The first version is file-based, with a Help page as the guide. An in-app editor is a later item.
- An import whose main text is nearly invisible is refused, saying what to fix. Any other hard-to-read pair imports with a warning.

Confirmed by the user, 2026-12-22:

- "Main text" is `foreground` on `background`. "Nearly invisible" is under 3:1 (§4.2).
- Three built-in themes get black text on red buttons (§4.1).
- Importing a theme, or a backup holding one, replaces a saved theme of the same name. A theme file's preview says so first; a backup import does not ask. Editing a file means importing it many times, and each import would otherwise leave a copy.

## 4. Design

New code goes in new modules: `api/themes.py` (format, contrast, storage), `api/schemas_themes.py`, `api/routes/themes.py`, and new frontend components and a hook. `App.tsx` and `SettingsPage.tsx` are already over the size cap in `coding-standards.md` and only mount them.

### 4.1 First: colours that follow the app's theme

In `index.css`:

```css
@custom-variant dark (&:where(:root:not([data-theme="light"]), :root:not([data-theme="light"]) *):not(:where([data-theme="light"], [data-theme="light"] *)));
```

The `:not` part keeps `dark:` styles out of the preview bar (§4.6), which is light inside a dark page.

- The `destructive` button becomes `bg-destructive text-destructive-foreground` and loses `dark:bg-destructive/60`.
- Without the fade, light text on red is about 3.5:1 in `dark` and `pacman` and 4.3:1 in `sf2`. Their `--destructive-foreground` becomes `oklch(0 0 0)`, which gives 5.9, 5.9 and 4.8 (computed from `index.css`, 2026-12-22).
- The `outline` and `ghost` buttons lose their `dark:hover:` fill. It kept the hover text colour but not its background, about 1.1:1 in `neogeo` and `double_dragon`. The theme's `accent` pair is used instead.
- `DryRunModal`'s amber warning takes the normal text colour, in medium weight.
- **Left as they are:** the review icons in `GameCard` (`P14-review-state.md` fixes their colours; shape and label carry the meaning), the amber tint behind `ListxmlBanner` and the `SettingsPage` notice, the dot in `MediaSourceRow` (its label says the same), and the black overlays.
- **The other weak built-in colours belong to mame-curator-1039:** the green or red main button in `light`, `double_dragon` and `sf2`, and the red button in `light`. This item does not make them worse.

### 4.2 The file

UTF-8 JSON, at most 16 KiB:

```json
{
  "format": 1,
  "name": "My theme",
  "base": "dark",
  "corner_radius": 8,
  "colors": {
    "background": "#07070c",
    "foreground": "#f1f1f5",
    "card": "#111117",
    "card-foreground": "#f1f1f5",
    "popover": "#111117",
    "popover-foreground": "#f1f1f5",
    "primary": "#09d895",
    "primary-foreground": "#07070c",
    "secondary": "#26262c",
    "secondary-foreground": "#f1f1f5",
    "muted": "#1f1f24",
    "muted-foreground": "#9e9ea5",
    "accent": "#26262c",
    "accent-foreground": "#f1f1f5",
    "destructive": "#f9423d",
    "destructive-foreground": "#07070c",
    "border": "#26262c",
    "input": "#26262c",
    "ring": "#09d895"
  }
}
```

This is also the starter file: the built-in `dark` theme with readable text on red. It raises no warning.

| Key | Rule |
|---|---|
| `format` | The integer 1. Checked first. A higher number: "This theme was made for a newer version of MAME Curator." Missing or anything else: "This is not a MAME Curator theme file." |
| `name` | 1 to 40 characters after trimming, all printable (Python `str.isprintable`) |
| `base` | `dark` or `light`. Decides scroll bars, form controls, toasts and `dark:` styles |
| `corner_radius` | Whole number, 0 to 24: pixels at the browser's normal text size |
| `colors` | Exactly the colour names above, which are `index.css`'s. Each value is `#rrggbb`, either case, stored in lower case |

Every key is required. Unknown and repeated keys are refused. A leading byte order mark is ignored. Text holding U+FFFD, which the browser puts where a file is not UTF-8, is refused before the JSON is read: "Save the file as UTF-8 and try again." Nothing is converted: `#abc`, `red` and `rgb(…)` are refused with an example of the right form.

**Refusal messages** are plain sentences in the error's `detail`. Each names the key and the fix, for example: "card: 'red' is not a colour this app can read. Write it like #ff0000." JSON errors give the line number. At most five problems are listed, all on one line, as `api/spec.md` requires of `detail`. Text quoted from the file is cut to 40 characters and written with Python's `repr`, so it cannot break the line.

**Contrast** is WCAG 2.2's ratio, compared unrounded (Sources: <https://www.w3.org/WAI/WCAG22/Techniques/general/G18> and <https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html>, read 2026-12-22).

- **Refused** when `foreground` on `background` is under **3:1**. That is WCAG's lowest limit for any text, and its limit for a focus outline (Source: <https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html>, read 2026-12-22). The global `:focus-visible` outline is drawn in `foreground`.
- **Warned** when any pair below is under **4.5:1**:

| Text colour | On |
|---|---|
| `foreground` | `background`, `card`, `popover`, `muted` (also covers the focus outline) |
| `X-foreground` | its own `X`: `card`, `popover`, `primary`, `secondary`, `muted`, `accent`, `destructive` |
| `muted-foreground` | `background`, `card`, `popover` |
| `destructive` (error messages) | `background`, `card`, `popover` |

`border`, `input` and `ring` are not checked: they draw no text.

**Later versions** may add optional keys or accept more. They never refuse a file this version accepts.

### 4.3 Storage and choice

- **`data/themes.json`** holds `{"themes": {"<id>": <theme>}}`, each theme in §4.2's shape. An id is 16 lower-case hex digits made by the server. No name or path is built from the file's text.
- **Loading** follows `load_pictures`: a missing file means no themes, silently; an unreadable or invalid one means no themes, with a WARNING. One invalid entry is skipped with a WARNING; the others load. `WorldState.themes` holds the result.
- **Saving** snapshots the current file, then writes it atomically, as `write_pictures` does. An entry that loading skipped stays in the file as it is, so a save never erases a theme a newer version wrote. At most 50 themes; one more is refused as `theme_invalid`, saying to delete one first.
- **`ui.custom_theme: str | None = None`** is a new config key holding the chosen id. `ui.theme` keeps its list. An id with no theme is not an error.
- Choosing an imported theme saves `{custom_theme: id, theme: base}`. Choosing a built-in saves `{custom_theme: null, theme: name}`. So a missing theme, or going back to v1.4.x, shows Dark or Light to match the theme's `base`. This replaces "always fall back to Dark", which would turn a light theme dark.

### 4.4 Routes

```python
class ThemeImport(BaseModel):      # request
    text: str                      # the file's text, unparsed

class ThemeWarning(BaseModel):
    text: str                      # colour name, e.g. "muted-foreground"
    on: str                        # colour name, e.g. "card"
    ratio: float                   # rounded down to one decimal

class ThemeCheck(BaseModel):
    theme: ThemeFile               # §4.2
    warnings: tuple[ThemeWarning, ...]
    replaces: bool                 # a saved theme has this name, ignoring case

class SavedTheme(BaseModel):
    id: str
    theme: ThemeFile
    warnings: tuple[ThemeWarning, ...]

class ThemesListing(BaseModel):
    themes: tuple[SavedTheme, ...]  # by name
```

| Method | Path | Reply | Takes `world_lock` |
|---|---|---|---|
| GET | `/api/themes` | `ThemesListing` | |
| GET | `/api/themes/starter` | the starter file, as an attachment `my-theme.json` | |
| POST | `/api/themes/check` | `ThemeCheck`; writes nothing | |
| POST | `/api/themes` | `SavedTheme`; a same-name theme is replaced and keeps its id | yes |
| DELETE | `/api/themes/{id}` | `ThemesListing` | yes |

- All models are frozen with `extra="forbid"`.
- New errors: `ThemeInvalidError` (422, `theme_invalid`) and `ThemeNotFoundError` (404, `theme_not_found`). Each gets a `byCode` entry, as `api/spec.md` requires. For `theme_invalid` the page shows `detail` instead, through `apiErrorDetail`.
- `POST /api/themes` checks the text again. It never trusts an earlier check.
- `OriginGuard` already refuses another site's request to any `/api/` path. No change is needed.

### 4.5 Showing a theme

`ThemeProvider` sets `data-theme` to the theme's `base`, then sets each colour and `--radius` (`corner_radius / 16` rem) on `<html>` with `style.setProperty`. Going back to a built-in removes exactly those properties, because `applyTextSize` keeps the text size in the same `style` attribute.

`data-theme` already sets `color-scheme`, so form controls follow. `sonnerThemeFor` takes the base. With corner radius 0, `--radius-sm` computes below zero and is treated as 0 (Source: <https://www.w3.org/TR/css-values-3/>, range checking, read 2026-12-22).

**First paint:** the page starts dark until the config loads, as it does today for every built-in but Dark. An imported theme appears once the theme list has loaded too; until then its base shows. Not improved here (§9).

### 4.6 Importing, previewing and choosing

**Settings → Interface** gains a Theme section: the existing `ThemeSwitcher`, **Import a theme**, **Save a starter file**, a link to the Help page, and each imported theme with a **Delete** button that asks first. `ThemeSwitcher`, here and in the Library header, lists imported themes under "Your themes".

**Import** refuses a file over 16 KiB before reading it, then posts its text to `/api/themes/check`. A refusal shows on the page, beside the button. Otherwise the preview starts. Picking an imported theme in `ThemeSwitcher` starts the same preview. A built-in applies at once, as now.

**The preview** changes the page's colours and saves nothing. A bar fixed to the bottom of the window shows:

- the theme's name, and that a theme of that name will be replaced, when so;
- each warning, for example "muted-foreground on card: 2.1, aim for 4.5";
- the seconds left, starting at 60;
- **Keep this theme**, **Go back**, and **More time**, which restarts the 60 seconds.

Rules for the bar:

- It carries `data-theme="light"` and sets its own background and text from it. The page's inline colours do not reach inside, so it stays black on white, focus outline included.
- It is a labelled, non-modal dialog above everything else, so the user can visit other pages while it is open. It scrolls inside itself when text is large.
- Focus moves to **Go back** when it opens, and returns to the control that started it when it closes, or to the page itself when that control has gone. Escape inside the bar goes back. The countdown is announced at the start and at 20 seconds, not every second.
- Time running out, Go back, or reloading the page all restore the saved theme. Starting another preview restarts the bar with that theme.
- **Keep** stops the clock. Go back still works while it saves, and puts the earlier choice back. A theme deleted in the meantime cannot be kept, and the bar says so. For an import it saves the theme, then saves the choice. If the theme save fails, the saved theme comes back. If only the choice save fails, the page shows the choice the server still holds; when the import replaced the theme in use, that is its new version. Either way the error shows on the page.

### 4.7 Backup and snapshots

- **Snapshots:** `themes.json` joins `persist.user_files`, so restore, update rollback and import cover it. `restore_config_snapshot` reloads it. A snapshot from an older release leaves it alone.
- **Export:** `ConfigExportBundle` gains an optional `themes`, holding the whole `themes.json` object, only when there are themes. A release without this item refuses a backup with themes, as with `pictures`. v1.4.x refuses every backup from this release anyway, because its import refuses newer config keys, so the exported config keeps `ui.custom_theme`.
- **Import:** themes in the backup are added under their own ids. One replaces any saved theme with the same id or, ignoring case, the same name, so names stay unique and the backup's own choice still finds its theme. Every other theme stays. An invalid one refuses the whole backup, with nothing written. The limit of 50 applies only to `POST /api/themes`.

### 4.8 Build slices

Each slice ships alone and leaves the app working. A frontend change includes its rebuilt `frontend/dist`.

1. **Colours follow the theme** (§4.1). INV-1, INV-2.
2. **Server** (§4.2 to §4.4, §4.7), plus the matching frontend types and schemas, because `UiConfigSchema` refuses a key it does not know. INV-3 to INV-9.
3. **Frontend** (§4.5, §4.6, without the Help link). INV-10 to INV-13.
4. **Help page** `docs/help/06-themes.md`: the steps, what each colour paints, how to pick a colour code, what the warnings mean. The Settings link to it comes with this slice. It uses lists, not tables, because `render_markdown` renders plain CommonMark. INV-14.

## 5. Invariants

- **INV-1** — `dark:` styles depend only on `data-theme`, never on the computer's setting.
  *Test:* `frontend/src/__tests__/theme_css.test.ts` compiles `index.css`'s variant line with Tailwind and finds no `prefers-color-scheme`.
  *Breaks when:* the `@custom-variant dark` line is removed.
- **INV-2** — The red button draws `destructive-foreground` on unfaded `destructive`, and that pair is at least 4.5:1 in `dark`, `pacman` and `sf2`.
  *Test:* same file: the button's classes, and the ratio computed from `index.css`.
  *Breaks when:* `text-white` or `/60` returns, or one of the three values reverts.
- **INV-3** — Trust boundary: only a file meeting every rule in §4.2 is accepted, and each refusal is a 422 `theme_invalid` whose `detail` is §4.2's message.
  *Test:* `tests/api/test_mame_curator_1292_theme_file.py`, one case per rule, including a CSS string as a colour, a repeated key, a newer `format`, a U+FFFD in the name, deeply nested JSON and an over-size file.
  *Breaks when:* a value such as `red;}body{` passes, or a bad file gives a 500.
- **INV-4** — The colour names are the same in the server, `schemas.ts` and every theme block of `index.css`.
  *Test:* same file, reading both frontend files.
  *Breaks when:* a colour is added to one place only.
- **INV-5** — `foreground` on `background` under 3:1 is refused. Any listed pair under 4.5:1 that is not refused, that one included, gives one warning and still imports. The starter file gives none.
  *Test:* same file: one case each side of both limits, and one failing case per pair.
  *Breaks when:* a pair is missing from the check, or a ratio is rounded before it is compared.
- **INV-6** — `check` writes nothing. A save writes `themes.json` under a server-made id after snapshotting the old file, and a same-name save keeps the id.
  *Test:* `tests/api/test_mame_curator_1292_theme_routes.py`, with a theme named `../../config`.
  *Breaks when:* the name reaches a path, or a re-import adds a second copy.
- **INV-7** — A missing or damaged `themes.json`, one invalid entry, or a `custom_theme` with no theme never stops the app or hides a valid theme.
  *Test:* same file, rebuilding the world from each.
  *Breaks when:* one bad entry empties the list, or an unknown id fails validation.
- **INV-8** — v1.4.x, which has no `custom_theme`, still loads the config.
  *Test:* same file: every config this item writes has a `ui.theme` from the six-name list. `test_mame_curator_1131_unknown_config_keys.py` already covers the dropped key.
  *Breaks when:* an id is written to `ui.theme`.
- **INV-9** — Export holds `themes` exactly when there are some. Import adds or replaces them and leaves every other theme. An invalid one changes no file. Restore returns the snapshot's themes.
  *Test:* `tests/api/test_mame_curator_1292_backup.py`.
  *Breaks when:* a backup from an earlier release clears the user's themes.
- **INV-10** — An imported theme sets every colour and the radius on `<html>`. A built-in chosen afterwards leaves none of them and keeps the text size.
  *Test:* `frontend/src/components/layout/__tests__/ThemeProvider.test.tsx`.
  *Breaks when:* the whole `style` attribute is cleared, or one property stays.
- **INV-11** — With no theme for the chosen id, or a failed theme list, the page shows `ui.theme`.
  *Test:* same file.
  *Breaks when:* the page waits for ever or shows no theme.
- **INV-12** — A preview sends no save until **Keep**. Time out, **Go back** and Escape each restore the saved theme and return focus. A failed theme save restores it too. After a failed choice save the page shows the choice the server holds.
  *Test:* `frontend/src/components/layout/__tests__/ThemePreviewBar.test.tsx`, with fake timers and recorded requests.
  *Breaks when:* the choice is saved on pick, or the timer dies on a page change.
- **INV-13** — The bar's colours, focus outline included, do not depend on the previewed theme.
  *Test:* `frontend/e2e/themes.spec.ts`: import a theme whose card, button and popover pairs are all unreadable, read the bar's computed colours, then go back with the keyboard alone.
  *Breaks when:* the bar loses its own `data-theme`, or inherits the page's text colour.
- **INV-14** — The Help page names every colour in the format, and its example file imports.
  *Test:* `tests/docs/test_mame_curator_1292_theme_help.py`.
  *Breaks when:* a colour is added without explaining it.

## 6. Failure modes

- **The user picks the wrong file**, such as a Backup: it has no `format`, so the answer is "This is not a MAME Curator theme file."
- **The file is saved in another encoding:** the browser reads files as UTF-8 (Source: <https://developer.mozilla.org/en-US/docs/Web/API/Blob/text>, read 2026-12-22), so any other encoding's accented letters arrive as U+FFFD and the file is refused (§4.2). The Help page says to save as UTF-8.
- **The theme is saved but the choice is not** (a games folder is missing, so `patch_config` refuses): the theme stays in the list and the error shows. It is unused, unless it replaced the theme in use.
- **The theme in use is deleted, here or in another tab:** the page shows its base.
- **A damaged `themes.json` is followed by an import:** the snapshot taken first keeps the damaged file when it can be read.

## 7. Tests

§5 names the test for each invariant. Each must be seen to fail before its code exists. Existing tests to update: `test_mame_curator_1251_value_lists.py` (it compares every frontend `z.enum`, so `base` needs a pair), the `ThemeSwitcher`, Settings and strings tests, config fixtures that gain `custom_theme`, and the count pins in `tests/docs/test_ds05_test_count_stable.py`.

**By hand:** in a browser at 200% text, import the starter file with one colour changed, let the preview run out, import again and keep it, restart, then delete it.

## 8. Alternatives considered (and rejected)

- **Widen `ui.theme` to any string.** An older release would refuse to start (§2 item 2).
- **One file per theme in a folder.** Snapshots, restore and backup all work on a fixed list of single files.
- **Save on import, then preview.** Re-importing the theme in use would change the page with nothing to go back to.
- **Accept `rgb()`, `oklch()` and colour names.** More forms to explain, check and support for ever. Any colour picker gives `#rrggbb`.
- **Fewer colours, the rest worked out.** The rules for working them out would become part of the format for ever.
- **Let colours be left out and take the base's.** A later change to a built-in would change people's themes.

## 9. Out of scope

- An in-app colour editor — deferred; not yet queued.
- The other weak built-in colours — tracked by mame-curator-1039.
- Showing the right theme from the first paint, for built-ins too — deferred; not yet queued.
- Saving an imported theme back to a file — deferred; not yet queued.

## 10. What checks this

| Rule | What catches a breach |
|------|----------------------|
| INV-1, INV-2 | `frontend/src/__tests__/theme_css.test.ts` |
| INV-3, INV-4, INV-5 | `tests/api/test_mame_curator_1292_theme_file.py` |
| INV-6, INV-7, INV-8 | `tests/api/test_mame_curator_1292_theme_routes.py` |
| INV-9 | `tests/api/test_mame_curator_1292_backup.py` |
| INV-10, INV-11 | `ThemeProvider.test.tsx` |
| INV-12 | `ThemePreviewBar.test.tsx` |
| INV-13 | `frontend/e2e/themes.spec.ts` |
| INV-14 | `tests/docs/test_mame_curator_1292_theme_help.py` |
| §4.2: later versions still accept today's files | Partial: the starter file is a test case; other accepted files are not |
| §4.2: the pairs match what the app draws | **nothing** — faded colours, such as inactive tabs, are not measured |

## 11. Cross-doc impact

- `src/mame_curator/api/spec.md`: routes, errors, `WorldState`, snapshot and backup lists.
- `docs/specs/P06-frontend-mvp.md` § Themes and `docs/design.md` § Look and feel: imported themes; Settings now has a theme choice.
- `docs/specs/P04-http-api.md` and `config.example.yaml`: `ui.custom_theme`.
- `docs/standards/versioning-overrides.md` item 2: the theme file is a surface people keep and share.
- `docs/help/02-choosing-games.md`: a pointer to the new page. CHANGELOG.

## 12. Cold-eyes loop log

Rows live in `../reviews/mame-curator-1292-importable-themes-loop-log.md`.

## 13. Resource cost

At most 50 imported themes of 16 KiB each, held in memory; a backup may add more. No new dependency.

## 14. Migration / compatibility

A MINOR release: one optional config key, one new data file, one optional backup key. Nothing existing changes form.

## 15. Open questions

None. The user settled the last three on 2026-12-22 (§3).
