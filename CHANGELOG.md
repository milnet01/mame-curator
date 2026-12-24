# Changelog

All notable changes to this project are documented here.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

> **Versioning policy.** v1.0.0 shipped at P09 (2026-05-04).
> Subsequent minor releases (`v1.1.0`, `v1.2.0`, …) accumulate
> phase-closing `<ID>-complete` annotated tags between them —
> phase tags mark per-phase ship landmarks but are distinct
> from semver-versioned releases. The CHANGELOG remains the
> authoritative per-phase record; consult
> `git tag --list 'P*-complete' 'FP*-complete' 'DS*-complete'`
> to map phases to commits. Pre-v1 backwards-compatibility
> shims remain explicitly out of scope per coding-standards § 7.

## [Unreleased]

## [1.7.0] - 2026-12-24

**Theme:** Your choices are kept, and large text fits.

### 2026-12-24 Added — Settings (mame-curator-1260, mame-curator-1261)

- **Settings, Media shows how much space downloaded pictures take, and can delete them.** Only pictures the app downloaded are deleted, never your own files, and it asks first.

- **Answer the setup questions again** from Settings, with your answers now filled in. Nothing is saved until the last question, and a new game list is used at once, without a restart.

### 2026-12-24 Fixed — Nothing you just chose is lost (mame-curator-1303)

- **Two quick changes in Settings are both kept.** The second used to undo the first when it came before the first was saved.

- **Your notes open as they are now,** not as they were earlier, so an edit cannot replace newer ones. The box shows how much room is left.

- **The cart follows the version you choose** even when you leave the page at once, and a game whose version you change during a copy stays in the cart.

- **A folder the app needs cannot be left empty by mistake;** the old one comes back and the app says so.

### 2026-12-24 Fixed — The Library shows every game (mame-curator-1304)

- **Marking games as reviewed no longer makes the list skip others.**

- **If more games cannot be loaded, the app says so and offers Try again,** instead of asking again every second.

- **A copy is recognised when you come back to the Library,** so its result is shown and the cart is cleared as you chose. A game you take out of the cart at the last moment is not copied.

- **Start here** begins the guide again when it is already open, and **Copy more games** no longer hides a running copy.

### 2026-12-24 Fixed — The Library stays still (mame-curator-1302, part of mame-curator-1305)

- **A late message no longer pushes the games down** under your pointer.

- **"Keep this theme" and the search button can be read** while the pointer is over them.

### 2026-12-24 Fixed — Everything in reach at the largest text (part of mame-curator-1305)

- **Windows scroll when they are taller than the screen,** so their buttons can always be reached.

- **Large text shows fewer, wider games in a row,** so titles stay readable. A number you set in Settings stays.

- **Screen readers read out a game's warnings and review marks,** and each page has its own title.

- **Keyboard focus stays where you were** after you remove a game from the cart, clear the filters, delete a session or close the copy preview.

### 2026-12-24 Changed — Easier to read (mame-curator-1296)

- **Words and failure messages stand out better** in five of the six themes. Every main page is now checked for reading and contrast faults before each release.

### 2026-12-24 Fixed — Settings at the largest text (mame-curator-1260)

- **The Settings tabs and the picture sources wrap** instead of running off a small window.

### 2026-12-24 Fixed — Backups, copying and pictures (mame-curator-1297, mame-curator-1298, part of mame-curator-1300)

- **Importing a Backup file no longer changes which RetroArch program and core the app starts.** Those stay as they are on this computer.

- **A copy that brings no game keeps your playlist,** even when it was told to overwrite it.

- **Saving a note keeps a snapshot first,** and restoring a snapshot with a damaged themes or pictures file is refused, so your good files stay.

- **Look for a picture again** asks each site again instead of repeating its last "no".

- **On the command line,** a copy from a folder to itself is refused, and Ctrl-C stops a copy cleanly.

## [1.6.0] - 2026-12-24

**Theme:** Make it yours, and copy more safely.

### 2026-12-23 Fixed — Copying is safer (mame-curator-1291)

- **Copying again no longer resets your RetroArch playlist.** The core you chose for each game, the playlist's settings, and changes you make while a long copy runs are all kept, and so are entries the app does not understand. If your ROM folder has moved, an entry follows its game.

- **One unreadable game file no longer stops the whole copy.** It is reported as failed and the rest are copied.

- **Warnings from a copy are now shown** when it finishes or stops, in the Library and in the step-by-step guide.

- **Undoing a copy or replacing a game no longer fills the app's own drive.** If the files do not fit in the recycle folder, they stay where they are and the app says so. A game that is part of the same copy is never recycled.

- **Files left half-copied by a crash are removed** by a later copy, once they are a day old.

- **If the page loses touch with a running copy, Pause and Stop come back by themselves,** and the cart is emptied when that copy succeeds.

- Progress counts skipped and empty files, a slow browser no longer shows the wrong paused state, and a failed copy names the file that caused it.

### 2026-12-23 Fixed — Settings, folders and backups (mame-curator-1291)

- **If saving a setting, a choice or a backup fails part-way, your files stay as they were.** Two saves at the same moment each keep their own snapshot.

- **A network drive that stops answering no longer freezes the app.** A drive that is slow to wake no longer locks you out of your own games folder.

- **On Bazzite and similar systems the folder picker now lists your game drives,** and folders under `/srv`, `/opt` and `/usr/local` can be used.

- **The folder picker refuses the whole disk and the system's own folders,** and an imported backup cannot open them either. It says when a folder is too big to show in full.

- **Choosing a version no longer puts the same game in the cart twice.** Notes are saved when you close the panel with Esc, and a session's window stays open if saving it fails.

- **A guide choice that could not be saved after you left the guide now tells you.**

- A saved language that is no longer in the language list can be switched off. The "Check for INI updates on startup" switch is gone, because nothing used it.

### 2026-12-23 Fixed — Easier with a keyboard, a screen reader or large text (mame-curator-1291)

- **Keyboard focus stays where you were** after you remove or reorder something in Settings, and the picture list stays in place while it is read again.

- **Long names on the Stats page are shown in full,** and the cart's buttons wrap instead of running off the screen.

- **The update message and the "New session" hint stay until you close them.**

- An empty Library offers Reset filters. The "handled" count covers every game your filters match. Ctrl+Home and Ctrl+End jump to the first and last game.

- Screen readers now hear what the year handles, the Layout and Theme buttons, the featured tiles and each card's Add button are for.

### 2026-12-23 Changed — Setup and the step-by-step guide are easier to follow (mame-curator-1294)

- **"Which type?" is a short list now.** It asks for the main type, such as Shooter, and then offers every kind of it or just one. Machines that are not arcade games, such as calculators, come last.

- **An empty Library says when setup is not finished,** and takes you back to it. It no longer blames your filters.

- **The guide says when a reference file could not be read,** not only when it is missing. It no longer calls the MAME listxml missing when you moved it while the app was running.

- **"Stop the copy?" is in large text,** like the guide around it.

- **A copy made without the MAME listxml shows one line about BIOS files,** not one for every game.

### 2026-12-23 Fixed — Pictures, downloads and starting up (mame-curator-1291, mame-curator-1295)

- **Opening MAME Curator twice while it is still starting now waits until it is ready,** instead of showing "unable to connect". If the app has stopped, opening a page shows the app's own message, not the browser's error page.

- **An artwork folder that cannot be read no longer breaks game cards,** and games are looked up again after you correct a rejected MobyGames key.

- **A full disk stops a download at once.** What a stopped download leaves behind is cleaned up by a later one. An update that fails because git is too old names the version it needs.

- `run.sh` explains what to do when Python does not run or uv cannot be downloaded, and accepts a `PORT` with leading zeros. `run.bat` works when your Windows folder name holds a `!`.

- The Linux download is built with a fixed, checked version of its start-up program.

- **On the command line:** `copy --config` uses the app's own recycle folder and activity log, and `copy` says which data folder it uses. `copy --dry-run` writes nothing to the log. `refresh-inis` and `setup --force` leave the settings alone while the app runs. `setup` saves full paths. Damaged input files give one clear line.

### 2026-12-24 Fixed — The Linux download can open your browser and RetroArch again (mame-curator-1299)

- **On some Linux systems, such as openSUSE Tumbleweed, the AppImage could not open your browser or start RetroArch.** It passed its own copies of system files to every program it started, and those programs could crash. They now use the system's own files.

### 2026-12-23 Changed — Damaged or unusual files are refused (mame-curator-1291)

- **An `overrides.yaml`, `sessions.yaml` or `state.yaml` that uses YAML aliases (`*name`) is refused,** as is an INI file over 64 MiB. The app never writes either; this matters only if you edited a file by hand.

### 2026-12-23 Changed — The app starts when another program uses its address (mame-curator-1293)

- **MAME Curator now opens even when another program, such as qBittorrent, already uses port 8080.** It takes the next free port, opens your browser there and says which address it uses. A port you name yourself is still used or refused, never swapped.

### 2026-12-23 Added — Make, import and share your own themes (mame-curator-1292)

- **You can now make your own colour theme, or import one somebody shared.** Under Settings → Interface, save a starter file, change its colours in a text editor and import it. You try the theme on first, and your earlier colours come back after 60 seconds unless you keep it. The app warns you about words that would be hard to read. Help → "Themes and your own colours" explains each step and each colour.

- **Settings → Interface now has the theme menu too.**

- **Backups and snapshots include your themes.** A backup that holds a theme does not open in 1.5.1 or earlier.

### 2026-12-23 Fixed — A damaged character in a setting is refused

- **A setting holding half a character, for example from a damaged Backup file, is now refused.** Before, it was saved, and the app could then no longer show its settings.

### 2026-12-23 Fixed — Help pages are easier to read

- **Help pages and release notes now show headings, bullets and numbered steps.** Before, everything looked like plain text. In a narrow window or with large text, the topic list now sits above the page, so no words are cut off.

### 2026-12-23 Fixed — Settings save without internet

- **The app now loads and saves while your computer is offline.** Before, if the connection dropped while the app was open, saving waited until it came back, although MAME Curator runs on your own computer.

### 2026-12-22 Fixed — Colours follow the app's theme (mame-curator-1292)

- **Colours now follow the app's theme instead of the computer's light or dark setting.** The words on a red button are now black in Dark, Pac-Man and Street Fighter II, so they are readable whatever the computer is set to. In Neo Geo and Double Dragon, the words on ordinary buttons no longer fade away under the pointer. The warning about missing BIOS files before a copy is now in the normal text colour.

## [1.5.1] - 2026-12-23

**Theme:** Guided from start to finish.

### 2026-12-23 Fixed — 1.5.0 reaches you as 1.5.1

The v1.5.0 tag was pushed but its release was never published: the
Linux AppImage build stopped because a packaging tool, appimagetool,
changed upstream. The build now uses a numbered release of that tool.
This release carries every change listed under 1.5.0 in
[CHANGELOG.md](https://github.com/milnet01/mame-curator/blob/main/CHANGELOG.md#150---2026-12-23):
first-time setup in your browser, a step-by-step guide to a finished
copy, larger text, a simpler Library, and packages updated to close
known security holes.

## [1.5.0] - 2026-12-23

**Theme:** Guided from start to finish.

### 2026-12-22 Security — Packages with known security holes are updated

- **The packages the app uses to serve its pages, download files and show Help and release notes are updated to versions without known security holes.**
  These are starlette, anyio, certifi and dompurify. The tools used only to build and check the app are updated too, among them httpx2, httpcore2, filelock, virtualenv, setuptools, cross-spawn and minimatch.

### 2026-12-22 Fixed — The guide says when a helper file is missing (mame-curator-1144)

- **Straight after setup, the guide now says when the MAME listxml file or the free reference files are missing, what that changes, and links to the part of Settings that adds them.**
  Before, "The best version of every game" could offer every version of a game without a word, some groups and types found nothing, and the check did not say it could not tell which BIOS files your games need.

- **Help → Getting started now says what those files are and how to get them.**

### 2026-12-22 Fixed — A full disk no longer makes finished work look failed (part of mame-curator-1291)

- **When the Activity log cannot be written, a finished copy, app update, rollback or INI refresh is no longer reported as failed.**

- **One damaged line in the Activity log no longer stops the Activity page from loading.**

### 2026-12-07 Security — five holes from the December code review are closed

- **Another website can no longer make the app fetch pictures or check for updates. On Windows, a network path outside your folders is refused before the app opens it, and a new folder's name cannot put it on another drive. Picture downloads no longer reach machines on your home network by name, and more Windows device names are refused as game names.**

### 2026-12-07 Fixed — A new listxml or INI file in Settings works at once (mame-curator-1257)

- **Choosing a different MAME listxml file, or a different category, language, best-games, mature or series INI file, in Settings now takes effect as soon as it is saved. Before, the app kept using the old files until you restarted it, and Settings said so under the listxml row; that note is gone.**

### 2026-12-07 Fixed — Copies and downloads on Windows survive a virus scan (mame-curator-1287)

- **On Windows, copying a game, saving a picture, downloading an INI file or snap pack, and downloading an app update no longer fail just because a virus scanner or the search indexer looked at the new file at that moment. They wait briefly and try again, as saving your settings already did.**

### 2026-12-05 Fixed — Your game list moves with a new copy folder (mame-curator-1288)

- **Choosing a new copy folder in the guide, on its "Copy them here?" step or under Settings → Folders, now moves the game list (playlist) with it when the list sat in the old folder, as the setup wizard already did. A game list you keep somewhere else, such as RetroArch's own playlists folder, stays where it is.**

### 2026-12-05 Fixed — Cancelling a copy no longer takes away a game you had (mame-curator-1285)

- **When you cancel a copy and ask to remove what it copied, a game whose copy replaced an older version of itself now stays in your games folder, with a note in the report. The older version was already gone, so removing the new one left your playlist naming a game that was no longer there. Games new to the folder are still removed.**

### 2026-12-04 Fixed — Setup wizard buttons (mame-curator-1284)

- **Pressing "Yes, finish setup" again after the games failed to load keeps Back and the exit hidden until the page has caught up, so the wizard no longer looks finished while it is still working.**

- **Back is hidden while the wizard checks the game-list file you chose, so the check's answer can no longer show up on the step before.**

### 2026-12-04 Fixed — A session's year range stays open where you left it (mame-curator-1283)

- **A session saved with the year slider's top end untouched no longer stops at this year; games from later years still show in it. The bottom end works the same way. Sessions saved before keep the range they have.**

### 2026-12-04 Fixed — Library browsing (mame-curator-1283)

- **In walkthrough, clicking away from the games while the next page loads no longer pulls focus back to the games when it arrives.**

- **If loading more games fails, the games already shown stay on screen instead of being replaced by an error panel.**

- **The "Why was this picked?" part of a game's versions panel now says when it is loading and when it could not load.**

- **Clear filters now always empties the search box, even when the words typed in it had not been searched yet.**

- **Typing something that is not a number in a Settings year box no longer turns that year filter off.**

### 2026-12-04 Fixed — Library copy flow (mame-curator-1282)

- **Games added to the cart while a copy runs stay in the cart when the copy ends; only the games that were copied are taken out.**

- **A copy whose window you closed now opens its window again if it ends with something to report, such as a problem.**

- **Dry run now drops a game the library no longer has, and says so, as Copy does, instead of failing the whole preview.**

- **Choosing back the version a cart entry was added as no longer shows it as a different version.**

- **Closing the window of a copy whose connection was lost now checks whether that copy is still running, and picks it up if so.**

### 2026-12-04 Fixed — Settings and marks save in order; one cart across tabs (mame-curator-1281)

- **Two quick changes to a setting now always save in the order you made them, so the last one you chose is the one kept.**

- **Marking a game twice in a row (for example Reviewed, then cleared) now reaches the server in that order, and the mark no longer flickers back while the second change is on its way.**

- **With the app open in two browser tabs, a change to the cart in one tab now shows in the other, instead of one tab overwriting the other's cart.**

### 2026-12-03 Fixed — Recovering from a page that failed to load (mame-curator-1280)

- **When a page cannot load, its error panel now offers "Reload the page" as well as Try again.**

- **A fault in a pop-up notice no longer takes the whole app down.**

- **Pop-up notices use the app's dark theme while settings are still loading, instead of the system theme.**

### 2026-12-03 Fixed — Web-service spec wording (mame-curator-1279)

- **The review-state and web-service specs now describe the Library's game order and the setup checks as the app actually works.**

### 2026-12-03 Fixed — Sturdier picture lookups (mame-curator-1278)

- **Odd data from MobyGames no longer stops a game's card picture loading.**

- **A locked picture cache folder, or a local picture that vanishes or cannot be read, now counts as no picture instead of an error.**

- **Pictures in a Windows network-share folder now show.**

- **A Wikipedia title containing "/" now finds its page.**

- **A MobyGames reply that arrives too slowly is cut off after two minutes.**

### 2026-12-03 Fixed — Safer app updates and rollback (mame-curator-1277)

- **Roll back now asks first, and refuses, changing nothing, when the code has changed since the update.**

- **The way back is saved before an update moves the code.**
  An update cut short still leaves it, and pressing Update again before
  restarting no longer erases it.

- **An INI refresh that fails part-way puts the old files and settings back.**

- **A disk error while checking a downloaded release leaves no half-written file.**

- **A busy or rate-limited download server is retried, waiting as long as it asks, up to a minute.**

- **Checking for updates on the dev channel no longer interferes with an update already running.**

- **Settings → Updates links the release page when the check fails, or when a release has no download for this system or no checksum.**

### 2026-12-03 Fixed — Saving files safely (mame-curator-1276)

- **A disk error while saving settings, a playlist or a cache file now keeps the old file, instead of replacing it with one that may be damaged.**

- **On Windows, a save waits briefly when a virus scanner or indexer is holding the file, instead of failing.**

- **A folder link that points back at itself now gives a clear error on every Python version.**

- **A picture or text download that trickles in for over two minutes is stopped.**
  Before, a server sending a byte now and then could hold the download
  open indefinitely.

- **The MobyGames reply cache is saved the same safe way as other files.**

### 2026-11-30 Fixed — Copy edge cases (mame-curator-1275)

- **The guide's check now says when it could not measure the drive's free space, instead of looking as if there were enough.**

- **Clearing the drive also removes old zips named in capitals, such as PACMAN.ZIP, on Linux and macOS.**

- **Clearing the drive is skipped, with a warning, when the recycle bin is on another drive without room for the old files.**
  Before, it could fill the app's own drive, which stops the activity log and
  settings from saving.

- **The copy check no longer stops with an error when a file vanishes or cannot be read while it looks.**

### 2026-11-30 Fixed — How a copy run ends (mame-curator-1274)

- **A cancelled copy, or one whose playlist cannot be saved, no longer leaves the playlist naming games moved to the recycle bin.**
  Old games are now recycled only after the new playlist is saved, and a
  cancelled copy recycles no old game.

- **Clearing the drive keeps the old file of a game or BIOS the copy could not copy.**
  Before, a BIOS whose new copy failed was removed, which left every game
  that needs it unplayable.

- **A second Cancel no longer undoes a request to remove the copied files, and a game named twice is copied once.**

### 2026-11-30 Fixed — The 2026-11-30 code review's serious findings (mame-curator-1273)

- **"Why this version?" no longer names a version your filters removed.**
  The explanation now uses the filter's own record of which versions
  competed, so a version dropped by a filter is never shown as a
  candidate or a winner.

- **Switching a picture source off in Settings no longer hides it.**
  The source list refreshes after every picture-settings change, so a
  source you turn off moves to the "off" list and can be turned back on.

- **A damaged compressed playlist can no longer use up memory.**
  Both kinds of compressed RetroArch playlist are held to the size their
  header declares, and a header declaring a zero-size chunk is refused.

- **Picture downloads refuse more ways of naming your own computer.**
  Short address forms such as 127.1 and a trailing-dot localhost are
  refused like 127.0.0.1 already was.

### 2026-11-30 Added — Settings shows which MAME version wrote the listxml (mame-curator-1262)

- **Settings → Paths now says which MAME version wrote your listxml file, so a file from a different MAME version than your game list is easy to spot.**

### 2026-11-30 Fixed — A region or picture source written twice in config.yaml (mame-curator-1270)

- **A region or picture source listed twice in config.yaml now keeps only its first place, with a warning in the log, so the Settings reorder lists behave.**

### 2026-11-30 Fixed — An overwrite copy to a FAT or exFAT stick keeps the games it copied (mame-curator-1137)

- **An overwrite copy that clears out old games no longer risks sending a game it just copied to the recycle bin on a USB stick that ignores upper and lower case in file names.**

### 2026-11-30 Added — Notes, "Why was this picked?", the cart's size and two Settings that now work (mame-curator-1249)

- **A game's side panel now has a notes box, saved when you click away, and a "Why was this picked?" section explaining the version in use.**

- **The cart bar shows the total size of the games in the cart, for example "12 games · 1.4 GB".**

- **Settings' "Default sort order" now orders the Library by name, year, maker or rating. "Name" means the game's title, so the Library's usual order is now by title.**

- **Settings' "Show alternatives indicator" now hides or shows the mark on games that have other versions.**

### 2026-11-30 Changed — Each list of choices is written once (mame-curator-1251)

- **The app's pages, theme names, sort orders, cards-per-row values and cart settings are each listed in one place, so the menus and settings cannot fall out of step.**

- **Two new checks fail the build when the app's idea of a server reply, or of a list of allowed values, stops matching the server's.**

### 2026-11-30 Fixed — Updating the app, the snap pack and downloads fail safely (mame-curator-1250)

- **A file the server says is missing (404) is no longer asked for four times over; the download moves straight to the next mirror.**

- **A checksum written in capitals now matches, and a download that cannot be moved into place reports a manual download instead of an error.**

- **The first snap-pack refresh into folders that do not exist yet now works, an interrupted unpack leaves no half-written picture, and the roughly 500 MB pack is deleted once unpacked.**

- **When git itself fails during an update or a roll-back, the app now says so instead of calling it a refused merge.**

- **A roll-back whose record cannot be saved still reports that it rolled back, and a failed app download leaves no partial file behind.**

- **An INI refresh previewed before a settings change asks you to preview again, instead of undoing that change when applied.**

### 2026-11-30 Fixed — Settings saves and the Library year range (mame-curator-1248)

- **Two quick Settings changes no longer undo each other: each change now saves only the setting it changed.**

- **Changing a filter in Settings or the guide, or saving, deleting or switching a session, now refreshes the Library's games, counts and version lists.**

- **A year can be typed in Settings' "Drop games before/after year" fields; it saves once, when you leave the field or press Enter.**

- **Moving only the left end of the Library's year slider no longer hides games from 2026 on; an end left at its edge sets no limit.**

- **A featured tile now shows the same games its count promised, and a session saved without touching the year slider no longer limits years.**

- **A review mark that fails to save now puts back only that game's mark, not marks made on other games meanwhile.**

### 2026-11-30 Changed — Picture and update code tidied (mame-curator-1246, mame-curator-1247)

The 2026-11-11 readability fixes to the code that finds game pictures and downloads updates. Nothing you see changes.

- **The check that only web addresses are downloaded, and the download size limit, now live in one place instead of three.**

- **The picture sources' settings travel as one bundle, so the picture list and the Settings → Media page can no longer read different folders.**

- **Reading a picture site's reply, the list of INI files, and the update channel's branch name are each written once.**

- **Several misleading comments and log labels are corrected, and two tests now check the snap folder and the mature.ini address.**

### 2026-11-30 Changed — App text catalogue comments corrected (mame-curator-1245)

Part 2 of the 2026-11-11 readability fixes to the app's frame, menus and data code. Nothing you see changes.

- **The notes in the files that hold the app's wording now sit on the entry they describe and name all three of those files.**

- **An unused "Could not reach the backend" message is removed; the app already shows its own network-failure message instead.**

### 2026-11-30 Changed — App frame and data code tidied (mame-curator-1244)

Part 1 of the 2026-11-11 readability fixes to the app's frame, menus and data code. Nothing you see changes.

- **Every page's "Loading…" line and every crash panel now come from one shared piece each, so they cannot drift apart.**

- **Showing the server's reason for a refused backup, restore or media key, and reloading the games after a version or picture choice, each happen in one place.**

- **Several misleading names and comments are corrected, and new tests check the crash panel's heading and the loading line.**

### 2026-11-30 Changed — Library, Settings and Help screens tidied (mame-curator-1243)

Part 3 of the 2026-11-11 screen-code readability fixes. Nothing you see changes.

- **The Library and the guide build their copy request in one place, so the two cannot drift apart.**

- **A featured tile's game count asks for its filters the same way every other game search does, and a new test checks it.**

- **The three Settings dropdowns are one shared piece. The rest are corrected comments.**

### 2026-11-26 Changed — Settings and Library screens tidied (mame-curator-1242)

Part 2 of the 2026-11-11 screen-code readability fixes.

- **In Settings, choosing the folder or file that is already saved no longer saves it again. The Paths and Media tabs now share one path field.**

- **A RetroArch or listxml path made of only spaces now counts as not set, as on the Media tab, rather than being saved as spaces.**

- **The Library's search box is one shared piece in both the full and simple views. The rest are corrected comments, clearer names and two renamed files.**

### 2026-11-26 Changed — Guide screens tidied (mame-curator-1241)

Part 1 of the 2026-11-11 screen-code readability fixes.

- **The "Which type of game?" step now says why the list of types failed to load, as every other guide step does, rather than a bare "That could not be loaded."**

- **The folder picker on the copy guide's "Where" step now matches the other guide pickers: it hides hidden folders and the app's own folder shortcuts.**

- **The copy window and the guide's copying step now read a copy's progress from one shared place, so they cannot drift apart. The dry-run window's labels moved into the strings catalogue.**

### 2026-11-26 Changed — The copy code, tidied

- **The copy code is easier to follow** (mame-curator-1240)
  One routine saves files safely, where there were two near-copies.
  One builder makes every copy report, and one step recycles files
  for all three recycle passes. On Windows, settings and playlist
  files are now saved with Unix line endings, which every reader of
  them accepts. A crash report now counts copied bytes the same way
  a finished report does.

### 2026-11-26 Fixed — Starting the server with a damaged config file

- **`mame-curator serve` reports a config.yaml that is not UTF-8 text in one error line** (mame-curator-1239)
  It used to crash with a long error report. It now reads config.yaml
  with the same code the web service uses, so the two cannot drift
  apart again.

### 2026-11-26 Fixed — The Library page: every game, a full cart, and one copy at a time

- **The Library shows every game that matches** (mame-curator-1234)
  It used to stop at the first 200, and the full view gave no sign of
  the rest. More games now load as you scroll, in both views. The
  simple view's "Showing the first … of …" line now reads "N games".
- **Adding one game to a full cart says the cart is full**
  It used to do nothing, with no message. Add all already warned.
- **Copy waits for a dry run to finish**
  Copy stayed available while a dry run was working, so two jobs could
  start.
- **Add all ignores a second press while it works**
  A double press fetched the whole game list twice. The button now
  greys out until it is done, and keeps keyboard focus.

### 2026-11-18 Fixed — The Library page: the cart, the copy window and Retry

- **A card's ✓ Added button takes the game out of the cart** (mame-curator-1233)
  It was announced as "Remove … from cart" but did nothing.
- **You can close the copy window while a copy runs**
  The copy goes on. **Show copy** in the cart bar opens the window
  again, with its Pause and Cancel buttons.
- **The copy window's bar reaches 100% when a copy finishes**
  Games it skipped used to leave it short. Screen readers can now hear
  how far the bar has got.
- **Add all's "cart is full" warning always shows**
  When another cart change was still being applied, it could report
  nothing added. It also counted a game listed twice as two lost
  games.
- **After an update, an open tab loads the new pages**
  A page whose file the update replaced failed for good, and Retry
  could not help. The tab now reloads once to fetch the new files.
- **Retry buttons all behave the same way**
  While a retry runs, each says "Retrying…", ignores presses and keeps
  keyboard focus. The one in a game's drawer used to lose focus.
- **Smaller fixes**
  The Library no longer fails to open when the browser blocks saved
  settings. A dialog that is busy ignores its main button. Forgetting
  old choices refreshes the screen even when one of them fails. An
  Activity page number past the end offers the last page. The dry
  run's counts no longer say each label twice. Applying an INI update
  no longer re-runs the startup update check.

### 2026-11-18 Fixed — Reading the game list and your saved files

- **A game-list error names the file you chose** (mame-curator-1236)
  For a zipped list it used to name a temporary file that was already
  gone. Every error about a damaged game entry now names the file too.
- **Reviewing a very large library no longer stops the app from starting**
  With tens of thousands of games marked, the review-state file could
  pass the 1 MiB size limit, and the app then refused to read the file it
  had just written. The limit is now 8 MiB, room for 100,000 games.
- **An empty section in overrides.yaml or state.yaml reads as empty**
  `overrides:` or `state:` with nothing under it was refused as
  malformed. It now means no choices or no review marks, as an empty
  `sessions:` already did.
- **Warnings about choices that cannot be used appear in a fixed order**
  They follow the game names, not the order of the lines in
  overrides.yaml.
- **A listxml file with no games in it is reported, not used** (mame-curator-1237)
  It used to read as empty, so every clone was treated as its own game
  without a word. The app now logs a warning and starts without the
  file, as it does for any listxml it cannot read. The MAME version
  that wrote the file is now logged when it loads.
- **Stray lines at the top of catver.ini no longer count as games**
  A `name=value` line before the first `[Section]` was read as a game's
  category.
- **A game listed twice under one language gets that language once**

### 2026-11-17 Fixed — Small fixes on the screens: focus, messages and backups

- **A page already showing its data keeps it when a reload fails** (mame-curator-1232)
  Sessions, Activity, Stats and Help no longer swap to an error panel
  because a background refresh failed.
- **Cancel in Settings → Folders returns you to Browse**
  As in the setup wizard, so keyboard and screen-reader users land
  where they were.
- **Clearer messages**
  A failed copy of the snap-pack command says so. Updates says "Not
  checked yet" instead of "checking" when nothing runs. A failed
  restore shows its error in every view of the snapshot list. The
  "not allowed" folder message points to Browse, which exists.
- **Backup files are named by your own date and time**
  Not by UTC.

### 2026-11-17 Fixed — Pictures already downloaded keep showing, and the picture store stays whole

- **Scrolling fast no longer hides pictures you already have** (mame-curator-1235)
  The download allowance for ArcadeDB and Wikipedia was spent even on
  pictures already on disk, so after about 30 cards a minute they
  stopped showing. Only real downloads spend it now.
- **A full disk or two downloads of one picture no longer damage the store**
  Each download writes to its own temporary file, and a failed one
  leaves nothing behind. A stored text entry that cannot be read is
  dropped and fetched again, instead of causing an error.

### 2026-11-16 Fixed — Copying never loses a game or a playlist entry it should keep

- **A failed copy no longer loses the version it was replacing** (mame-curator-1230)
  With "replace and recycle", the old version used to go to the recycle
  bin before the new one was copied. It now goes only once the new one
  is in place.
- **Adding to a playlist keeps what was there**
  Entries the copy does not replace stay exactly as they were, cores and
  all, and so do the playlist's own settings. A game whose new copy
  failed keeps its old entry.
- **Copying fewer games with "cancel" no longer shrinks the playlist**
  A re-run that would drop games from the playlist now stops and asks,
  as any other change does.
- **Games on a FAT or exFAT drive are not copied again every time**
  Those drives round file times to 2 seconds, and a clock change moves
  them an hour; both now count as the same file.
- **Smaller fixes**
  Copies work on drives that do not support flushing to disk. Two
  copies into one folder no longer share a temporary file. The space
  check leaves out BIOS files already copied. A cancelled copy that
  could not recycle a file keeps it in the report, with a warning. A
  recycle bin entry with an old-style time no longer stops the purge.
  Progress no longer counts a failed file twice.

### 2026-11-16 Fixed — Settings snapshots, backups and notes keep your data safer

- **A broken notes file is kept, not overwritten** (mame-curator-1229)
  If notes.json cannot be read, at start-up or in a restored snapshot,
  it is renamed to notes.json.unreadable-<time> and the problem is
  logged. Before, the next note you saved wrote over it.
- **Settings snapshots are kept more carefully**
  The newest snapshot holding your settings is never removed to make
  room, so frequent picture or override saves cannot push them all out.
  A file that could not be read is no longer deleted by a restore.
- **Undoing an update also restores your picture choices**
  The update's safety snapshot now includes them.
- **A backup from a newer version imports**
  Settings this version does not know are skipped, as they are when
  the app starts.
- **A very long hand-edited note opens**
  It shows cut to the length the app allows, instead of an error.
- **`refresh-inis` keeps a copy of config.yaml before changing it**
  The copy is listed in Settings, so comments it removes can be got back.

### 2026-11-16 Fixed — The command-line tools fail clearly and never purge during a preview

- **`copy --purge-recycle --dry-run` no longer deletes** (mame-curator-1227)
  The purge is now a mode of its own beside `--dry-run` and `--apply`,
  so the two cannot be combined, and it no longer asks for the five
  copy inputs it never used.
- **A copy stops when the filter report names games the DAT does not hold**
  Before, those games were copied with no playlist entry.
- **Clear one-line errors instead of crash reports**
  `refresh-snaps` while offline or with a bad pack, and `refresh-inis`
  with a folder it cannot write, now say what went wrong in one line.
- **`setup` creates the destination and playlist folders**
  The in-app Settings refused a config naming folders that did not
  exist. A relative `refresh-inis --dest` is saved as a full path,
  except in a config.yaml in the current folder.

### 2026-11-16 Fixed — Starting the app twice opens the running copy, and the web service is steadier

- **A second start opens the copy already running** (mame-curator-1226)
  Two copies sharing one data folder overwrote each other's edits. Now
  a second start prints the running copy's address, opens it in the
  browser, and closes.
- **A review mark is no longer lost after a log-write failure**
  If the activity log could not be written, the next review mark
  quietly undid the one before. The mark now stays.
- **Saving overrides, sessions or settings no longer stalls the app**
  The game list is recalculated off to one side, so other screens keep
  answering while it runs.
- **Smaller fixes**
  After an update, opening the app's address always loads the new
  screens. A broken Help page shows "not found" instead of an error.
  Settings refuses a folder as the RetroArch program. The RetroArch
  message no longer says to restart. A config error names the setting
  on one line, without its value. A finished copy says whether its
  report was saved. Closing the app stops a running copy first.

### 2026-11-15 Fixed — Settings has the listxml field the Library points to

- **Settings → Paths has a "MAME listxml file" row** (mame-curator-1254)
  The Library's listxml notice said to set the file in Settings, which
  had no place for it. Its button now opens the Paths tab, where the
  row is. A new file is read the next time the app starts.

### 2026-11-15 Security — The screens' add-on packages are updated

- **Known security problems in the screens' packages are fixed** (mame-curator-1253)
  The package that cleans the help and release-notes pages had a
  critical problem, now fixed, and the one that checks the server's
  replies is updated too. Seven moderate warnings remain in a tool used
  only while building the app; none of it ships in the app.

### 2026-11-15 Changed — A game with no picture is not looked up on every view

- **The app remembers for 7 days that a game has no picture** (mame-curator-1143)
  Before, such a game asked every picture source again each time it
  scrolled into view, which was slow and used up the sources' limits.
  A source that was busy or failed does not count, and changing a
  picture setting looks again.
- **"Look for a picture again" in a game's drawer**
  It shows only when the game has no picture, and looks at once. A
  picture it finds shows on the game's card straight away.

### 2026-11-12 Fixed — A long genre name wraps in the filter column

- **The Library's filter column no longer scrolls sideways** (mame-curator-1141)
  A long genre, publisher or developer name now wraps onto a second
  line, so all of it stays readable and the column keeps its width.

### 2026-11-12 Fixed — Wikipedia text and box art come from the game's own page

- **Games named like a year or an everyday word get their own article** (mame-curator-1140)
  1942 showed the article on the year, Joust the one on jousting, and
  Asteroids the one on asteroids. The app now takes only a page that
  Wikipedia describes as a video or arcade game, trying the
  "(video game)" titles too, and shows nothing rather than the wrong page.

### 2026-11-12 Fixed — Every link that opens a new tab says so

- **Links to a release, a game list file or Wikipedia say "opens in a new tab"** (mame-curator-1138)
  Like the About tab's Sponsor link, they now warn before they open
  a new tab.

### 2026-11-12 Security — The launchers check uv before running it

- **First start installs a fixed uv, checked first** (mame-curator-1179)
  `run.sh` and `run.bat` install uv 0.13.7 and check each download
  against its published fingerprint. A download that does not match is
  refused and nothing runs.
- **On Windows, the first start no longer needs a second try** (mame-curator-1181)
  `run.bat` can use uv right after installing it, in the same window.

### 2026-11-12 Fixed — Command-line messages print folder names exactly

- **A folder name with square brackets prints as typed** (mame-curator-1180)
  The parse, filter and copy commands dropped text like `[bold]` from a
  path. Every command now shows a path the same way: in quotes, on one
  line.

### 2026-11-12 Added — Take back a drive or folder you allowed

- **Settings lists the drives and folders the app may use** (mame-curator-1175)
  On the Paths tab, each drive or folder you allowed in the folder
  picker has a Remove button, which asks first. A folder that is no
  longer there is marked "Not there now", and can still be removed.

### 2026-11-12 Added — Make a new folder from the folder picker

- **The folder picker has a New folder button** (mame-curator-1169)
  Type a name and press Make folder: the folder is made where you are
  and opened, ready to choose. You no longer need to leave the app to
  make your destination folder first. A folder is only ever made in a
  place the app is already allowed to use.

### 2026-11-11 Security — Game pictures are fetched more safely

- **Picture sources cannot reach your own computer or home network** (mame-curator-1225)
  A picture address from ArcadeDB, Wikipedia or MobyGames that points
  at your own machine or local network is refused. ArcadeDB is now asked
  over a secure connection.

- **Only picture files are kept and served** (mame-curator-1225)
  A web page sent in place of a picture is no longer stored or shown.

- **Another website cannot make the app fetch pictures** (mame-curator-1225)
  This used to let a website spend your MobyGames allowance.

- **The MobyGames key stays out of the log** (mame-curator-1225)

- **A broken or oversized reply from a picture source means "no picture"** (mame-curator-1225)
  It used to show an error instead.

- **Only the folder picker gives the app access to a folder** (mame-curator-1225)
  Restoring a backup keeps the folder access you have now, so you approve
  any other folder again. A settings save cannot add folder access either.

- **The app refuses requests sent under another website's name** (mame-curator-1225)
  This now holds for older browsers too.

- **Smaller fixes to what the app accepts** (mame-curator-1225)
  A saved selection's name cannot end in a hidden line break. Checking a
  game list no longer freezes on something that is not a file. The help
  list shows only pages inside the help folder. A copy request has a size
  limit, set well above any MAME set.

- **Damaged or hostile files can no longer stall or fill the computer** (mame-curator-1225)
  A crafted game list no longer freezes reading. An oversized filter
  file or compressed RetroArch playlist is refused. The snap pack is
  unpacked only if it fits on the disk.

- **Game names Windows cannot hold are refused** (mame-curator-1225)
  Names like `con` or ones with `*` or `?` are skipped when copying,
  and a snap-pack file that names a drive is not unpacked. No real
  MAME game has such a name.

- **The "What's new" notes cannot load anything from the internet** (mame-curator-1225)
  Videos, sound, pictures and similar parts of the notes are removed;
  links still work.

### 2026-11-11 Fixed — Library and guide fixes: undated games, zoomed-in layout, Forget, palette words

- **The Library shows games with no year until you choose years** (mame-curator-1150)
  The default year range used to hide every game with no year.

- **Zoomed right in, the full Library fits the window** (mame-curator-1218)
  On a narrow window the filters now sit above the games instead of
  beside them, so nothing runs off the right side.

- **Zoomed right in, the full Library has one scrolling page** (mame-curator-1223)
  Only the game list scrolls on its own, and it fits in the window.

- **Pressing Forget again after a partial failure no longer shows an error** (mame-curator-1219)
  Choices already forgotten are skipped.

- **The command palette says what it finds** (mame-curator-1166)
  It finds a page or a help topic; its words no longer promise games
  and settings.

### 2026-11-11 Fixed — The best-games ratings now count when choosing a version

- **The picker reads the real rating bands** (mame-curator-1221)
  It knew only made-up rating names, so every game counted as unrated.
  It now reads the real bands, from "0 to 10 (Worst)" to
  "90 to 100 (Best Games)". On a typical setup the same games are kept.

### 2026-11-11 Added — Keep only games in languages you can read

- **Choose the languages you can read, and games in other languages are left out** (mame-curator-1217)
  In Settings, or in the guide's new "Which languages can you read?"
  step. Tick one or more; a game with no listed language is kept, and
  "Keep every language" turns it off.

### 2026-11-10 Fixed — Four game-list files were read as empty

- **The languages, best games, series and mature lists now load** (mame-curator-1220)
  They had been read as empty, so Drop Japanese-only text and the
  mature list did nothing. With them on, expect fewer games: on the test
  library, 6262 games became 5609.

### 2026-11-10 Added — Hide compilations

- **A switch to hide compilations and other multi-game boards** (mame-curator-1216)
  Off unless you turn it on, in Settings or in the guide's new
  "Hide compilations?" step. A version you chose yourself still shows.

### 2026-11-10 Added — Forget an old choice; see which games a copy skipped

- **A version choice that can no longer be used can be forgotten** (mame-curator-1189)
  Its warning now has a Forget this choice button, so later choices
  show success again.

- **Activity can show which games a copy skipped or failed, and why** (mame-curator-1199)

### 2026-11-10 Fixed — Library and cart small fixes

- **After choosing another version, the cart no longer takes the same game twice** (mame-curator-1188)

- **The same error again replaces its message instead of stacking a second copy** (mame-curator-1202)

- **When a filter leaves no games, the keyboard's place moves to the message saying so** (mame-curator-1203)

- **At high zoom the Library's search box and cart bar fit the window** (mame-curator-1213)

### 2026-11-10 Fixed — Sturdier starts, filters and recycling

- **A missing or broken list file chosen in Settings no longer stops the app from starting** (mame-curator-1200)
  The app starts without it and says which file it skipped.

- **A version you choose counts even when the filters drop every version of that game** (mame-curator-1191)

- **Setup checks a zipped game list without unpacking all of it** (mame-curator-1214)

- **The recycle bin's turn-taking can no longer let two copies in at once or spin** (mame-curator-1201)
  A lock left by a crashed copy is cleared only after a minute of watching.

### 2026-11-10 Added — Choose a different picture for a game, step by step

- **Fix this game's picture or version, step by step** (mame-curator-1146)
  From a game's panel, the guide shows every picture the app can find,
  in large images, and you pick one. "Look in more places" also asks
  the online sources. A choice is for that version of the game, and
  Backup keeps it.

### 2026-11-10 Changed — Your 2026-11-10 decisions

- **The folder picker lists your drives, and allowing one covers only that drive** (mame-curator-1170)
  Before, reaching another drive meant allowing the whole disk. The
  prompt now says the choice is remembered, and how much it covers.

- **The Grouped layout is gone** (mame-curator-1155)
  It looked the same as Masonry. A saved Grouped setting opens as Masonry.

- **Simple view settles five small behaviours** (mame-curator-1156)
  The walkthrough is off in simple view; More and Fewer options keep
  your place; Save session saves what is on screen; changing text size
  keeps the same game at the top.

### 2026-11-10 Fixed — Easier to follow with a magnifier or screen reader

- **Every button and link shows one strong focus ring** (mame-curator-1205)
  A 3px ring in the text colour, set apart from the button, so the
  selected control stands out on green buttons too.

- **The folder picker keeps your place** (mame-curator-1206)
  Opening a folder moves to its first entry and reads the new path out.
  The box no longer jumps, and Cancel returns to the button you pressed.

- **The step counter is read out with each question** (mame-curator-1207)

- **Setup checks the game list on its own step** (mame-curator-1208)
  A file that is not a game list is refused at once, and the picker
  opens in your games folder instead of your home folder.

- **Look through them first puts focus on the Library's heading** (mame-curator-1209)

- **At high zoom the page no longer scrolls sideways** (mame-curator-1210)
  On a small window the whole page scrolls, so the header no longer
  fills the screen.

- **The guide's exit shows while a copy is paused** (mame-curator-1211)

### 2026-11-05 Fixed — The keyboard keeps its place, and errors stay to be read (mame-curator-1160, 1161, 1176, 1190)

Four fixes for anyone using the keyboard or large text.

- **Error messages stay until you close them.** (mame-curator-1190)
  They used to vanish after about four seconds. Each has a close button you can reach with the keyboard, and a screen reader reads it out.

- **Focus comes back after the command palette closes.** (mame-curator-1160)
  It returns to where you were. If the game card you were on leaves the list, the card that takes its place gets focus.

- **The versions panel has one cursor.** (mame-curator-1161)
  The arrow keys move between versions, and the highlight is always where the keyboard is.

- **Settings' folder pickers give focus back.** (mame-curator-1176)
  Closing a picker returns you to the button that opened it.

### 2026-11-05 Fixed — The copy check and starting the app (mame-curator-1153, 1168, 1172)

Three fixes behind the scenes.

- **The copy check now finds a folder that cannot be written.** (mame-curator-1153)
  Before, a read-only destination passed the check, and the problem only showed once copying started.

- **A bad MAME listxml file no longer stops the app from starting.** (mame-curator-1168)
  The app starts without it and says that the file could not be read. Region and version variants then show as separate cards until it is fixed.

- **Finishing setup is quicker on a large game list.** (mame-curator-1172)
  The app no longer reads the whole game list again on every setup check while the file is unchanged.

### 2026-11-05 Fixed — Games on your drive but missing from your game list (mame-curator-1154, 1197, 1198)

After a stopped copy, some games can be on your drive but not in RetroArch's game list.

- **The guide now offers to add them.** (mame-curator-1154)
  It says how many games are on your drive but not in your game list, and Start adds them. Before, it said they were already copied and offered no Start.

- **The Library's dry run shows real numbers.** (mame-curator-1198)
  It lists new games, games already there, games missing from your ROM folder, games not in your game list, and BIOS files. Two of its rows always said 0 before.

- **The version guide marks the right version as in use.** (mame-curator-1197)

### 2026-11-05 Fixed — A copy you left, or one that crashed, is no longer lost (mame-curator-1157, 1158)

Two ways a copy could slip out of sight.

- **Come back to a running or paused copy.** (mame-curator-1158)
  If you leave the page during a copy, by the top menu or the browser's Back, opening the Library or the guide shows that copy again. Pause, Resume and Stop work as before.

- **A crashed copy says so in Activity.** (mame-curator-1157)
  Activity now shows that the copy stopped because of an error, with a short reason, and the copy's report lists what was done before it stopped.

### 2026-11-05 Fixed — A copy tells you what it left out (mame-curator-1163, 1164, 1196)

Three places where the app said less than it knew.

- **The Library's dry run counts BIOS files.** (mame-curator-1163)
  It always said 0 before. It now says how many are included, and how many are missing from your ROM folder.

- **A copy that skipped games no longer says "Your games are copied."** (mame-curator-1164)
  It says "The copy has finished.", how many games and BIOS files were not in your ROM folder, and links to Activity. The Library's copy window stays open so you can read it. If your cart empties only when every game was copied, it now keeps the games after such a copy.

- **Back from the version guide, focus returns to the game.** (mame-curator-1196)
  Keyboard focus lands on the version you chose, or on the game you started from.

### 2026-11-05 Fixed — Safer copies: an empty request, and the recycle bin's lock (mame-curator-1182, 1192, 1193)

Three ways a copy could go wrong in rare cases.

- **A copy that names no games is refused.** (mame-curator-1182)
  Before, such a request could empty your playlist. The app's own screens never sent one, but the server and the command line now refuse it too, and say "Choose at least one game to copy."

- **A recycle bin that refuses a write no longer stops a copy.** (mame-curator-1192)
  When a copy replaces a game and the old file cannot be moved to the recycle bin, the old file stays, the new game is still copied, and the report says so.

- **Recycling cannot hang, and two copies cannot collide on a very large file.** (mame-curator-1193)
  A leftover lock that cannot be removed now gives a clear message after five seconds. A long move keeps its lock, so another copy waits for it.

### 2026-11-05 Added — Change a setting step by step (mame-curator-1147)

Settings now starts with a large button: "Change a setting, step by step". It asks what you would like to change, one question per screen, in large text. The full Settings page stays below it, unchanged.

- **Four topics.**
  Where your games are and where they are copied to; which kinds of games to leave out; which region's versions to favour; whether your cart empties after a copy.

- **It says what changed.**
  After each change a screen says what is different now. If saving fails, it says why and that nothing changed, with Try again.

### 2026-11-05 Added — Choose a game's version step by step (mame-curator-1146, first half)

A game's panel now has a large button: "Choose a different version, step by step". It opens a guide screen in large text.

- **One big button per version.**
  Each shows the version's name, year and maker. The one in use now is marked "In use now".

- **It says what happened.**
  After a choice the screen says "Now using" and the name. If saving fails, it says why and that nothing changed, with Try again. Every screen has a way back to the Library.

- **Only where there is a choice.**
  A game with only one version does not show the button. Choosing a different picture for a game comes later.

### 2026-11-05 Fixed — Copying from the Library again adds to your playlist (mame-curator-1148)

Once a playlist existed, a second copy from the Library was refused whenever it held any game not yet on the drive.

- **A repeat copy now adds the new games to the playlist.**
  Games already in it stay, and games already on the drive are not copied again. This is what the guide already did. The Library's dry run previews the same thing.

### 2026-11-05 Fixed — Adding games to a playlist RetroArch has compressed (mame-curator-1174)

RetroArch can save a playlist in a compressed form. The app could not read that form, so adding more games to such a playlist was refused as unreadable.

- **The app now reads compressed playlists.**
  Tried on a real compressed MAME playlist: all of its games were read. RetroArch's older compressed form is read too; that one is tested only on files the tests make.
  The app still saves the playlist uncompressed. RetroArch reads that, and compresses it again on its own next save if it is set to.

### 2026-11-02 Fixed — Recycling on Windows no longer gives up on a brief refusal

While a copy moves an old file to the recycle bin, it holds a small lock file so two moves cannot collide. On Windows, opening that lock failed with "Permission denied" once in our automated checks, just as another move was finishing. A copy could stop at that point.

- **Windows now tries again for up to five seconds.**
  If it is still refused after that, you see the real error. Other systems report a refusal at once, because there it means the folder really cannot be written. The cause on Windows is our best reading of that one failure; it has not been measured on a Windows machine.

### 2026-11-02 Fixed — Choosing a version now always works (mame-curator-1149)

Picking a different version of a game could say it worked and change nothing. This happened whenever the version on show was not the game's main version, which includes any game you had already changed once.

- **The version you pick is the one you get.**
  The game's card changes to your choice at once, and stays after a reload. A game in your copy list follows the choice too.

- **Choices that seemed to do nothing now count.**
  A choice saved by an earlier release and then ignored is read as what you asked for. So after this update, a game may change to the version you picked back then. Your saved file takes the new form the next time you choose a version, and Settings keeps a snapshot of the old one.

- **The message tells the truth.**
  Success now names the version, as in "Now using Pac-Man (Midway).". If a choice cannot be used, the app says so and nothing changes. If older saved choices no longer match your game list, the app says that instead of success.

- **Keyboard focus lands on your choice.**
  After you choose by keyboard, focus moves to the chosen version's card, so you do not lose your place.

### 2026-11-02 Fixed — Running the project's tests leaves your data alone

- **Test runs no longer add to your data folder.** (mame-curator-1186)
  If you run MAME Curator from a copy of its source, running the project's tests used to add folders to `data/recycle` and lines to `data/activity.jsonl`. The browser tests also filled `data/media-cache` and `data/e2e`. Tests now keep to temporary folders, and a test run fails if `data/` changes, naming what changed. Anything already added stays where it is. Nothing changes for people who only use the app.

### 2026-11-02 Fixed — The Library and Settings do what they say

- **Add all follows the review filter.**
  With a review filter on, Add all could add different games from the ones on screen. It now adds the games you see. (mame-curator-1151)

- **Pressing Copy before your game list is loaded keeps your cart.**
  This used to remove every game from your saved cart. It now says the list is not loaded and leaves the cart alone. (mame-curator-1183)

- **Activity and Stats offer Try again.**
  If either page cannot load, it now says so plainly and gives you a Try again button. (mame-curator-1167)

- **Restoring and importing settings tell you what is happening.**
  Settings now says when a restore or an import is under way, and says so when it has worked.

- **The video previews switch is gone from Settings.**
  It did nothing, because the app has no video previews. If your config.yaml mentions `fetch_videos`, the file still loads.

### 2026-11-02 Fixed — Copying and settings backups are safer

- **A large copy's progress no longer freezes when the page reloads.**
  Reopening the progress view on a copy with thousands of stored updates used to hang with no error. It now shows them all and carries on.

- **A copy can only name games in your library.**
  A request naming anything else, such as a path that leads out of your folders, is refused and says which names. One such request could move a file from outside your folders into the recycle bin. The Library's Copy button still drops games the library lost, and now also checks a chosen variant. If the server refuses a Library copy, you now see why; before, nothing happened.

- **No copy while the game list is not loaded.**
  In setup mode a copy used to empty your RetroArch playlist. It is now refused and the playlist is left alone.

- **Restoring a saved copy of your settings is dependable.**
  Restoring the oldest copy when the list was full could delete it first; it now survives. A copy that no longer fits this version, or a file that cannot be read, is refused in plain words and your current settings stay as they were.

- **Importing a backup is checked, and a failed import undoes itself.**
  A backup can no longer name the same folder for games and destination, or hold a broken path. Older backups using `picker:` load. If writing fails part way, the files already written are put back. A backup whose folders do not exist on this machine still imports.

- **A linked config file stays linked.**
  If config.yaml is a link to a file elsewhere, saving, restoring and `setup --force` now write to that file and keep the link. The file ends up readable by everyone on the machine (mode 644), as all the app's saved files do.

### 2026-11-02 Fixed — The launchers and commands fail plainly, and use the settings the app uses

Starting the app now says what went wrong and leaves the message on screen. The command-line tools now work on the settings file the app reads (mame-curator-1145, mame-curator-1139).

- **Commands use the app's settings file**
  Without a file named on the command line, `refresh-inis`, `refresh-snaps` and `setup` use the file the app reads: `config.yaml` in the current folder, otherwise your per-user one. `refresh-inis` used to download its files and update nothing after a browser first run. `setup --force` used to create a second file that silently took over from your settings.
  **Scripts:** `setup` with no `--out` no longer always writes `./config.yaml`, and refuses an existing per-user file without `--force`. Add `--out config.yaml` to keep the old place.

- **`refresh-inis` says when it updated nothing**
  If there is no settings file, or it cannot be changed, it says the app will not use the downloaded files. If your paths were already set, it says it left them.

- **A server that cannot start gives one error line and exit code 1**
  A bad value in `config.yaml` used to print a long traceback and exit with 3, the code for a cancelled copy. Now one line names the file and the problem. If the port is taken, a line says so and that the app may already be running.

- **The browser opens only at this copy of the app**
  If another program or another copy holds the port, no browser opens on its page.

- **`run.bat` on a Windows PC with no Python says how to install it**
  The Microsoft Store shortcut named `python` used to give "Python  is too old". A failed install or download now stops with a message instead of carrying on.

- **A double-clicked `run.bat` stays open after a failure**
  It waits for a key, so you can read the message. It does not wait when started from an open Command Prompt or PowerShell, or after you stop the app with Ctrl-C.

- **`run.sh` accepts a newer Python installed beside an old one**
  Installing `python3.12` next to an older system Python used to leave the launcher refusing to start. Every refusal now says how to install Python.

- **Smaller fixes**
  A folder name holding `!` no longer sends `run.bat` to the wrong folder. Messages keep paths with square brackets whole. A full disk during `setup --force` no longer costs you your settings. An IPv6 address such as `::1` now opens a working browser address.

### 2026-11-02 Fixed — The folder picker is clearer and easier to use

Choosing a folder or a file now works from every row, says plainly what it finds, and fits the window with large text and long paths (mame-curator-1145, mame-curator-1165, mame-curator-1171).

- **A folder of game files no longer reads "Empty."**
  It now says the folder holds only files and that you can still use it. A folder with nothing in it says "No folders here."

- **Browse works on a row that holds a file**
  On the game list, playlist and RetroArch rows, Browse opens the folder that holds the file, even if the playlist does not exist yet. Before, it could stop on "This folder could not be opened."

- **No confusing message when the picker asks to look somewhere new**
  The message telling you to add a path in Settings is gone. The question in front of you is the way forward.

- **Long paths fit**
  The picker and the question it asks wrap a long path and scroll, so their buttons stay in the window at every text size. The large picker now shows the whole path.

- **The guide's Where step has the large picker**
  Your place returns to the heading when the picker closes, however you close it. A refused folder is said once, on the step, not again in a pop-up.

- **Keyboard users keep their place after a failure**
  Copy these, the Library's Try again and the Where step's Yes stay focused while they work, and when they fail.

- **Hidden folders on Windows and macOS are hidden in the setup wizard**
  Folders such as AppData and $RECYCLE.BIN no longer clutter the wizard's picker. Hidden files can still be chosen.

- **A folder that did not open cannot be chosen**
  Use this folder waits until the folder has opened, and stays unavailable if it could not be.

- **A drive stays available**
  A drive that also holds one of your folders no longer disappears from the wizard's picker.

- **Huge folders open faster**
  A folder of 40,000 files opened about three times faster on the computer we measured, and the picker draws only the rows near what you can see. All of them can still be reached.

- **One odd file no longer stops a folder opening**
  A file whose name cannot be shown is left out, and the rest of the folder lists.

- **A folder made elsewhere shows when you come back**
  The picker looks again each time a folder opens.

- **A refused path does not stay in its field**
  The field goes back to what is saved, so a refused path cannot look saved. The message says why it was refused. Text you typed that is refused has to be typed again.

- **Allow cannot be pressed twice**
  While the app is being allowed to look in a folder, the question's buttons show that it is busy.

- **An out-of-date sentence is gone from Backup**
  It said re-running the setup wizard would come in a later phase.

### 2026-11-02 Fixed — Finishing setup is more dependable

Saving your answers now reliably brings up your games, and the app tells you plainly when it could not (mame-curator-1145).

- **No false alarm when setup works**
  On a slow computer, a save that worked could briefly raise "That could not be loaded.", which a screen reader might speak. It no longer does.

- **Restoring or importing a backup during setup loads your games**
  They now try your game list as a save does, and every page catches up afterwards. A restore or import outside setup refreshes every page too.

- **The games folder cannot also be where games are copied to**
  The Where step now refuses this, as setup already did. The app also refuses it when the same folder is reached by a shortcut. A setup you already have is not affected until you change one of those two folders.

- **The Settings message tells the truth**
  It no longer blames server settings when your game list could not be read, and it stays on screen when you come back to the window. It uses plain words.

- **A bad file no longer breaks setup**
  A settings file with unreadable characters, or a path with an invalid character, gets a clear refusal or leaves you in setup, and the app still starts next time. A restore that will not load now puts your files back as they were.

- **Setup cannot stay busy for ever**
  The wait after saving now ends after 30 seconds, and pressing the button again carries on. Setup no longer shows a "saved" message beside its own answer, and a screen reader hears the first folder you choose.

### 2026-10-30 Added — First-time setup now happens in your browser, one question per screen

The app asks where your games are, where your game list is, and where to copy to, in large text and plain words (mame-curator-1145). When you finish, your games load straight away, with no terminal and no restart, and the guide begins.

- **The launchers no longer ask questions in a terminal**
  `run.sh` and `run.bat` go straight to the browser. A first run with no `config.yaml` now keeps its settings in your user folder, not the project folder.

- **The folder picker speaks plainly everywhere**
  It no longer says "allowlist" or "directory", and it stays open after you allow a new folder.

### 2026-10-30 Fixed — Settings, Help and Sessions say when something fails

This covers failures that used to show nothing or never end (mame-curator-1144).

- **Settings no longer loads forever**
  If your settings cannot load, the page says so and offers Try again. Sessions and Help now offer Try again too.

- **A help page that cannot load says so**
  It used to leave an empty pane.

- **A failed session action says what went wrong**
  Activate, Deactivate and Delete used to fail with no message. The message stays on the page until you try again.

### 2026-10-30 Fixed — The guide tells you what happened

This covers the guide's steps, the Library's empty message and the help pages (mame-curator-1144).

- **Back now sticks while the guide reads your game list**
  It used to jump you forward when the list arrived, and could copy the games you had backed out of.

- **Screen readers now hear each result**
  When a heading changes, such as from "Counting the games" to the count, focus moves to the new heading. The check's report and a newly chosen folder are read out too.

- **The BIOS line only promises what will happen**
  The check says how many BIOS files will be included, and how many are not in your ROM folder. The finished copy says so too, because those games may not run.

- **A refused folder now says why**
  The guide used to point at "field errors below", and there were none. It now names the path the app could not find. Settings' pop-up message says the same.

- **The check's heading says how it came out**
  "Ready to copy?" now shows only when you can start. A failed count no longer stays on "Counting the games".

- **Start copying answers at once**
  It shows that the copy is starting and ignores a second press. A failed start stays on screen, with your place kept.

- **A game list that changes while being read is reported**
  The guide now says so and asks you to try again, rather than copying a list with gaps.

- **Plainer words**
  The BIOS warning no longer says "listxml". The Library's empty message no longer names a sidebar that the simple page does not have.

- **Help now lists the Library's keys**
  Arrow keys, Home, End, Enter, R, S and ? are all there. It also says what Ctrl-K really does, and that / works on the Library page.

### 2026-10-30 Fixed — The Library now works by keyboard alone

This covers the game cards, the versions panel and the cart (mame-curator-1144).

- **Arrow keys now move between games**
  A thick coloured ring shows which game you are on. Tab goes from that game to its Add button, then on past the games.

- **Enter opens the game you are on**
  It used to open the first game, or the last one the arrows reached. Esc from the versions panel brings you back to that game.

- **Enter or Space on Add adds the game**
  It used to open the game instead.

- **Ctrl+R, Ctrl+S and similar keys are left alone**
  Ctrl+R reloads the page again, and no longer marks a game as reviewed. This holds in the versions panel too.

- **The versions panel scrolls**
  At large text sizes, lower versions and the Launch button used to sit off the screen. The highlighted row now stays in view, with a thicker ring.

- **An open cart no longer hides the games**
  At the largest text size the games area shrank to nothing. It now keeps its height, and the page scrolls to reach everything. With the cart closed, nothing moves.

- **Smaller fixes**
  Typing a search no longer undoes a filter you changed at the same moment, or loses letters you just typed. Saving a session before settings load now says it did not save. A second tab follows a text size chosen in the first. The walkthrough option is now an on/off switch.

### 2026-10-30 Fixed — The app now tells the truth about a copy

This covers the guide and the Library's copy window (mame-curator-1144).

- **A crash now reads as a failure**
  It no longer looks as if you pressed Stop.

- **A lost connection says so**
  The screen stops claiming the copy is running, and says it may still be.

- **A Pause, Resume or Stop that fails says so**

- **Pause always leaves a Resume button**
  The keyboard stays on that button. While a copy is paused, the guide offers only Resume and Stop.

- **BIOS warnings now show in the guide**

- **The Library keeps your cart when some games could not be copied**
  It also says when a copy has finished.

- **The copy window stays open until the copy ends**
  Closing it used to lose Pause and Cancel for good.

- **The Stop question is clearer**
  Its way out says Keep copying, not Cancel. It offers no recycle bin when nothing was copied, and it closes if the copy ends behind it.

### 2026-10-30 Added — A guide, larger text and a simpler Library

The app now opens once on a guide: one question per screen, in large text, from choosing games to a finished copy. A Text size box sits on every page, and text starts larger than before. The Library starts simple, with search, games and the copy bar, and More options opens the full page. (mame-curator-1144)

### 2026-10-30 Fixed — An APPEND copy no longer wipes a playlist it cannot read

If your game list is in an old format or damaged, the copy now stops before touching anything and says why. The list stays exactly as it was. (mame-curator-1152)

### 2026-10-30 Fixed — No extra browser page from LocalWebServerManager

MAME Curator no longer opens a page in your default browser when
LocalWebServerManager starts it. Open it from LocalWebServerManager, in the
browser you prefer. Other ways of starting it still open a page as before.

## [1.4.1] - 2026-10-30

**Theme:** Library polish.

### 2026-10-30 Fixed — 1.4.0 reaches you as 1.4.1

The v1.4.0 tag was pushed but its release was never published: the
Linux AppImage build stopped because a packaging tool, appimagetool,
changed upstream. The build now uses the reviewed new version. This
release carries every change listed under 1.4.0 in
[CHANGELOG.md](https://github.com/milnet01/mame-curator/blob/main/CHANGELOG.md#140---2026-10-30).

## [1.4.0] - 2026-10-30

**Theme:** Library polish.

### 2026-10-30 Fixed — Rollbacks start, About shows the version, and safer copies

- After a rollback, a setting the older version did not know in
  config.yaml's `server:` section still stopped `serve` from starting.
  It is now skipped with a warning, like the rest of the file
  (mame-curator-1131).
- A bad value in `picker:`, or in `filters:` beside it, was quietly
  ignored. The app now refuses it and says why.
- Settings → About now shows the app's version and its MIT licence. The
  Sponsor link says it goes to GitHub Sponsors and opens a new tab.
- A zipped DAT using an unsupported compression method, encryption or a
  damaged bzip2 stream stopped the app with a Python error. It now
  reports that the DAT could not be extracted.
- In an overwrite copy that removes old zips, one old zip that could not
  be moved to the recycle bin lost the playlist and the copy report. It
  is now a warning, and the zip stays.
- Cancelling an overwrite copy that removes old zips still removed them.
  A cancel now removes nothing.
- A dry run could move a replaced zip to the recycle bin. Dry runs now
  move nothing.
- A playlist entry whose path was not text stopped an append copy after
  the files were copied. Such entries are now skipped.

### 2026-10-30 Fixed — Re-running a copy no longer deletes games already in place, and crash fixes

- A copy set to overwrite and to remove old zips, run a second time,
  sent games that were already up to date to the recycle bin, and the
  new playlist pointed at the missing files. Those games now stay.
- A zipped DAT file with damaged contents stopped the app with a Python
  error. It now reports that the DAT is corrupt.
- The activity log returned a server error when filtered by a date with
  no timezone. Such dates are now read as UTC.
- A damaged RetroArch playlist stopped an append copy. The copy now
  warns and carries on.
- The game list, winner picking and dry-run copies do less repeated
  work.

### 2026-10-19 Added — A support link and a disclaimer on Settings → About (mame-curator-1133)

Settings → About now links to GitHub Sponsors, and the README carries a
Sponsor badge. Donating is optional; no feature depends on it. Both also
state that MAME Curator ships no ROM files and is not made by or
affiliated with the MAME team.

### 2026-10-19 Fixed — The app starts even when config.yaml holds settings it does not recognise (mame-curator-1131, mame-curator-1135)

Rolling back an update could leave config.yaml with a setting the older
version did not know, and the app then refused to start. It now skips
unknown settings and logs a warning naming them. A config.yaml copied
from config.example.yaml also failed to start, because its picker:
section was refused; picker: settings now load as filter settings.

### 2026-09-28 Changed — Restoring a settings snapshot can be undone

Settings → Snapshots now saves what a restore is about to replace
before restoring, so a restore that went the wrong way is one more
restore away from being undone. Review marks made since the snapshot
are no longer lost.

### 2026-09-28 Added — Update the app and its INI files from Settings (mame-curator-1010)

Settings → Updates now checks GitHub for a newer release, shows its notes
under "What's new", and updates the app for you. A copy cloned with git
snapshots your files, moves to the new release and refreshes its
libraries; restart it to finish. If the update fails it goes back to the
version you had, and "Roll back" undoes a finished one. A downloaded
AppImage, .exe or .dmg saves the new release file next to itself (on a
Mac, in Downloads) once its checksum matches, and you open that. With
"Check for app updates on startup" on, a toast says when an update
exists. The reference INI files now refresh with a preview: it lists the
games they would add to or remove from your library, and nothing changes
until you press Apply. Restoring a settings snapshot now also restores
your review marks. A new Help page, "Updating", covers all of it.

### 2026-09-28 Added — MobyGames supplies arcade box art when you add your own key (mame-curator-1079)

With a MobyGames API key in Settings → Media, MobyGames now finds a
game's arcade version and supplies its front cover. Each answer is kept
on disk, so the same game never costs a second lookup against your
plan's hourly limit. Your key stays yours and falls under your MobyGames
plan's terms. Built from MobyGames' published API format without a key
to test against, so it has not yet been tried against the live service.

### 2026-09-28 Fixed — Undoing a settings change no longer deletes your picks, sessions and notes (mame-curator-1130)

Restoring a snapshot from Settings → Snapshots could delete your
overrides, sessions and notes, because a settings save snapshots only
the config and the restore removed everything the snapshot lacked. A
restore now touches only the files that snapshot actually saved.

### 2026-09-28 Added — Download one file and run it: desktop bundles for Linux, Windows and macOS (mame-curator-1095)

Each release now attaches a Linux AppImage, a Windows .exe and a macOS
.dmg. Each carries its own Python and everything it needs, so there is
nothing to install and no terminal: run it and the app opens in your
browser, with a starter configuration you finish in Settings. If a
bundle closes straight away, the reason is in its log file (the README
says where). The AppImage runs on Linux desktops from Ubuntu 22.04 /
Debian 12 on. A launch with no game list yet starts in setup mode
instead of failing, and `mame-curator self-test` checks a bundle has
everything it needs.

### 2026-09-28 Added — Use the artwork ES-DE or RetroArch already downloaded (mame-curator-1126)

Settings → Media gains two optional folders: ES-DE's downloaded_media
folder for MAME, and RetroArch's thumbnails folder for your MAME
playlist. Box art, title screens and screenshots found there are shown
first, straight from disk, before anything is downloaded. Any tool that
lays its folder out the same way works. A config that lists its art
sources keeps its list; switch the two new sources on in Settings.

## [1.3.0] - 2026-09-28

**Theme:** a cart and review workflow, more cover-art sources, Help pages, and a safer local server.

### 2026-09-28 Fixed — Library cards no longer lose their borders

The selected Featured tile's highlight was clipped at the top, and the
tiles sat at uneven heights. In the game grid, box art spilled past each
card and the next row covered its bottom border and title. Cards now fit
their rows, with a gap between rows, and the art keeps its size. List
view shows a thumbnail beside the title instead of squeezing the picture
into a sliver.

### 2026-09-28 Security — Other websites can no longer change the app's settings (mame-curator-1083)

The local server now refuses browser requests that come from another
site, and requests addressed to a web name that is not this machine
(which blocks "DNS rebinding", where an attacker's domain is pointed at
127.0.0.1). Your own browser tab, the dev server, the command line and
scripts work as before. A blocked request shows "Blocked a request that
came from another website".

### 2026-09-28 Changed — Frontend on its dependencies' new major versions (mame-curator-1125)

jest-dom 7, jsdom 30, vitest and @vitest/coverage-v8 5, framer-motion 13
and react-router 8, none needing code changes. TypeScript stays on 6:
typescript-eslint does not support 7 yet, which the Version-break
registry records with its re-test trigger. @types/node stays on 24
while engines pins Node 24.

### 2026-09-28 Added — Settings shows "Settings saved" after each change (mame-curator-1038)

The Settings page has always saved as you edit, but it gave no sign of
it. Each successful save now shows a brief "Settings saved" message;
quick edits in a row update the same message instead of piling up.

### 2026-09-28 Security — Frontend dependencies updated; npm audit reports no advisories (mame-curator-1124)

Every web-app dependency is now at its newest release inside its
current major version, which clears the 11 known advisories npm
reported (including one in react-router). No app behaviour changes.

### 2026-09-28 Added — The build fails if the web app's JavaScript grows past its 350 kB budget (mame-curator-1120)

`npm run size` (size-limit) measures every JavaScript file the frontend
build emits, gzipped, against the 350 kB budget the P06 spec set. CI,
the release build and `./local-CI.sh` run it after the build. Today's
total is about 229 kB.

### 2026-09-28 Fixed — Fixes from the 2026-09-28 code review of the last release batch

- `run.sh` / `run.bat` no longer install the developer tools when they
  start the app (`uv run` now gets `--no-dev` too).
- Settings → Updates no longer says "You're on the latest version" when
  it has not checked; it says checking is not available yet.
- The Alternatives drawer keeps a loaded list usable when a background
  refresh fails, tells screen-reader users what failed, and highlights
  the first row after a successful retry.
- `mame-curator filter` reads the DAT before the slow listxml again, so
  a bad DAT fails fast with its own error.

### 2026-09-28 Security — Build workflows pin every action to a commit and run with read-only rights (mame-curator-1122)

GitHub Actions now name each third-party step by an exact commit, so a
moved tag cannot change what runs; Dependabot proposes updates weekly.
Workflows get read-only access unless a job must publish, checkouts no
longer keep the access token on disk, release builds restore no caches,
and the release is published with GitHub's own `gh` tool. The release
build also runs the Prettier check CI already ran.

### 2026-09-28 Fixed — local-CI.sh stops if it cannot reach the repo root; typos runs clean (mame-curator-1123)

local-CI.sh now exits when its `cd` to the repo root fails, instead of
running the checks from the wrong directory. A new `_typos.toml`
records the project's real words (MAME's `fullset`, PyInstaller's
`datas`, commit ids, acronym plurals) and skips the built frontend,
so the spelling checker reports nothing on the whole tree.

### 2026-09-28 Added — What counts as a breaking change is now written down (mame-curator-1119)

docs/standards/versioning-overrides.md names what users rely on:
config.yaml and where it is found, the files the app saves and reads
back (including Backup exports and the cart), the command line, what a
copy produces, how the app starts, and page addresses and shortcuts.
Breaking any of these means a major version unless the release migrates
the old form. The web API between the page and the server is internal.

### 2026-09-28 Changed — Library loads faster: the MAME -listxml file is read once, not four times (mame-curator-1118)

Startup read the ~300 MB -listxml four times, once per fact it needed.
A new `parse_listxml` collects parent/clone links, BIOS chains, CHD
requirements and driver status in one pass: 5.7 s instead of about 22 s
on listxml-0.287.xml. The `filter` and `copy` commands use it too.

### 2026-09-28 Fixed — Settings → Updates says how to update instead of naming an internal phase (mame-curator-1114)

The update-available banner said the apply flow "ships in Phase 7". It
now tells the user to close MAME Curator, run `git pull` in its folder
and start it again with run.sh or run.bat.

### 2026-09-28 Changed — Developer tools move to a `dev` dependency group (mame-curator-1106)

Contributors now set up with a plain `uv sync`; the old
`uv sync --extra dev` fails because the extra no longer exists. A plain
sync used to uninstall mypy, ruff and pytest; it now keeps them. The
`run.sh` / `run.bat` launchers pass `--no-dev`, so end users do not
download the test and lint tools.

### 2026-09-28 Changed — Frontend build no longer warns about the entry chunk's size (mame-curator-1108)

Vite's raw-size warning now fires at 700 kB instead of 500 kB. The
entry chunk is well inside the 350 kB gzipped budget the frontend spec
sets, so the warning was noise.

### 2026-09-28 Fixed — Alternatives panel reports a failed load instead of an empty family (mame-curator-1107)

When the request for a game's other versions failed, the side panel said
"0 versions in this family". It now says the versions could not be
loaded and offers a Try again button, which stays up while the retry
runs.

### 2026-09-27 Fixed — Emulation quality is known again (mame-curator-1099)

Pleasuredome DATs carry no emulation-quality ("driver status") data,
so every game read as "unknown". It now comes from MAME's `-listxml`,
as parent/clone links already did. The Stats page shows real figures,
the "drop preliminary emulation" setting now drops barely-working
games, and the picker prefers the better-emulated version of a game.
Expect your winners list to change if that setting is on. Loading the
library takes a few seconds longer (one more `-listxml` read).

### 2026-09-27 Fixed — Playlist goes where Settings says (mame-curator-1104)

Copying now writes the RetroArch playlist to the path set in
Settings → Paths. It used to go into the ROM destination folder
whatever the setting said, where RetroArch usually does not look.
The "playlist already exists" check now looks at the configured
path too. The command-line `copy` still writes `<dest>/mame.lpl`.

### 2026-09-26 Added — The Help page has content (mame-curator-1063)

Help used to open on "No help topics available". It now has four
pages: getting started, choosing your games, copying games to
RetroArch, and command-line use. The empty-page message no longer
refers to an internal phase name.

### 2026-09-26 Fixed — The Windows launcher starts again and reads PORT like Linux does (mame-curator-1089)

`run.bat` stopped before starting the app on every Windows machine: its
Python check always said "too old", and a stray bracket made Windows
reject the script. Both are fixed. A bad PORT now gets the same clear
error as on Linux and macOS, and an unset one uses the port in
config.yaml.

### 2026-09-26 Fixed — A very fast copy no longer leaves the progress window stuck (mame-curator-1111)

If a copy finished before the window connected, the window never heard
that it started or finished. The server now replays the finished copy.

### 2026-09-26 Fixed — Copies take only the files a game needs, and app data stays beside the config (mame-curator-1109, mame-curator-1105)

- **Copying no longer plans dozens of files that don't exist** (mame-curator-1109)
  BIOS option names (euro, japan, …) were treated as files; now only real
  BIOS machines are copied, and a clone's parent is no longer copied as a
  "BIOS". The "BIOS missing" badge and filter now agree with each other.

- **The activity log, recycle bin and MobyGames key stay in the data folder beside config.yaml** (mame-curator-1105)
  Starting the app from another folder used to write them there, so
  copies never appeared on the Activity page.

### 2026-09-26 Fixed — BIOS warnings say which game and why (mame-curator-1110)

The copy window listed each BIOS problem as a bare "BIOS warning".
It now names the game and the reason.

### 2026-09-26 Fixed — Copy progress now counts up (mame-curator-1103)

The copy window's counter used to stay at zero for the whole copy.

- **The done count rises as each file finishes** (mame-curator-1103)
  Skipped and failed files count too, so the counter reaches its total.

- **The window reads "Preparing copy…" until the job's size is known** (mame-curator-1103)
  It used to show "0 / 0" first.

### 2026-09-26 Fixed — Loading no longer reads as "nothing here" (mame-curator-1100, mame-curator-1102)

The library and the versions panel now say they are loading while
their data is on its way.

- **Library grid shows "Loading games…" while a filter's results load** (mame-curator-1102)
  It used to flash "No games match your filters" first.

- **Versions panel reads "Loading versions…" until its list arrives** (mame-curator-1100)
  It used to claim "0 versions in this family" first.

### 2026-09-26 Fixed — Beat 'em Ups, Run & Gun and SHMUPS tiles show games again

These featured tiles searched for genre names that the current `catver.ini` no longer uses, so each showed "0 games". They now use the current names: "Platform / Fighter Scrolling", "Platform / Shooter Scrolling" and "Shooter / Flying Vertical".

### 2026-09-26 Fixed — Genres are real genres again, not version numbers (mame-curator-1098)

`catver.ini` also lists the MAME version that added each game, under the same game names. That list overwrote every category, so genres read like "0.162" in the genre filter and on the Stats page. The parser now skips it, and server start no longer logs a duplicate-key warning for every game.

### 2026-09-26 Fixed — Copy in the dry-run preview now copies (mame-curator-1101)

The preview says "Review the diff and confirm to copy", but its Copy button only closed the window. It now closes the preview and starts the same copy as the cart bar's Copy button.

### 2026-09-26 Fixed — Launching the app no longer uninstalls developer tools

`run.sh` and `run.bat` now sync with `uv sync --inexact`. A plain sync uninstalled mypy, ruff and the test tools from a developer's environment, which made the next check run fail as if the code were broken.

### 2026-09-26 Changed — App icon

The browser tab now shows MAME Curator's own icon — a pixel-art arcade cabinet with a tick on its screen — instead of Vite's default logo.

### mame-curator-1090 — the server settings in your config now do something (2026-08-04)

**Added**

- The **Server** settings you can already edit — address, port, and whether
  to open a browser on start — are now actually read when the app starts.
  Until now the app saved them, told you a restart was needed, and then
  ignored them. Setting a port in `config.yaml` and running `./run.sh` uses
  that port. A `PORT` you set beforehand still beats the file, and an
  explicit `--port` beats both. (mame-curator-1090)
- The browser now opens when the app is genuinely ready, rather than two
  seconds after launch and hoping. On a first run, where the app spends a
  while reading a ~48 MB game list before it can answer anything, that guess
  usually lost — you got an "Unable to connect" page and had to reload.
  (mame-curator-1090)

**Changed**

- `./run.sh` no longer pins the port to 8080 on every launch, which is what
  made the config setting unreachable. With no `PORT` set it starts the
  server and lets it pick, so your config wins. (mame-curator-1090)
- The Windows bootstrap (`run.bat`) no longer opens a browser itself; the
  app does it. Keeping both would have opened two tabs every time.
  (mame-curator-1090)

**Fixed**

- `--no-open-browser` now works. The option was accepted and then ignored,
  so the browser opened anyway. (mame-curator-1091)
- An impossible port such as `--port 99999` now stops with one readable
  line instead of a page of Python error text. (mame-curator-1091)
- Error messages no longer delete anything you wrote in square brackets. A
  path like `/games/[roms]/config.yaml` was reported back as
  `/games//config.yaml` — dropping the one detail the message existed to
  give you. (mame-curator-1091)

### Dev docs — one home per document kind (2026-08-03)

**Changed**

- The design spec and the long-form phase plan moved out of
  `docs/superpowers/` to the places the project's own conventions name:
  `docs/design.md`, `docs/plans/<ID>-<topic>.md`, `docs/specs/<ID>-<topic>.md`.
  All 50 references across the roadmap, changelog, journals, ADRs and specs
  were updated with them, and the format contract they follow now lives
  in-repo at `docs/standards/spec-format.md`. No behaviour change — this is
  where contributors look for things. (mame-curator-1092)

### mame-curator-1088 — choose the port with `PORT` (2026-08-03)

**Added**

- You can now tell MAME Curator which port to serve on by setting `PORT`
  before starting it — `PORT=5999 ./run.sh` — so another tool can place the
  app wherever it needs it. Running `mame-curator serve` directly honours
  the same setting; an explicit `--port` still wins over it. Leaving `PORT`
  unset keeps the usual port 8080, exactly as before. (mame-curator-1088)

**Changed**

- A nonsense or unusable `PORT` (a word, or a number outside 1024-65535) now
  stops the app immediately with one line naming what you typed and what's
  allowed, instead of a confusing error from deeper in the stack — or, for a
  privileged port like 80, a permission failure much later. The message is
  identical whichever way you start the app. (mame-curator-1088)

### mame-curator-1084 — turn art sources on or off (2026-07-04)

**Added**

- Each art source in Settings → Media now has an on/off switch, so you can
  drop one from the lineup entirely instead of only reordering it — for
  example, skip MobyGames if you'll never add a key. Sources you've switched
  off collect in an "Available sources (off)" list underneath; flip one back
  on to return it to the fallback chain. (libretro stays on — it's the
  built-in baseline the app always falls back to.) (mame-curator-1084)

### mame-curator-1081 — snapshot pack folder is now a setting (2026-07-03)

**Added**

- A new **Snapshot pack folder** setting (Settings → Media) tells the app
  where the progettoSnaps snapshot art lives. Point it anywhere; the
  downloader and the viewer both follow it, so a relocated pack can't go
  unseen. (mame-curator-1081)

**Fixed**

- The snapshot art source used to look only in the fixed `./data/snaps`
  folder, even if you downloaded the pack elsewhere with
  `refresh-snaps --dest …` — so those images silently never showed. The
  viewer now reads the folder from your config (`media.snaps_dir`), and
  `refresh-snaps` reads the same setting when you don't pass `--dest`, so the
  two can't drift apart. (mame-curator-1081)

### Dev tooling — silence the Starlette test-client deprecation warning (2026-07-03)

**Changed**

- Every `pytest` run printed a harmless "this will change in a future
  version" notice from the web test-client, which risked burying real
  warnings in the noise. Added the `httpx2` package to the developer test
  tools so the notice no longer appears. The app itself is unchanged — this
  only affects how tests run. (mame-curator-1082)

### FP34 — P10 third closing-review fold-in (2026-07-02)

The final review round confirmed FP33's fixes and found three small leftovers.

**Fixed**

- A corrupt or non-text MobyGames API-key file no longer takes the whole
  artwork feature down — it just disables that one source, like every other
  bad-key case. (mame-curator-1087)
- Housekeeping: corrected a "modifies data" marker on the API-key endpoint in
  the API spec (it only writes a key file, holds no lock), and added the
  friendly message for the "unknown media source" error. (mame-curator-1087)

### FP33 — P10 second closing-review fold-in (2026-07-02)

A deeper re-review after FP32 shipped found two real bugs FP32's first pass
missed — same class, one level deeper. Fixed TDD, a failing regression test
first.

**Fixed**

- **Security:** an artwork source could no longer be tricked into serving a
  private file off the server. The "serve a local file directly" fast-path is
  now restricted to the local snapshot pack; a network source (fetched over
  plain HTTP) handing back a `file://…` path is dropped instead of read off
  disk. (mame-curator-1086)
- FP32's "unexpected response shape" guard only checked the top level; a few
  deeper spots (a list element / URL field / thumbnail / link block that isn't
  the expected type) could still crash an image or "About" request. All are now
  type-guarded and fall through gracefully. (mame-curator-1086)
- A snapshot-pack folder the server can't read no longer takes the media
  feature down — it just disables that source. (mame-curator-1086)
- The "copy command" button no longer reads "Copied!" when you reopen the
  dialog without having copied again. (mame-curator-1086)
- Housekeeping: the API-key box trims pasted whitespace (and rejects a
  spaces-only key); three shipped media endpoints + one error code are now
  documented in the API spec; and several stale/dead doc references were
  corrected. (mame-curator-1086)

### FP32 — P10 closing-review fold-in (2026-07-02)

The closing indie-review of the media feature (run once all 11 P10 chunks had
shipped) found real defects the spec cold-eyes couldn't — they reviewed
contracts, not code paths. Fixed TDD, a failing regression test first.

**Fixed**

- An art source returning a valid-but-unexpected response (a JSON array or
  `null` instead of an object) could make an image request error out — and
  stay broken via a poisoned cache slot — instead of quietly trying the next
  source. Now it falls through the fallback chain as intended. (mame-curator-1085)
- The "copy `refresh-snaps` command" button no longer claims "Copied!" when the
  browser has no clipboard access (plain-HTTP LAN) or the copy is denied, and a
  stray file where the snapshot-pack folder is expected no longer takes the
  whole media feature down. (mame-curator-1085)
- The Wikipedia "Read more" link only renders for a genuine `https://` URL —
  defence against a poisoned/MITM link. (mame-curator-1085)
- Housekeeping: retired the dead 502 media-upstream error surface, made the
  rate-limiter safe under a non-monotonic clock, and the API-key dialog now
  shows the server's actual reason on failure instead of a generic message.
  (mame-curator-1085)

### P10 chunk 11 — Wikipedia "About" paragraph in the Alternatives drawer (2026-07-01)

**Added**

- The Alternatives drawer now shows a short Wikipedia "About" paragraph for the
  selected game, with a "Read more on Wikipedia" link and a CC-BY-SA
  attribution line. It appears only when a matching Wikipedia page exists —
  otherwise (or while loading) it's silently absent, since it's non-essential
  flavor text. Consumes the chunk-8 `GET /media/{name}/wiki` endpoint via the
  new `useWikipediaExtract` hook. (mame-curator-1005)

### P10 chunk 10 — Settings → Media source list (2026-07-01)

The Media tab in Settings gains a live list of your art sources.

**Added**

- A reorderable art-source list on Settings → Media: each source shows a
  status dot (green Active / grey Disabled), the image kinds it covers, and —
  when it's off — the reason why. Drag-free reorder (arrow buttons) sets the
  fallback priority, saved to your config. (mame-curator-1005)
- A "Configure…" button on MobyGames (when it has no key) opens a modal to
  paste your API key; on success the dot flips to green without a restart.
  (mame-curator-1005)
- A "Download pack…" button on progettoSnaps (when the pack isn't downloaded)
  opens a modal with the `mame-curator refresh-snaps` command and a copy
  button — run it in a terminal, reopen the tab, and it flips to green.
  (mame-curator-1005)

**Deferred**

- Turning a source fully off (a per-row enable/disable checkbox) is a
  follow-up (mame-curator-1084); chunk 10 ships reorder + status + the key /
  pack helpers. (mame-curator-1005)

### P10 chunk 9 — media source readiness + key-paste API (2026-07-01)

Backend for the upcoming Settings → Media tab: a way to see which art sources
are working and to paste a MobyGames API key.

**Added**

- `GET /api/media/sources` — per-source readiness: for each of the five art
  sources, whether it's active, whether it's in your fallback order, which
  image kinds it covers, and (if disabled) a human-readable reason (e.g.
  "no key configured" for MobyGames, "run refresh-snaps" for progettoSnaps).
  Surface-only — no network calls. (mame-curator-1005)
- `PUT /api/media/sources/{name}/secret` — paste a MobyGames API key; it's
  written to `data/secrets/mobygames.key` at mode 0600 (owner-only) via an
  atomic write, and the very next request picks it up (no restart). The key
  value is never logged and never appears in a config export. Unknown source
  name or empty key → 422. (mame-curator-1005)
- `SourceReadinessRow` / `SourceReadiness` / `SourceSecret` API schemas,
  mirrored in the frontend typed config. (mame-curator-1005)

**Security**

- The key-paste route uses loopback-trust (no auth gate) — the server binds
  `127.0.0.1` by default, consistent with every other write endpoint in the
  app. App-wide cross-site-request hardening is tracked as a future
  consideration (mame-curator-1083). (mame-curator-1005)

### P10 chunk 8 — Wikipedia "About" flavor-text endpoint (2026-07-01)

A new endpoint serves a one-paragraph Wikipedia summary for a game, for the
"About" section of the Alternatives drawer (the drawer UI itself lands later).

**Added**

- `GET /media/{name}/wiki` — returns a `WikipediaExtract` (`title` / `extract`
  / `url` / `license`) or JSON `null` when there's no matching Wikipedia page.
  It reuses the same Wikipedia REST summary the image source already fetches,
  so one lookup warms both caches. (mame-curator-1005)
- `src/mame_curator/media/wikipedia.py` — `WikipediaExtract` (frozen model)
  and `resolve_wikipedia_extract`, which shares the `wikipedia_limiter`
  rate-limit budget + the on-disk text cache with the chunk-5 image source,
  and applies the same parse-before-trust cache-poisoning guard.
- `WikipediaExtract` mirrored in the frontend typed config (`types.ts` + Zod
  `schemas.ts`) and added to the API type-sync gate. (mame-curator-1005)

**Behaviour note**

- The "About" paragraph is non-essential: if Wikipedia is rate-limited or
  unreachable, the endpoint returns `null` (the section just hides) rather
  than surfacing a 5xx error. (mame-curator-1005)

### P10 chunk 7 — media source registry + fallback orchestrator (2026-07-01)

The five P10 art sources become a real fallback chain. A media request now
walks the configured sources in order and returns the first hit, instead of
always going straight to libretro-thumbnails.

**Added**

- `src/mame_curator/media/resolve.py` — `resolve_image`, the fallback
  orchestrator: it walks the per-kind source chain, serving the first cached
  image and falling through past any source that rate-limits, errors, or has
  no candidate. A local snap-pack (`file://`) hit is served directly. Plus
  `build_registry`, the composition root that constructs the configured
  sources with the app-state rate limiters + MobyGames disabled-flag injected.
  (mame-curator-1005)
- `MediaSourceRegistry` (`media/sources.py`) — orders + filters the configured
  sources into a per-kind chain: unknown names dropped (one-time warning),
  `libretro` appended as the baseline, kind-mismatched and disabled sources
  skipped. (mame-curator-1005)
- `media.sources` config field (default order: libretro, progettoSnaps,
  arcadeDB, wikipediaImage, mobyGames) — the fallback priority; reorder to
  change which source is tried first. Mirrored in the frontend typed config.
  (mame-curator-1005)

**Changed**

- `GET /media/{name}/{kind}` now resolves through the fallback chain. **The
  502 `media_upstream_error` response is retired for media**: a single
  source's upstream 5xx / transport error no longer fails the request — the
  chain advances, and only a chain that misses everywhere returns 404
  `media_upstream_not_found`. This trades the 5xx-vs-404 distinction for
  resilience (one flaky mirror can't break a thumbnail). (mame-curator-1005)
- The keyless-MobyGames startup warning is now deduped process-wide, so
  per-request source reconstruction logs it once per process rather than on
  every thumbnail request. (mame-curator-1005)

### P10 chunk 6 — MobyGames key-handling (2026-07-01)

The fifth and final P10 fallback art source lands its key-handling half.
MobyGames needs a personal API key; the cover-image fetch that depends on
a real key to verify the response shape is deferred (mame-curator-1079).

**Added**

- `src/mame_curator/media/mobygames.py` — `MobyGamesSource` (boxart-only,
  `license_compatible=False`). Resolves an API key from `MOBYGAMES_API_KEY`
  or a mode-0600 `data/secrets/mobygames.key` dotfile (group/other-readable
  files are rejected with a warning), self-disables with a user-readable
  reason when no key resolves, and flips a process-wide `SourceDisabledFlag`
  on a 401/403 from a configured key. The lookup request carries the key in
  its query string, so every error/log message redacts it. Split into its
  own module so `sources.py` stays under the 500-line cap. (mame-curator-1005)
- `media.mobygames_rate_limit_per_min` config field (default 5 req/min) plus
  the `mobygames_limiter` token bucket and `mobygames_disabled` flag wired
  on `app.state` at lifespan startup. (mame-curator-1005)

**Deferred**

- MobyGames cover-URL parse + JSON-body caching — gated on a real API key
  to capture a fixture and verify the response field path. Until it lands,
  MobyGames participates in the chain (when keyed) but yields no covers;
  it is last in the default fallback order, so no user-visible regression.
  (mame-curator-1079)

### Cleanup / debt — frontend file-size + Snapshots caveat (2026-06-30)

Two `frontend` cleanup-debt items surfaced during the P14 docs work,
bundled by shared lane.

**Fixed**

- Settings → Snapshots now shows a one-line caveat that per-game review
  state is excluded from config snapshots, so review marks can't be
  rolled back there — recovery is via Activity replay. The caption
  (`settings.snapshotsStateExclusionNote`) was specified in the P14 spec
  but never shipped. (mame-curator-1078)

**Changed**

- `frontend/src/pages/LibraryPage.tsx` (579 lines) split under the §2
  frontend component hard cap of 350 lines — non-render logic extracted
  to a new `useLibraryController` hook plus pure helpers in
  `libraryPageHelpers.ts`; the JSX stays in the page so the source-text
  structural tests keep asserting the rendered shape. Behaviour-
  preserving (all 323 frontend tests green). (mame-curator-1077)

### P14 — Per-game review state (closed 2026-05-17)

Per-game `pending` / `reviewed` / `skipped` / `needs-decision` state
persists across sessions in `data/state.yaml` (sparse store —
absence = pending). Surfaces in the library grid via R / S / ?
keyboard shortcuts, a segmented filter in the sidebar, a frontend-
only badge on each card, and a header progress chip with a
walkthrough auto-advance toggle.

**Added**

- `src/mame_curator/filter/review_state.py` — frozen `ReviewState`
  Pydantic + two enums (`ReviewStateValue` storage 3-value,
  `ReviewStateFilter` query 5-value) + `load_review_state` loader
  mirroring `load_overrides`. `ReviewStateError` joins the typed-
  error hierarchy in `filter/errors.py`.
- Three routes on `api/routes/curate.py`: `GET /api/state`,
  `POST /api/state`, `DELETE /api/state/{short}`. Sparse-store
  enforced at the wire layer (`StatePostRequest.state: ReviewStateValue`
  rejects `pending` with 422 before the handler runs). No-op-write
  skip on both POST and DELETE.
- Per-request `?review_state=` filter on `GET /api/games`, applied
  in the route handler after the existing `keep()` slice (NOT in
  `run_filter()` — review state does not gate eligibility, so
  `world.filter_result` stays cached at world-build cost).
- `ActivityEvent` tagged union extended with a `REVIEW_STATE` arm +
  `ReviewStateDetails` payload. `state` and `previous` are plain
  `str` so the log records the sparse-store sentinel `"pending"`;
  `session_id` is the empty string per spec.
- `WorldState.review_state` field + `replace_world(review_state=)`
  kwarg as a **passive field swap** (INV-4 — review-state-only
  swaps leave `filter_result` `is`-identical to the base).
- Optimistic-UI `useReviewState` hook (React Query `onMutate` /
  `onError` rollback / `onSettled`; cache key `['reviewState']`).
- `useGameGridFocus` hook extracted from `LibraryGrid`'s existing
  FP21-T roving-tabindex, adds `focusNextPending(startIndex)` and
  `setActive(idx)`. The parameterised signature is load-bearing
  for the race the spec calls out (caller passes
  `activeIndex + 1` so the just-marked card is skipped regardless
  of when its state propagates).
- Frontend-only review-state badge on `GameCard` (parallel maps
  keyed by `ReviewBadgeKind`; lucide-react icons; tints
  `text-emerald-500` / `text-rose-500` / `text-amber-500`).
- Segmented review-state filter in `FiltersSidebar` (shadcn
  `RadioGroup`; `ToggleGroup` isn't in the project per spec).
- Grid R / S / ? handlers on `LibraryGrid` — toggle-on-same-key
  returns to pending; walkthrough auto-advance (default on) calls
  `focusNextPending(activeIndex + 1)` after a non-pending mutation;
  end-of-list surfaces a `walkthroughCaughtUp` toast.
- Drawer R / S / ? + ArrowUp / ArrowDown on `AlternativesDrawer`
  via `useKeyboard`. INV-7 — drawer mutations do NOT auto-advance
  regardless of walkthrough setting.
- LibraryPage header chip (`{handled}/{total} handled · {pct}%`)
  + walkthrough toggle persisted to
  `localStorage['mame-curator:walkthrough-mode']` (default `true`).
- 19 backend tests + 7 hook tests + 4 GameCard badge tests + 1
  cross-side parity contract test (INV-12) covering all 13
  invariants in `docs/specs/P14-review-state.md`.

**Notes**

- `data/state.yaml` does NOT snapshot (high-frequency keypress
  writes would churn the 200-entry shared snapshot pool); recovery
  is via `data/activity.jsonl` replay only.
- `frontend/src/pages/ActivityPage.tsx` already displays each
  event's human-readable `summary` — the chunk-4 emitter's
  `"marked sf2 as reviewed"` / `"cleared sf2"` summaries surface
  without a dedicated switch-case. The planned chunk-8 dedicated
  renderer folded into the generic path.
- US-keyboard-layout assumption for `?` (Shift+/ →
  `event.key === '?'`); R / S work on any layout. Follow-up could
  match `event.code === 'Slash' && event.shiftKey`.
- E2E Playwright spec deferred to a follow-up; per-test coverage
  in vitest + pytest pins behaviour against drift.

### Documentation bundle — README hero shot + CONTRIBUTING.md (closed 2026-05-16)

Two queued documentation items from 1.4.0 closed together as a single
docs bundle.

**Added**

- Hero shot at the top of `README.md` (`docs/screenshots/library.png`)
  and a new `## Screenshots` section showing the alternatives drawer
  (parent/clone picker), the filters tab in Settings, and the named-
  sessions panel.
- `CONTRIBUTING.md` covering local-dev quickstart, bug-report template,
  the local CI gate (backend five + frontend three), the TDD policy
  with per-module coverage floors, the per-feature `spec.md`
  requirement, Conventional Commits, a summary of the App-Build
  9-step phase loop, and a "what this project deliberately does not
  do" section.
- `frontend/screenshots/` directory holding a dedicated Playwright
  config (`playwright.config.ts`) + capture spec (`capture.spec.ts`)
  that regenerates `docs/screenshots/*.png` against the real
  `config.yaml`. Independent of `frontend/e2e/` so the regression
  suite continues to use the deterministic 6-machine fixture.

**Changed**

- `README.md`'s short "Contributing" section now points at the new
  `CONTRIBUTING.md` instead of restating commit conventions inline.

**Notes**

- The `settings — paths tab` capture was deliberately omitted from
  the spec — it renders the user's real `/mnt/...` mount paths, which
  isn't a good first-impression image for the README. Re-add behind a
  redaction step if it's wanted later.

### DS03 — Dependency freshness sweep (closed 2026-05-16)

8 clusters folding every direct dep + GitHub Actions pin + pre-commit
hook rev forward to its current latest stable, plus a new frontend CI
lane that gates `npm run lint` / `tsc --noEmit` / `npm test` on every
push. Spec at [`docs/specs/DS03-dependency-freshness.md`](docs/specs/DS03-dependency-freshness.md); closing
`/audit` returned clean (trivy/gitleaks/semgrep/ruff/bandit all zero
findings); closing `/indie-review` 4-lane sweep surfaced 7 actionable
findings folded as Cluster R1. Shipped across 10 commits
(`1916cd7..f9be074`).

Two new docs-tests at `tests/docs/` (`test_dep_pin_coupling.py`,
`test_no_pre_release_pins.py`) make the cross-pin invariants
(uv.lock ↔ pre-commit hook revs; ci.yml/release.yml ↔ pre-commit
gitleaks rev) CI-enforceable so the DS02-R2-shape "CI catches what
local missed" gap cannot recur for dep pins.

**Highlights (user-visible deliverables):**

- **Latest stable across the dependency tree.** Five Python runtime
  + dev floors bumped (`pydantic >=2.13`, `uvicorn[standard] >=0.47`,
  `sse-starlette >=3.4`, `hypothesis >=6.152`, `ruff >=0.15`).
  Eighteen frontend floors bumped (React 19.2.6, Vite 8.0.13,
  Vitest 4.1.6, Tailwind 4.3.0, TypeScript 6.0.3, ESLint 10.4.0,
  Playwright 1.60.0, etc.). Five pre-commit hook revs aligned.
- **Node 24 LTS.** `engines.node: "20.x"` → `"24.x"` (Node 20 reached
  End-of-Life April 2026; Node 24 is the current Active LTS).
- **New frontend CI lane.** `frontend-lint-types-test` job in
  `ci.yml` + `release.yml` (Linux-only matrix; reads
  `node-version-file: frontend/package.json` for the LTS floor;
  gates `npm ci` → `eslint` → `tsc --noEmit` → `vitest`). Closes the
  gap where every prior release shipped trusting local pre-commit
  for the frontend.
- **Opportunistic mypy 1 → 2.** The `>=1.13` constraint was unbounded
  so `uv lock --upgrade` pulled the major; `uv run mypy` returned
  clean on all 175 source files under `strict = true` unchanged, so
  the bump qualified under the spec's "non-breaking only" test. The
  mypy 2.0 strict-mode default-shifts (`--strict-bytes`,
  `--local-partial-types`) are documented inline in `pyproject.toml`
  so future contributors aren't surprised.
- **Cross-pin lockstep enforced.** New `tests/docs/test_dep_pin_
  coupling.py` asserts `uv.lock` ↔ `.pre-commit-config.yaml` parity
  for ruff/mypy/bandit and triple parity (`ci.yml` ↔ `release.yml` ↔
  `.pre-commit-config.yaml`) on `GITLEAKS_VERSION`. The HEAD-visible
  drift surfaced at Step 1 (pre-commit gitleaks `v8.21.0` vs CI
  `8.24.3`) is closed and the test prevents recurrence.
- **Spec-text drift caught.** Cluster H corrected `pnpm` →
  `npm` command samples in `docs/specs/{DS02,DS05}.md` that had
  diverged from `P06-frontend-mvp.md`'s source-of-truth ("npm not pnpm/yarn/bun").

**Deferred to follow-up phases (per the spec's non-breaking-only
rule):** pydantic v3, fastapi 1.0, react 20, vite 9, mypy 3.x,
`actions/upload-artifact` v5+, `actions/download-artifact` v5+,
`softprops/action-gh-release` v3, `pre-commit-hooks` v6,
`@types/node` v25.

### DS05 — Test-file seam-split sweep (closed 2026-05-16)

Three test files breaching their size caps split along stable seams;
one permanent fix for the DS02 R2 lesson wired into pre-commit.
Spec at [`docs/specs/DS05-test-file-seam-split.md`](docs/specs/DS05-test-file-seam-split.md); two cold-eyes
review loops converged on the implementation; closing `/audit`
returned clean (10/10 gates pass); closing `/indie-review` 5/5
lanes PASS with 2 LOW spec-history nits folded as Cluster R1.
Shipped across 7 commits (`738b418..d9c6817`).

Patterns addressed: three test files over their layer's hard cap
split into siblings + helper modules so the entire test suite
respects `coding-standards.md` § 2; one CI-only gate
(`tools/check_api_types_sync.py`) wired into `.pre-commit-config.yaml`
so the DS02 R2 "CI catches what local missed" gap is closed
permanently. No production-code changes; same tests run before
and after, just organised across more files.

**A — `SettingsPage.test.tsx` split (742 → 336 + 301 + 104)** `2e1f754`:

- New `_settingsPageFixtures.tsx` hoists the `render` wrapper +
  `config: AppConfigResponse` literal so all three test files
  import one source.
- `SettingsPage_render.test.tsx` (was L72-L349 of the original)
  carries the 9-tab headers + RetroArch Setup-banner `it.each`
  + Updates R36 banner + Filters/Picker chip-lists +
  Updates/Interface dropdown render-and-patch pairs.
- `SettingsPage_destructive_confirm.test.tsx` (was L520-L602)
  carries the FP12 § H + FP13 § B2 destructive-DAT-confirm
  cluster (4 `it` blocks).
- Main `SettingsPage.test.tsx` retains year-range, region-priority,
  snapshots, media-cache, paths, backup-export, restart-banner,
  cart_clear_on_copy + the DS02 D1 `?tab=` URL-state nested
  describe.

**B — `test_runner.py` split (526 → 240 + 277)** `1ed6d3f`:

- New `tests/copy/_runner_helpers.py` hoists `_machine` + `_plan`
  factory helpers so both test files import them.
- `test_runner_lifecycle.py` (was L274-L526) carries Pause /
  resume / cancel + DS01 + FP05 clusters.
- Main `test_runner.py` retains Dry-run + Apply + Playlist
  conflict tests.

**C — `test_dat.py` split (447 → 112 + 121 + 255)** `7b565f2`:

- `test_dat_basic.py` (was L13-L105): happy-path parsing.
- `test_dat_security.py` (was L107-L211): XXE entity
  exfiltration, billion-laughs DoS, zip-bomb member-size cap.
- `test_dat_validation.py` (was L212-L447): structural
  well-formedness, value-range checks, file-typing, driver-
  status rate-limiting, FP04 OSError surfacing.
- `mini_dat` fixture in `tests/parser/conftest.py` auto-inherited
  via pytest's conftest scoping; no fixture duplication.

**D — Permanent fix for the DS02 R2 lesson** `aa2ded0`:

- **D1:** `.pre-commit-config.yaml` gains a local
  `check-api-types-sync` hook (`pass_filenames: false`,
  `always_run: true`). The hook now fires on every commit so
  the Python ↔ TS drift gate runs locally, not just in CI.
- **D1-test:** `tests/tools/test_check_api_types_sync.py` pins
  two invariants: the script exits 0 at HEAD; `PYTHON_SOURCES`
  covers every `api/schemas*.py` sibling at HEAD (exact DS02 R2
  root-cause regression-lock — a future split that adds another
  sibling fires this test in the same commit).
- **D2:** `docs/standards/coding-standards.md` § 2 extended with
  an explicit test-file caps row (Python tests 500/300, frontend
  test files 500/300). Closes the test-cap ambiguity DS04 left
  unresolved.
- **D3:** `docs/journal/DS02.md` "What was learned" updated to
  cross-reference DS05 Cluster D as the closing fix for the
  R2 post-mortem follow-up.

**R1 — Closing-review fold-in (2 spec-history corrections)** `d9c6817`:

- **R1a:** `docs/specs/DS05-test-file-seam-split.md` § "Tests to write first" said
  "three structural-assertion tests"; HEAD has 18 cases across
  two files. Spec updated.
- **R1b:** spec named `_settingsPageFixtures.ts`; HEAD is `.tsx`
  (JSX requirement). Spec note added.

Five backend gates green at close: 605 pytest pass / 87% coverage /
0 ruff / 0 ruff-format / 0 mypy / 0 bandit. Frontend gates green:
301 vitest pass / 0 eslint / 0 tsc. New pre-commit gate green:
`check_api_types_sync.py` exits 0 at HEAD (89 models scanned across
12 files; 61 TS interfaces match).

### DS02 — Tier 3 structural debt sweep (closed 2026-05-15)

18 sub-bullets across 7 clusters sourced from the 2026-05-04 +
2026-05-14 indie-review Tier 3 partitions and the 2026-05-14
debt-sweep mechanical-drift batch, scoped down by Step 1
verification (6 of 17 original sub-items dropped as verified stale).
Spec at [`docs/specs/DS02-structural-debt-sweep.md`](docs/specs/DS02-structural-debt-sweep.md); cold-eyes review
converged through 2 loops; closing `/audit` returned clean; closing
`/indie-review` surfaced 3 MED + 1 LOW on the DS02 surface itself,
folded as Cluster R1. Shipped across 4 commits (`c0a6ad6..eb000e4`).

Patterns addressed: five source files over the 500-line hard cap
split into smaller modules; six hardcoded "Loading…" JSX strings
moved into `strings.loading.*`; skip-to-main link + `<main>` label
+ `aria-live` polite regions on route-level loading fallbacks +
sibling-landmark labels on Help / Library / Cart asides; Settings-tab
URL state via `useSearchParams`; AlternativesDrawer + CopyModal
wrapped in `ErrorBoundary` with named-string fallbacks; CHANGELOG
versioning-policy paragraph refreshed to current truth +
`frontend/package.json` lockstep with `pyproject.toml` at v1.2.0 +
new `.claude/bump.json` recipe entry; `revision_key_of` memoization
via `@functools.lru_cache(8192)`; `WorldState.bytes_by_machine`
precomputed at construction so `GET /api/games` per-request bytes-sum
drops from O(M × R) to O(|filtered|).

**A — Oversized source file splits (A1–A5)** `8bf3844`:

- **A1:** `frontend/src/api/types.ts` 1032 → 493 lines; zod validators
  extracted to sibling `frontend/src/api/schemas.ts` (591 lines —
  acknowledged "Deliberately not in scope" exception, see R1c).
  Public import surface preserved via re-export.
- **A2:** `src/mame_curator/cli/__init__.py` 631 → 187 lines; one
  module per subcommand under `cli/commands/{parse,filter,copy,setup,
  serve,refresh_inis}.py`; dispatching `build_parser()` + `main()`
  stay in `cli/__init__.py`. `argparse.set_defaults(func=...)`
  dispatch shape unchanged.
- **A3:** `frontend/src/strings.ts` 622 → 14 lines (re-export barrel);
  body extracted to `frontend/src/strings_internal.ts` (646 lines —
  pre-approved as "Deliberately not in scope": per-domain folder
  split would force every call-site to update its import path).
- **A4:** `src/mame_curator/copy/runner.py` 518 → 540 lines (file
  still over cap); `_resolve_conflicts` (~80 lines) extracted as
  module-level helper. Full per-phase decomposition of `run_copy`
  remains deferred per spec § Deliberately not in scope (warrants
  its own focused spec).
- **A5:** `src/mame_curator/api/schemas.py` 515 → 329 lines (re-export
  facade); 40 Pydantic models split into 5 sibling modules
  (`schemas_copy.py`, `schemas_fs.py`, `schemas_games.py`,
  `schemas_overrides.py`, `schemas_setup.py`). Sibling-file layout
  preferred over the originally-named `schemas/` package directory
  (functionally equivalent, one fewer directory).

**B — Hardcoded UI strings (B1/B2)** `eeaff05`:

- **B1:** added six `strings.loading.*` entries (`sessions`, `activity`,
  `stats`, `help`, `settings`, `generic`) matching the existing
  `error.*` / `confirm.*` namespacing.
- **B2:** replaced six literal "Loading…" JSX strings in
  `frontend/src/App.tsx` with `strings.loading.*` references.

**C — Accessibility polish (C1–C4)** `eeaff05`:

- **C1:** "Skip to main content" link added at the top of
  `AppShell.tsx` (standard `sr-only focus:not-sr-only` pattern);
  `<main>` gains `id="main"` + `tabIndex={-1}`.
- **C2:** `<main>` landmark labelled via `strings.a11y.mainLandmark`
  so screen readers announce "Main content, region" not just
  "main, region".
- **C3:** five route-level loading fallbacks in `App.tsx` wrapped
  in `<div role="status" aria-live="polite">` so screen readers
  announce route transitions.
- **C4:** four sibling-landmark `aria-label`s on `<aside>` / `<article>`
  in `HelpPage.tsx` (topic list + rendered topic), `LibraryPage.tsx`
  (FiltersSidebar), and `CartPanel.tsx`.

**D — Settings-tab URL state (D1)** `eeaff05`:

- **D1:** `SettingsPage.tsx` now persists the active tab via
  `useSearchParams` (`?tab=…`). Deep-linking a tab works; back-button
  moves between tabs; default-tab behaviour preserved when the param
  is absent.

**E — ErrorBoundary nesting (E1/E2)** `eeaff05`:

- **E1:** `AlternativesDrawer` wrapped in `<ErrorBoundary>` so a
  render error stays scoped to the drawer subtree instead of
  crashing the library page.
- **E2:** `CopyModal` wrapped in `<ErrorBoundary>` for the same
  reason. Named fallback strings wired in R1b.

**F — Mechanical drift (F1/F2)** `eeaff05`:

- **F1:** `CHANGELOG.md` versioning-policy paragraph rewritten to
  current truth ("v1.0.0 shipped at P09 (2026-05-04). Subsequent
  minor releases accumulate phase-closing tags between them…").
- **F2:** `frontend/package.json` bumped 0.0.1 → 1.2.0 to match
  `pyproject.toml`; `.claude/bump.json` recipe entry added so future
  `/bump` runs roll both versions in lockstep.

**G — Perf micro-fixes (G1/G2)** `eeaff05`:

- **G1:** `revision_key_of` in `filter/heuristics.py` decorated with
  `@functools.lru_cache(maxsize=8192)`. Each call inside
  `_cmp_revision` (twice per pair × N log N comparisons per
  candidate-group sort) now hits the cache instead of redoing the
  regex-and-tuple work. Tests in
  `tests/filter/test_picker_revision_memoization.py` call
  `cache_clear()` before each stateful assertion so process-wide
  state doesn't leak between tests.
- **G2:** `bytes_by_machine: Mapping[str, int]` precomputed on
  `WorldState` at construction (`api/state.py`); call sites in
  `api/routes/games.py` now do `O(|filtered|)` instead of
  `O(M × R)` per request.

**R1 — Closing-review fold-in (3 corrections)** `eb000e4`:

- **R1a:** `frontend/src/api/types.ts:6` comment mis-cited the DS02
  cluster id for the zod extraction ("A3" — the strings split;
  the types/schemas split is A1). One-line correction.
- **R1b:** DS02 spec § E1/E2 promised named fallbacks on the two
  modal `ErrorBoundary` wraps; HEAD wrapped both modals
  structurally but passed no `fallback` prop. Added
  `strings.errors.alternativesFailed` + `strings.errors.copyModalFailed`
  and wired `fallback` props on both boundaries using the project's
  existing alert-panel pattern. Test extended with two source-text
  grep assertions (RED pre-fix, GREEN post-fix).
- **R1c:** DS02 spec amendments — § A5 acknowledges the sibling-file
  layout that actually shipped (vs originally-named `schemas/`
  package directory); § "Deliberately not in scope" adds
  `frontend/src/api/schemas.ts` (591 lines) entry with the per-domain
  split rationale.

Five backend gates green at close: 583 pytest pass / 87.27% coverage
/ 0 ruff / 0 ruff-format / 0 mypy / 0 bandit. Frontend gates green:
301 vitest pass / 0 eslint / 0 tsc.

### FP28 — Tier 2 review fold-in: hardening + correctness (closed 2026-05-15)

14 sub-fixes sourced from the 2026-05-14 11-lane `/indie-review` (Tier 2
partition). Spec at [`docs/specs/FP28-hardening-correctness.md`](docs/specs/FP28-hardening-correctness.md); cold-eyes
review converged through 3 loops (33 verified findings folded inline);
closing `/indie-review` surfaced 3 findings (1 HIGH + 2 MEDIUM) folded
as Cluster R1. Shipped across 6 commits (`cb35f26..72505d8`).

Patterns addressed: concurrency invariants under non-loop-thread or
parallel-session entry (`JobManager._emit`, `recycle_file`), regex
mis-capture on nested parens (`_LICENSE_RE`) and false-positive on
parenthetical-title region words (`REGION_RE`), mixed-content text
truncation in `Machine.description`, half-wired dual-channel
warnings in `filter.runner`, raw `KeyError` leaking past the typed-
error boundary in `_apply_session`, missing boundary validation for
`paths.retroarch` / `paths.retroarch_core` (PATCH → launch chain),
missing browser-cache headers in `/media/*` proxy, wrong POSIX exit
code from `serve` on Ctrl-C, bare `except Exception` around
`create_app`, raw `ImportError` traceback from `refresh-inis`, and
the wizard-vs-runtime trust-model split for INI refresh.

**A — Concurrency hardening (A1/A2/A3)** `cb35f26`:

- **A1:** hoisted `JobManager._loop` assignment from `start()` to
  `__init__` (with optional `loop` parameter + fallback for sync
  test fixtures), then enforced the loop-thread invariant at the top
  of `_emit` via `RuntimeError` (so `python -O` cannot strip the
  guard). Check sits after the existing `_current-is-None` early
  return so FP21-L's no-op-on-cleared-current contract is preserved.
- **A2:** wrapped the `recycle_file` critical section in a stdlib
  `os.O_EXCL` lockfile at `recycle_root / f"{session_id}.lock"` —
  serialises parallel sessions in the same `session_id` without
  pulling a `filelock` dep. Orphan recovery threshold 60 s (~1200x
  the same-fs p99); same-process contention falls through to a 10 ms
  retry-sleep.
- **A3:** under A2's lock, the `target_dir_existed` snapshot is
  race-free; neither rollback path (manifest-write OSError, post-
  move OSError) can rmdir a directory another session relies on.
  Inline comments at the snapshot site and the lock-acquire credit
  the invariant.

**B — Correctness regex + extraction + typed errors (B1–B5)** `a85307d`:

- **B1:** rewrote `_LICENSE_RE`'s developer capture from `.+?` to
  `[^()]+?` — nested-parens inputs like `"Atari (JSA III) (Williams license)"`
  now correctly bind publisher=`"Atari (JSA III)"`, developer=`"Williams"`
  instead of mis-binding to `"Atari"` / `"JSA III) (Williams"`.
- **B2:** tightened `REGION_RE` with a two-branch form — after the
  region token, allow either (whitespace + comma/close-paren/EOL —
  `(World)`, `(USA, Set 2)`) or (whitespace + non-uppercase char —
  `(World 910411)`, `(Europe v2.1)`). Rejects `(World Heroes 2)`
  because `Heroes` starts with an uppercase H. The lookahead branch
  was added during testing after the initial single-branch form
  broke real MAME `(Region YearOrVersion)` patterns.
- **B3:** switched `Machine.description`'s source from
  `description_elem.text` to `"".join(description_elem.itertext()).strip()`
  — mixed-content `<description>Foo <i>bar</i> baz</description>`
  now yields `"Foo bar baz"` rather than truncating at `"Foo "`.
  Defensive (MAME DATs don't currently ship mixed-content).
- **B4:** wired `logger.warning(msg)` alongside the existing
  `FilterResult.warnings.append(msg)` at the three override-
  rejection paths in `filter/runner.py`. Dual-channel contract per
  `filter/spec.md` § Phase C.
- **B5:** wrapped the `sessions.sessions[sessions.active]` subscript
  in `_apply_session` and re-raised bare `KeyError` as
  `SessionsError(FilterError)`. Reachable only via Pydantic v2
  `model_copy` (which skips validators); direct construction is
  blocked by the existing `model_validator`.

**C — Boundary hardening (C1/C2)** `0281695`:

- **C1:** extended `_validate_paths` to gate `paths.retroarch` (POSIX
  `os.access(p, os.X_OK)` / Windows `shutil.which`) and
  `paths.retroarch_core` (`.exists()` on both platforms — cores are
  `dlopen`/`LoadLibrary`'d, not directly executable). Closes the
  PATCH-config → launch chain — pre-fix a malicious PATCH could land
  `paths.retroarch=/usr/bin/evil-thing` which `api/routes/games.py:275`
  would then hand to `subprocess.run`.
- **C2:** replaced `media_proxy`'s hardcoded `media_type="image/png"`
  with `mimetypes.guess_type(str(path))[0] or "image/png"` (suffix-
  sniffed) and added `Cache-Control: public, max-age=2592000, immutable`
  per design § 6.3 ("Cache is permanent by default"). Pre-fix every
  page-load re-fetched libretro thumbnails despite the permanent
  on-disk cache.

**D — CLI exit-code + error-surface drift (D1/D2/D3)** `8fe7641`:

- **D1:** wrapped `uvicorn.run` in `try/except KeyboardInterrupt:
  return 130` (defence-in-depth — uvicorn currently catches Ctrl-C
  internally) and changed the trailing return from 0 to 130 so the
  function honours POSIX convention regardless of which side ends up
  catching the signal.
- **D2:** narrowed the bare `except Exception` around `create_app()`
  to `(ConfigError, ParserError, FilterError)`. Programmer errors
  (RuntimeError, AttributeError, ...) now propagate as tracebacks
  instead of being squashed into a one-line stderr message. Per
  coding-standards § 9 typed-error hierarchy: the traceback IS the
  actionable signal.
- **D3:** lifted the three inline imports (asyncio, httpx,
  mame_curator.updates) in `_cmd_refresh_inis` into a `try/except
  ImportError` mirroring `_cmd_serve`'s guard. Defence-in-depth
  pattern consistency — httpx is a top-level dep so the ImportError
  path only fires in exotic install states (pip install --no-deps,
  broken wheel, partial editable install).

**E — Design § 6.7 deferral (E1)** `8dcae9d`:

- **E1:** new ADR at
  [`docs/decisions/0004-ini-refresh-trust-model.md`](docs/decisions/0004-ini-refresh-trust-model.md)
  recording the wizard-vs-refresh split (§ 6.6 promised mirrors +
  sha256 for the wizard bootstrap; § 6.7 runtime refresh stays
  silent on integrity), current refresh trust posture (HTTPS-only,
  AntoPISA repo, no per-file sha256), and the post-v1 hardening
  path. One-line cross-link added to design.md § 6.7 so the next
  reviewer doesn't re-raise the conflated flag.

**R1 — Closing-review fold-in (3 corrections)** `72505d8`:

- **R1.1:** C2 tests were dead — `if status != 200: return` short-
  circuited the cache-control assertion without raising, and the
  sniff test was a bare `pytest.xfail` with no body (both would
  have passed against pre-fix code, failing acceptance criterion 9's
  red-pre-fix / green-post-fix demand). Rewrote both tests using
  the existing `tests/api/test_routes_media.py` respx mock pattern.
- **R1.2:** D2's narrowed-except is semantically dead at the
  immediate call site — `create_app` is currently a pure FastAPI
  factory and config validation happens inside the async lifespan.
  Amended the inline comment to name the dead-code constraint as
  defence-in-depth for a future refactor.
- **R1.3:** FP28-hardening-correctness.md § B2 spec text described a single-branch regex
  tightening; updated the spec body to document the two-branch
  lookahead form that shipped, naming the regression that drove
  the refinement.

### DS04 — Test-suite quality sweep (closed 2026-05-15)

37 sub-fixes sourced from the 2026-05-15 5-lane test-suite audit
(parser+filter / copy / api+media+downloads / frontend components /
frontend pages+e2e) on commit `06fe3b8` (post-FP27). Spec at
[`docs/specs/DS04-test-suite-quality.md`](docs/specs/DS04-test-suite-quality.md); cold-eyes loop converged
on a single pass (10 findings folded inline); closing review surfaced
3 comment-drift findings folded as Cluster R1. Shipped across
5 commits (`dca57b2..d5918a0`).

Patterns addressed: dead-spec coverage (FP25-C rollback tests
contradicting `copy/spec.md:260`'s FP21-D supersession), vitest
prototype / global-state pollution leaks, unnecessary I/O (50k JSONL
twice, 6 MiB string allocations, 2.5 s Playwright sleep, 2 MB YAML
writes), FP##-named duplicate tests subsumed by canonical files, an
empty Hypothesis strategy, 11 redundant `afterEach(() => cleanup())`
calls under vitest auto-cleanup, and a hardcoded `/tmp/` path with
`# noqa: S108`.

**T1a — Tier 1 backend mechanical batch** `dca57b2`:

- T1.1: deleted two FP25-C rollback tests in `tests/copy/test_fp25_recyclebin.py`. The "rollback returns file to original" premise was retired by FP21-D's manifest-first ordering (`copy/spec.md:260`); the tests passed today only because `src.exists()` was trivially true on the post-FP21-D path. Two FP25-F tests remain.
- T1.4: replaced `JobManager(history_dir=Path("/tmp/unused"))  # noqa: S108` in `tests/api/test_fp21_fixes.py:233` with `tmp_path`.
- T1.5: collapsed three iterparse-OSError tests in `tests/parser/test_listxml.py` (one per `parse_listxml_*` callable) to one `@pytest.mark.parametrize`.
- T1.6: relocated `test_listxml_cloneof.py` + `listxml_cloneof.xml` fixture from `tests/filter/` to `tests/parser/`; added a `listxml_cloneof` fixture to `tests/parser/conftest.py`.
- T1.7: removed the dead `monkeypatch.setattr(executor, "copy_one", ...)` in `tests/copy/test_runner.py`. `runner.py:17` imports `copy_one` at module level, so only the runner-module patch is load-bearing.
- T1.9: dropped a bare `time.sleep(0.1)` after copy abort in `tests/api/test_routes_copy.py`; no assertion was gating the wait. Removed the now-unused `import time`.
- T1.10: hoisted `_plant_50k_activity_log` from per-test helper to a `@pytest.fixture` in `tests/api/test_routes_activity.py`; dropped a stale comment that claimed the planter wrote `f"/tmp/{i}"` (actual format is `f"sample://{i}"`).
- T1.13: parametrized two `retroarch_configured` setup-check tests in `tests/api/test_routes_stubs.py` over `(has_retroarch, has_core, expected)`; added the missing `core_only` case for completeness.

**T1c — Tier 1 frontend batch** `908df0c`:

- T1.2: `LibraryGrid.test.tsx` `beforeAll` now captures original `clientHeight`/`clientWidth`/`getBoundingClientRect` descriptors and restores them in a new `afterAll`. The prior stub leaked the 1200×600 dimensions into every later-running test file.
- T1.3: dropped a nested `beforeEach`/`afterEach` in `useCopySession.test.tsx` that bypassed `vi.stubGlobal` (so `vi.unstubAllGlobals` couldn't restore) and added a redundant cleanup. The file-level setup at line 57 already covers nested describes.
- T1.8: collapsed three `LibraryGrid` `data-columns` formula tests to one `it.each` table over `(layout, hint, expected)`, adding the `'auto'` case the original rerender-based test exercised inline.
- T1.11: dropped `page.waitForTimeout(2500)` in `frontend/e2e/fp25-ux-walkthrough.spec.ts`. Playwright's `expect(toasts).toHaveCount(1)` auto-polls up to 5 s — comfortably covers the 1500 ms dedup window without a hardcoded sleep.
- T1.12: `BackupTab.test.tsx` size-cap test stubs `File.size` via `Object.defineProperty` instead of allocating a 6 MiB string.
- T1.14: replaced the tautological `querySelectorAll('[role="button"]').length < 3000` assertion in the `LibraryGrid` virtualization test with a non-vacuous spacer-height check (≥ 10,000 px for a 3,000-card grid at 280 px row pitch / 5 cols).

**T2a — Tier 2 backend batch** `9817c56`:

- T2.9: deleted `test_copy_one_cleans_tmp_on_keyboard_interrupt` from `tests/copy/test_fp01_fixes.py`. The equivalent at `test_fp02_fixes.py:317` uses a `progress=` callback and exercises the same `_chunked_copy` write path; post-FP27 B1 both branches funnel through it.
- T2.10: deleted `test_recycle_same_name_same_second_does_not_clobber` from `test_fp01_fixes.py`. The equivalent at `test_fp02_fixes.py:158` exercises a stronger `session_id`-distinguishing assertion; the canonical `test_recyclebin.py:95` pins the dir-uniqueness contract.
- T2.11: deleted `test_copy_error_str_renders_path_suffix` + `test_copy_error_str_without_path` from `test_fp01_fixes.py`. Subsumed by `tests/copy/test_errors.py:15-46` which iterates over every `CopyError` subclass and additionally locks the FP07 A4 control-byte repr contract.
- T2.14: dropped the `@given(st.fixed_dictionaries({}))` decorator in `tests/api/test_routes_config.py:126`. The strategy only ever generated `{}`, so the test wasn't actually Hypothesis-driven. Removed four unused Hypothesis imports.
- T2.16: `test_overrides_oversized_yaml_rejected` + `test_sessions_oversized_yaml_rejected` swap 2 MB valid-YAML payloads for `b"0" * (1024 * 1024 + 1)`. The 1 MiB pre-parse cap fires on byte count alone.
- T2.17: dropped the `elapsed < 5.0` defence-in-depth checks in `tests/parser/test_dat.py`'s billion-laughs test. The `len(desc) < 1000` length assertion is the strong signal; wall-time thresholds on CI flake.
- T2.19: `test_copy_progress_callback_emits_chunks` writes its 3 MiB source file into `tmp_path` instead of the module-scoped `source_dir`, so `big.zip` doesn't leak into other tests that iterate over the shared fixture.

**T2b + T3 — Tier 2 frontend dedup + Tier 3 polish** `0011eb8`:

- T2.12: collapsed two near-identical 70-line `retroarch_configured` tests in `SettingsPage.test.tsx` to one `it.each` table over `(configured, expectedText)`.
- T2.13: dropped three unit-duplicate tests from `frontend/e2e/cart-flow.spec.ts` (expand chevron, remove row, Copy-disabled). All covered deterministically at unit level by `CartBar.test.tsx` + `CartPanel.test.tsx`. Kept only the +Add → footer-updates → ✓Added → banner-dismiss integration scenario. Also removed the surviving test's `page.waitForSelector` (locator auto-wait covers it).
- T3.1: removed 11 redundant `afterEach(() => cleanup())` blocks across `FiltersSidebar.test.tsx`, `ChipListEditor.test.tsx`, `DragReorderList.test.tsx`, `BackupTab.test.tsx`, `FsBrowser.test.tsx`, `SnapshotsTab.test.tsx`, `YearRangeEditor.test.tsx`, `useConfig.test.tsx`, `useFs.test.tsx`, `useCopySession.test.tsx`, `useValidateCart.test.tsx`. Vitest `globals: true` enables RTL auto-cleanup. Where the `afterEach` was load-bearing for other work (mock-clear), kept the block and dropped only the redundant cleanup line.
- T3.2: `FeaturedTilesRow.test.tsx` swapped `getByText('Capcom Classics').closest('button')` for `getByRole('button', { name: 'Capcom Classics' })` — RTL idiom + a11y-regression detector.
- T3.3: deleted the `pytest.skip` placeholder `test_no_listxml_self_parents_every_machine` in `tests/api/test_routes_games.py`. A skip-only body inflates the test count without proving anything; the canonical coverage lives directly above at `test_cloneof_map_collapses_winners` (FP23 regression).
- T3.4: tagged four tracemalloc-based streaming tests (`test_routes_activity.py` × 2, `test_cache.py`, `test_downloads.py`) with `@pytest.mark.slow`; registered the marker in `pyproject.toml`.
- T3.5: deleted `frontend/src/test/fixtures.ts` — 7-line doc-only stub promising a fixture that didn't exist.
- T3.6: `CmdKPalette.test.tsx` SECTION_ORDER export check now uses `expect(...).toBeDefined()` instead of `throw new Error(...)`.
- T3.7: dropped the tautological `cart.getAttribute('href')` assertion in `AppShell.test.tsx`.
- T3.8: `AppShell.test.tsx` active-link assertion switched from a `font-medium` Tailwind class check to `aria-current="page"` (a11y contract).
- T3.9: deleted `frontend/src/components/__tests__/EscOverlayBehavior.test.tsx`. The suite regression-locked Radix's built-in `<Dialog>`/`<AlertDialog>` Escape-key behaviour — library-coverage, not project code.
- T3.11: `playwright.config.ts` switched `trace: 'retain-on-failure'` to `trace: 'on-first-retry'`.
- T3.12: pinned the surviving outcome in `HelpPage.test.tsx:160` FP25-J test (sanitizer keeps `<img>` with `src=null`); dropped the early-return branch that made the assertion vacuous on the alternate outcome.
- T3.13: clarified the legacy-mtime fallback docstring in `tests/copy/test_recyclebin.py`'s `test_recycle_retention_purges_old_entries`.

**Cluster R1 — closing-review fold-in** `d5918a0`: three comment-only corrections from the post-DS04 review on the changeset itself.

- R1a: rewrote T3.3's `audit-trail` comment to point at the actual canonical test (`test_cloneof_map_collapses_winners` in the same file) instead of a non-existent `api/routes/spec.md`.
- R1b: fixed the row-pitch number in `LibraryGrid.test.tsx`'s spacer-height comment (`280` px, not `~320` px).
- R1c: corrected the HTML rationale in `AppShell.test.tsx` (`href` is inert on `<button>`, not "doesn't exist").

**Out of scope / deferred:**

- **T1.15** (audit's `_os.utime` legacy-fallback rewording) reframed to T3.13 — the legacy-mtime code path is still live and correctly exercised.
- **T2.1–T2.4** (helper hoisting `_machine` / `_plan` / `_seed_existing_playlist` / `_entry` / `_make_job` to conftest) — the helpers are duplicated across 2–4 sites each, but file-cap acceptance criterion isn't met by helper hoisting alone (the two over-cap files need structural splits). Deferred to a future sweep.
- **T2.7** (extract 50-line YAML literal from `tests/api/conftest.py` to a fixture file) — same rationale.
- **T2.18** (remove 6 Linux-only OSError-skip clauses) — audit was incorrect; CI matrix is multi-OS (`ubuntu-latest, macos-latest, windows-latest` per `.github/workflows/ci.yml:20`). The OSError-skip clauses defend against Windows/macOS filesystem behaviour and are load-bearing. Dropped from scope.
- **T3.10** (collapse `SettingsPage.test.tsx:506-587` DAT-confirm cluster) — the four tests assert different aspects of the confirm-flow and a structural collapse risks regression. The file remains over the hard cap and is covered by the conditional `[mame-curator-1034]` roadmap follow-up.
- **Three conditional roadmap follow-ups** (`[mame-curator-1034/1035/1036]`) opened at DS04-spec-time for files that might stay over-cap after the sweep. Post-DS04 sizes: `SettingsPage.test.tsx` 686→665, `tests/copy/test_runner.py` 528→526, `tests/parser/test_dat.py` 453→447. All three stay over-cap (685 → 665 still > 500; 526 still > 500; 447 still > 300 soft cap). Entries remain `📋` for a future sweep.

**Acceptance result:** 552 backend tests → 546 (-6 net: -2 FP25-C, -2 from parametrize collapses, -1 dup KeyboardInterrupt, -2 dup CopyError __str__, -1 pytest.skip placeholder, +2 from added retroarch core_only case + various). Frontend 280 → 278 (-2 from EscOverlayBehavior deletion; T1.8 + T2.12 + T3 net neutral). Coverage 86.94% (unchanged within tolerance). Three file caps still over hard cap, tracked as conditional follow-ups.

### FP27 — Tier 1 review fold-in: zombie features + data integrity (closed 2026-05-14)

16 sub-bullets sourced from the 2026-05-14 11-lane `/indie-review`
Tier 1 partition: 9 zombie-feature reconciliations (with A6 split
a/b/c = 11 sub-fixes), 5 data-integrity hardening fixes, 2 doc-drift
fixes, plus closing-review Cluster R1 (4 fixes on the FP27 surface
itself). Spec at [`docs/specs/FP27-zombie-features-data-integrity.md`](docs/specs/FP27-zombie-features-data-integrity.md);
cold-eyes review converged on loop 5 (0 residual findings). Shipped
across 5 commits (`cfe612c..976b119`).

**T1a — A1/A2/A7/A9/C1/C2 mechanical batch** `cfe612c`:

- A1: `filter.ConfigError` deleted (no `raise` sites in `src/`;
  Pydantic `ValidationError` covers reachable validation).
- A2: `copy.PreflightError` deleted (FP07:101 flagged it three
  releases ago; no `raise` sites have appeared).
- A7: `--version` wired (`argparse action="version"`); `cli/spec.md`
  caveat dropped.
- A9: `parse_listxml_bios_chain` + `BIOSChainEntry` exported via
  `parser.__all__`; `parser/spec.md` documents both.
- C1: `CLAUDE.md` arch diagram drops stale `(P04 — next)`; P04 +
  P05 + P07 marked ✅.
- C2: `help/` + `setup/` ghost-module rows removed from `CLAUDE.md`
  + `README.md` diagrams; one-line annotation points at the real
  surfaces (`api/routes/help.py` and `api/routes/stubs.py`).

**T1b — A3 recyclebin activity events** `65615fb`: `recycle_file` +
`purge_recycle` append `FILE_RECYCLED` / `RECYCLE_PURGED`
`ActivityEvent` rows via the existing `copy.activity.append_activity`
writer + typed `*Details` constructors. Sentinel
`session_id="_purge"` for system-scoped purge action. Append
failures `logger.exception` (soft failure; FS state is primary
contract).

**T1c — Frontend Tier 1 batch** `4c54be4`:

- A4: `useCopySession.resolveConflict` removed; `CopyModal`'s three
  conflict buttons become a single read-only banner pointing at
  abort + restart with updated `append_decisions` (the only real
  resolution path — there is no `/api/copy/resolve-conflict`
  endpoint and post-v1 work would add one).
- A5: CmdK `'games'` + `'settings'` sections dropped at four
  lockstep call-sites (type union, `SECTION_ORDER`, `grouped`
  initializer, `strings.cmdK.sections`); palette hosts only
  `'actions'` + `'help'`.
- A6a: design-spec `Esc` bullet credits Radix `<Dialog>` /
  `<AlertDialog>` primitives (which deliver the behavior
  ambiently). Regression-lock at `EscOverlayBehavior.test.tsx`
  pins the empirical behavior for both primitives.
- A6b: `/` wired in `App.tsx`; second `useKeyboard` binding focuses
  `#filters-search` on the library FiltersSidebar.
- A6c: design-spec chord cohort (`?`, `g …`, `j`/`k`, `o`/`Enter`,
  `a`, `n`) struck with a note pointing at a P14-class follow-up
  for the chord engine + focused-card model.
- A8: `strings.ts` orphan-key sweep cleared. Deleted
  `historyEmpty`, `resetConfig`, `launchNotConfigured`. New
  `frontend/src/__tests__/strings.test.ts` runs the sweep with a
  `DYNAMIC_ACCESS_PARENTS` allowlist enumerating 20 legitimate
  `strings.<parent>[<var>]` patterns so future drift gets caught.

**T2 — Tier 2 data integrity** `2d9078e`:

- B1: `copy_one` fsync gap closed. `_chunked_copy` adds
  `fout.flush(); os.fsync(fout.fileno())` inside the `with` block;
  both write paths funnel through `_chunked_copy`; adds
  `fsync_parent_dir(dst)` after `os.replace`.
- B2: `restore_snapshot` stage-then-promote. Snapshot bytes land in
  `<snap_dir>/_restore_staging/<name>` first; live-target replaces
  run only after every staging write succeeds.
- B3: `download()` streams chunks straight to `.tmp` sibling of
  `dest`. Sha256 incremental; on cap-abort or mismatch, close-then-
  unlink the `.tmp` (Windows-safe order); `fsync` + parent-dir
  fsync wrap the `os.replace`.
- B4: `fetch_with_cache` rejects non-http(s) schemes before any
  network call; adds `max_bytes` cap (default 16 MiB) via
  `client.stream("GET", url)` + `aiter_bytes(64*1024)` writing to
  `.tmp` sibling.
- B5: `GET /api/activity` streams the JSONL line-by-line. Replaces
  `read_text(...).splitlines()` with `open()` +
  `deque(maxlen=page * page_size)`; slice formula
  `list(reversed(deque))[start:start+page_size]`. Per-request RAM
  scales with the deque, not the file size.

**Cluster R1 — closing-review fold-in** `976b119`: closing
`/indie-review` on the FP27 surface surfaced four findings on the
changeset itself.

- R1a: `downloads.py` — hoisted `tmp` binding above the attempt
  loop + widened the cleanup `except` to `(httpx.HTTPError,
  OSError)` so a flush/fsync OSError on the success path can't
  orphan a `.tmp`.
- R1b: frontend `/` binding — `e.preventDefault()` hoisted to the
  first handler line so Firefox's typeahead-find never wins
  off-route (`/help`, `/settings`, …).
- R1c: drive-by — removed a redundant inner `import shutil` in
  `api/persist.py:_prune_old_snapshots` (the top-level `import
  shutil` added for B2 made it ruff F811-adjacent dead code).
- R1d: `EscOverlayBehavior.test.tsx` regression-lock tightened to
  cover plain `<Dialog>` in addition to `<AlertDialog>` — the
  design-spec line credits both Radix primitives.

Deferred (filed for follow-up, not Tier 1):

- `/api/activity` deque preallocation DoS on unbounded `page`
  parameter — file for FP28 / DS02.
- `ActivityLogError` observability — caller can't see audit-trail
  drop on append failure (spec acknowledged as soft failure;
  post-v1 follow-up if needed).
- `--version` subparser propagation — currently top-level only,
  matches A7 spec; subparser inheritance is a follow-up.

Gate at close: 551 backend tests + 279 frontend tests + ruff + ruff
format + mypy + bandit + eslint + tsc all green. Tag:
`FP27-complete`.

### FP21 — `/indie-review` Tier 2 hardening sweep (closed 2026-05-11)

20 sub-bullets across `filter/`, `copy/`, `api/`, `downloads.py`,
`run.sh`, and the frontend, sourced from the 2026-05-04 multi-agent
review's Tier 2 fold-in. Real-bug class — manifests on common paths
but not a security hole or silent-loss vector. Shipped across 5
commits:

- **Filter A/B/C** `8363996` — `picker.explain_pick` now records the
  FIRST decisive tiebreaker per opponent (with union across opponents)
  instead of every tiebreaker that returned `<0` against any opponent;
  `tests/snapshots/filter_smoke.json` regenerated. `drops._device`
  uses strict-identity `m.runnable is False` so a future widening to
  `bool | None` doesn't flip "unknown" into DEVICE. `filter/spec.md`
  clarifies the per-opponent first-decisive semantics and the typed-
  error contract (loader → `SessionsError`; direct construction →
  Pydantic `ValidationError`).
- **Copy D/E/F/G** `e7a88f1` — `recyclebin.recycle_file` writes a
  per-file `<basename>.manifest.json` (was a per-dir `manifest.json`
  that multiple files in the same session overwrote), and writes the
  manifest BEFORE moving the file so the source is intact under any
  single-step failure. `preflight.preflight` includes BIOS-chain zips
  in `total_needed` and subtracts `already_copied` so the free-space
  gap reflects what `run_copy` actually transfers. `purge_recycle`
  decides eligibility from the latest `recycled_at` across manifests
  (legacy `manifest.json` fallback supported), and accumulates
  `bytes_freed` only after a successful `rmtree`. `executor.copy_one`
  wraps the initial `src.stat()` in `try/except FileNotFoundError →
  SKIPPED_MISSING_SOURCE` instead of FAILED.
- **API H + J** `f24a458` — `routes/media.media_proxy` returns
  `FileResponse(path)` instead of sync `path.read_bytes()` so the
  asyncio event loop interleaves under thumbnail fan-out.
  `routes/games.launch_game` raises typed
  `RetroArchNotConfiguredError(422)` and `RomFileNotFoundError(404)`;
  `strings.ts` byCode entries land beside the new codes — closes
  FP22-D that was deferred so the strings.ts no-dead-entry contract
  held.
- **API I/K/L/M/N/O** `0311040` — lifespan shutdown logs a WARNING
  on `thread.is_alive()` after join timeout (was silent detach).
  `JobManager._events_iterator` snapshots history to local tuples
  before `heapq.merge` and registers the subscriber before draining
  — fixes a real `deque mutated during iteration` race and a "lost
  events between replay and append" gap. L investigated and ruled
  non-reachable; defensive guard pinned with a test.
  `persist.snapshot_files` prunes oldest siblings beyond
  `MAX_SNAPSHOTS = 200`. `routes/config.patch_config` validates the
  body through a new `AppConfigPatch` (extra='forbid') per spec line
  647, with `deep_merge` depth-capped at 10 as defence-in-depth.
  `routes/config.import_config` drops `data/import.in_progress`
  during the 4-file batch so a startup-time check can detect a
  half-applied import.
- **Downloads P + run.sh Q + frontend R/S/T** `b6c6728` —
  `downloads.download` streams via `client.stream` +
  `aiter_bytes`, summing against `DEFAULT_MAX_BYTES = 100 MB` with
  Content-Length pre-check. `run.sh` pins `curl --proto '=https'
  --tlsv1.2` on the uv installer pipe. `useAlternatives`'
  `useOverride` + `useLaunchGame` bake `toastApiError` into
  `onError`. `useKeyboard` stores bindings in a ref so the listener
  registers once per lifetime — chord shortcuts (`g l`) now survive
  re-renders. `LibraryGrid` adds composite-grid semantics:
  `role="grid"` + `role="row"` + `role="gridcell"` with roving
  `tabindex`, arrow / `j` / `k` / `o` / Enter / Home / End nav, and
  `virtualizer.scrollToIndex` on focus moves.

**FP25-C envelope superseded:** the move-then-rollback approach is
replaced by FP21-D's write-then-move ordering. `RecycleError.recycled_orphan`
remains as a vestigial field (never set under the new ordering) for
backward compat with FP26-P callers.

**Test totals:** 523 backend / 273 frontend pass; coverage 86.79%;
ruff + ruff format + mypy + bandit + eslint + tsc all clean.

### FP26 — FP25 closing-review fold-in + UX e2e walkthroughs (closed 2026-05-11)

21 sub-bullets sourced from FP25's closing `/audit` + 4-lane
`/indie-review` (5 Tier 1 + 12 Tier 2 + 15+ Tier 3) plus the user's
mid-session Playwright UX walkthrough scope-add. Shipped across
five commits:

- **Tier 3 (Playwright UX walkthroughs)** `dddae88` — new
  `frontend/e2e/fp25-ux-walkthrough.spec.ts` (4 cases): cold-start
  outage → one Sonner toast (FP25-G); LibraryErrorPanel sticky-
  panel + Retry-disabled flow (FP25-H, captured FP26-V buggy
  behavior); HelpPage scoped DOMPurify end-to-end (FP25-I/J — no
  `<script>` survives, `target="_blank"` carries
  `rel="noopener noreferrer"`, `data:` URL stripped); settings
  restore failure persistent alert (FP25-K(12) UX shape).
- **FP26-V (NEW Tier 1)** `8b70f34` — `LibraryPage` keeps the
  error panel mounted while a refetch from an errored state is
  in flight. React Query v5 resets `isError` to false during
  refetch; the old `{games.isError ? <Panel/> : <Grid/>}` ternary
  unmounted the panel, so FP25-H's `disabled={isFetching}` /
  "Retrying…" affordance never reached the user's screen. Fix:
  `games.isError || (games.isFetching && errorUpdatedAt >
  dataUpdatedAt)`. The Playwright walkthrough caught it; unit
  tests didn't because they rendered the panel directly with
  `isFetching=true`, bypassing the host's conditional.
- **Tier 1 + L + H batch** `a54dd10` — FP26-A strengthened
  world_lock test sufficiency via the `asserted_set_world`
  monkey-patch (per-route + cross-route concurrent test both
  assert `tracker.held` at every `set_world` call); FP26-B
  wrapped `mkdir(parent)` in `ActivityLogError` envelope; FP26-C
  fixed FP25-F's vacuous assertions (now `rglob` over the whole
  recycle tree); FP26-D extended FP25-E skipif to "skip unless
  linux" (macOS fork hazard); FP26-H added the 0-byte-write
  defensive-branch test; FP26-L dropped the dead FP25-K(12)
  `restore.isPending ? null : ...` conditional (React Query 5
  already clears `error` on `mutate()`).
- **Tier 2 batch** `1653737` — FP26-E P04 spec `_deactivate`
  enumeration; FP26-F best-effort parent-dir fsync on first
  activity append (`_atomic._fsync_parent_dir` renamed to public
  `fsync_parent_dir` per Rule of Three); FP26-G `copy/spec.md`
  drift cleanup (FP25-C "open" stale text rewritten, broken
  `§ Errors envelope` reference fixed, `ActivityLogError` added
  to enum); FP26-I `queryClient.test.tsx` calls
  `_resetApiErrorToastDedupForTests()` in beforeEach; FP26-J/K
  apiErrorToast docblock acknowledges deliberate unboundedness +
  names the rejected `toast({id})` alternative; FP26-M
  allowlist-004 line citation refreshed to grep-instruction +
  `helpSanitizer.sanitize(...)` wording; FP26-N `_TrackingLock`
  duck-type rationale; FP26-P `RecycleError.recycled_orphan`
  attribute for double-failure machine-readable signal.

Final five-gate close: 504 backend tests (1 skipped) / 273
frontend tests / 9 e2e specs / coverage 87% / ruff + ruff format +
mypy + bandit (0 findings all severities) / ESLint + tsc clean.
`frontend/dist/` rebuilt.

Workflow lesson saved: e2e walkthroughs catch a class of bug unit
tests miss — host-component conditionals that unmount the child
during the very state the child is meant to handle. Filed via the
user's mid-session "use Playwright to walk through features"
direction; FP26-V is the canonical example. Pattern: any feature
whose user contract is "X becomes visible while Y is pending"
needs an e2e walkthrough exercising the HOST's render condition,
not just the child component in isolation.

### FP20 — `/indie-review` Tier 1 security + data-loss fold-in (closed 2026-05-11)

The 2026-05-04 multi-agent indie-review surfaced 12 sub-bullets across
10 lanes — parser XXE/zip-bomb (A), copy non-atomic writes (B), API
mutation lock not installed (C), sandbox allowlist admits stale paths
(D), help-dir env-override symlink (E), download URL scheme allowlist
(F), useApiQuery silent-failure path (G), GameCard aria-label clobber
(H), LibraryPage error-panel gap (I), SnapshotsTab restore-error
surface (J), FsBrowser Esc-closes-everything (K), HelpPage DOMPurify
config hardening (L). All 12 shipped across 14 commits on 2026-05-11:

- **A** `c3ee50c` — parser/dat.py + parser/listxml.py + tests; explicit
  `resolve_entities=False / no_network=True / huge_tree=False /
  load_dtd=False` hardened-iterparse kwargs at all four call sites,
  plus a 256 MiB cap on `zf.getinfo(member).file_size` before
  extraction.
- **B** `6a12a93` — copy/activity.py (`os.open + os.write` bypasses the
  BufferedWriter split risk); copy/recyclebin.py + copy/playlist.py
  routed through `_atomic.atomic_write_text` (Rule-of-Three honoured).
- **C** `61fbc68` — `app.state.world_lock = asyncio.Lock()` installed
  in `api/app.py` lifespan; `patch_config`, `restore_config_snapshot`,
  `import_config`, `fs_grant_root`, `fs_revoke_root` converted to
  `async` and wrapped in `async with`.
- **D** `52a112c` — `compose_allowlist` filters `granted_roots` to
  entries that satisfy both `exists()` and `is_dir()`; dropped entries
  emit INFO log naming the resolved path.
- **E** `73f2df8` — `_help_dir()` resolves both branches (override +
  package-relative) so callers operate on the canonical path.
- **F** `c49225b` — `download()` rejects schemes outside `{http, https}`
  via `_check_scheme` applied to the primary URL and every mirror
  before any HTTP attempt. Typed `InvalidUrlError(DownloadError)`.
- **G** `76a3010` — `createAppQueryClient()` factory wires
  `queryCache: new QueryCache({ onError: toastApiError })` so every
  failing query funnels through the global toast helper.
- **H** `7cc8796` — GameCard drops the `aria-label` clobber on its
  wrapper; an `aria-labelledby` to a per-card `id`-bearing `<h3>` plus
  decorative `alt=""` on the box-art image.
- **I** `4b4faca` — new `LibraryErrorPanel` (alert role, title + hint +
  Retry button); LibraryPage renders the panel in place of the grid
  when `games.isError`, with `games.refetch()` on Retry.
- **J** `3bb01ef` — `SnapshotsTab.restoreError` prop renders a
  persistent alert above the snapshot list (mirrors `BackupTab.error`);
  `App.tsx` SettingsRoute derives the message from `restore.error`
  (ApiError.detail preferred).
- **K** `e149c1c` — `FsBrowser` renders only one dialog layer at a
  time — when sandbox-blocked, the browse Dialog is unmounted and the
  AlertDialog is the sole open layer.
- **L** `c9e61b5` + `d819181` — HelpPage DOMPurify hardened:
  `ALLOWED_URI_REGEXP = /^(?:https?|mailto):/i`, `FORBID_TAGS =
  ['style', 'form']`, `FORBID_ATTR = ['style']`, a `forceKeepAttr` hook
  preserving `target="_blank"`, an `afterSanitizeAttributes` hook
  setting `rel="noopener noreferrer"`, and a `data:` src strip for
  IMG/SOURCE/AUDIO/VIDEO/TRACK closing the `DATA_URI_TAGS` bypass.

Closing `/audit` (semgrep + gitleaks on the FP20 surface plus CI-clean
ruff/mypy/bandit/eslint/tsc) returned a single allowlist-004 re-
confirmation; the 5-lane `/indie-review` surfaced 1 Tier 1 spec-
violation (`world_lock` covers only 5 of 7 spec-required routes), 7
Tier 2 hardening gaps, and 10 Tier 3 polish items. All 11 batched into
`FP25` for the closing-review fold-in. FP20 stays open until FP25
closes; `FP20-complete` tag will fire then.

### FP25 — FP20 closing-review fold-in (closed 2026-05-11)

11 sub-bullets sourced from FP20's closing `/audit` + 5-lane
`/indie-review` (1 Tier 1 / 7 Tier 2 / 10 Tier 3 polish items grouped
into K). All 11 shipped per-sub-bullet TDD across 8 commits:

- **A** `d617cd6` — `world_lock` on the remaining 7 mutation routes
  (`api/routes/curate.py` overrides POST/DELETE + sessions POST/DELETE,
  activate, _deactivate; `api/routes/games.py:put_notes`). Converts
  each to `async def`, drops `Depends(get_world)`, re-reads
  `request.app.state.world` inside `async with
  request.app.state.world_lock`. New acceptance test fires two
  `asyncio.gather`-ed cross-route mutations and asserts both edits
  land. Closes the data-loss class on concurrent PATCH +
  sessions/overrides/notes races.
- **B** `87b32de` — `copy/activity.py` durability + typed
  `ActivityLogError`. `append_activity` now loops on short writes
  (POSIX permits short returns on regular files), issues a best-
  effort `os.fsync` (suppressed on tmpfs / some networked mounts),
  and wraps `os.open` / `os.write` failures in the new
  `ActivityLogError(CopyError)` envelope. `copy/spec.md` § Activity
  log updated to name the new semantic explicitly.
- **C** + **F** `f569953` — `copy/recyclebin.py` manifest atomicity
  envelope. The manifest write now runs inside try/except: on
  `OSError`, `shutil.move` rolls the recycled file back to its
  original path (all-or-nothing) and the empty target_dir is cleaned
  up if this call created it. FP25-F tests monkeypatch `os.replace`
  inside `atomic_write_text` to fail and assert no `manifest.json` /
  no `.tmp` files remain.
- **D** `d210aa6` — `_atomic.atomic_write_*` perm-mode pinned at
  0o644 via `os.fchmod(tmp.fileno(), 0o644)`. Parity with
  `copy/activity.py:append_activity`'s `os.open(..., 0o644)`; the
  pre-FP25-D 0o600 default left half the data dir owner-only.
- **E** `efd6b6b` — concurrent-append property test for the activity
  log. Fork two child processes each appending 20 × 6 KiB events,
  assert every resulting JSONL line parses cleanly and the per-child
  counts match. Exercises POSIX O_APPEND atomicity end-to-end.
- **G** `32d66cb` — `toastApiError` 1500 ms dedup window keyed on
  `(code, detail)`. Cold-start outages (9+ near-simultaneous query
  failures) now collapse to one toast; distinct errors still surface
  separately; >1.5 s later the same key re-toasts.
- **H** `84c55cb` — `LibraryErrorPanel` Retry disabled while
  `isFetching`. Optional `isFetching?: boolean` prop swaps the label
  to "Retrying…" and `disabled`s the button so a frustrated user
  can't queue redundant refetches.
- **I** + **J** `b21fe08` — HelpPage scoped DOMPurify instance via
  `DOMPurify(window)` so the `target="_blank"` `forceKeepAttr`, the
  rel-injection, and the data:-URL strip don't leak to the global
  singleton. **J** strengthens the FP20-L data-URL test to a
  deterministic outcome (either `<img>` absent OR `<img>` with no
  src) instead of the vacuous pre-FP25-J assertion.
- **K** `19cc9b2` — 12-item doc + comment cleanup batch: parser nosec
  rewrite (1), zip-bomb cap comment (2), Billion Laughs timing relax
  to 5 s (3), `_atomic.py` noqa SIM115 reason (4), `help.py` drop
  redundant `.resolve()` (5), `fs.py` dedupe FP20-D INFO log via
  module-level seen-stale set (6), GameCard `aria-labelledby` id
  uniqueness invariant doc (7), queryClient test
  `toHaveBeenCalledTimes(1)` (8), SnapshotsTab `restoreError` JSDoc
  lifetime contract (9), HelpPage tagName casing comment (10), drop
  dead `el.getAttribute?.` optional chain (11), App.tsx clear
  `snapshotRestoreError` while `restore.isPending` (12).

Tests at FP25 step 4 close: 502 backend (1 skipped) / 273 frontend /
coverage 87.x% / ruff + ruff format + mypy + bandit / eslint + tsc
clean. `frontend/dist/` rebuilt.

Closing `/audit` returned clean across ruff + ruff format + mypy +
bandit + semgrep (0 results on 65 Python files) + gitleaks (`[]`)
+ ESLint (errors=0 warnings=0) + tsc. **The 4-lane `/indie-review`
surfaced 5 Tier 1, 12 Tier 2, and 15+ Tier 3 findings**, focused
on test sufficiency (the FP25-A acceptance test passes even
without the lock; FP25-F asserts inside an always-false branch),
one typed-error envelope hole (`mkdir(parent)` in `activity.py`
escapes `ActivityLogError`), and a macOS-fork hazard in FP25-E.
User also added a fifth scope item: Playwright e2e walkthroughs
that validate the FP25 user-facing changes end-to-end. All 5
Tier 1 + 12 Tier 2 + Playwright walkthroughs batched into `FP26`;
FP25 stays open until FP26 closes.

### FP22 — Launch button gates on RetroArch config (closed 2026-05-08)

User reported a 422 on POST `/api/games/{name}/launch` after
clicking Launch with `paths.retroarch` / `paths.retroarch_core`
unset in `config.yaml`. The Launch button shipped unconditionally
(FP19) and the Setup banner didn't track RetroArch state, so the
gap only surfaced via a toast after click. FP22 closes that gap.

- **A** `/api/setup/check` now returns `retroarch_configured: bool`
  — the AND of the two paths being non-null. Pydantic + TS + Zod
  mirrors in lockstep; three new pytest cases cover default-false,
  one-of-two-set, and both-set.
- **B** AlternativesDrawer accepts a `retroarchConfigured?:
  boolean` prop. The Launch button disables when it's anything
  other than strictly `true` (so `undefined` while the
  `useSetupCheck` query loads also gates), and an inline hint
  links to `/settings?tab=paths` when the prop is `false`. Three
  new vitest cases.
- **C** Settings page Setup banner gains a "RetroArch: configured"
  / "RetroArch: not configured" line, mirroring the existing INI
  status line. Two new vitest cases.
- **D** Friendly toast copy for the 422 envelope was deferred to
  FP21 § J — the typed `RetroArchNotConfiguredError` from that
  fix-pass carries the `code` field; the byCode mapping lands
  there beside the code it describes (strings.ts forbids dead
  byCode entries).

Tests: 458 backend (1 skipped) / 246 frontend / coverage 87.00% /
ruff + mypy + bandit + types-sync clean / eslint + tsc clean.
`frontend/dist/` rebuilt.

### FP24 — P15 closing-review fold-in (closed 2026-05-08)

P15's closing `/audit` returned 4 actionable lint findings; the
8-lane `/indie-review` returned 30+ cross-cutting and per-lane
findings batched into three tiers. All Tier 1 (A–G + Q + S),
Tier 2 (H–Z), and Tier 3 (AA–LL) closed across 13 commits.

Tier 1 — user-visible blockers:

- **A** `JobEvent.payload` keys aligned with the typed contract
  (`files_total` / `bytes_total`); copy progress bar now updates.
- **B** CartBar's GB figure dropped — it showed the filtered
  library's bytes, not the cart's; per-cart byte sum is a
  v1-deferred concept (no per-row byte data on `GameCard`).
- **C** AppShell Cart NavLink (which shadowed Library on `/`)
  becomes a button; cart-expanded state lifts to
  `ShellWithPalette` so the button can open the panel from
  any route.
- **D** `OnboardingBanner` derives visibility from props instead
  of `setState` in `useEffect` (eslint hard error fixed).
- **E + Q** `GameCard`'s outer `<button>` becomes
  `role="button"` div + onKeyDown (Enter/Space); the
  focus-visible ring lives on the wrapper so it actually paints.
- **F** `ValidateRequest.short_names` bounded to 10,000 items at
  64 chars each; user-controlled lists can no longer pressure
  server memory.
- **G + S** `useCart` exposes `isStorageBroken` and `addAll`
  returns `{added, truncated}` so `LibraryPage` fires
  `storageUnavailableToast` and `maxCartReachedToast`.

Tier 2 — hardening:

- **H/I/J/K/L** SSE lifecycle in `useCopySession`: orphan
  stream closure on second start, transient-error reconnect
  preservation, unmount race guard, malformed-payload try/catch,
  conflict-resolve param logged not silently dropped.
- **M/N/T/U/V** `LibraryPage`: `handleBulkAdd` iterates all
  filter pages; double-click guard on Copy/Dry-run; cart auto-
  clear effect's eslint-disable now documents the stable-ref
  invariant; `fetchTileCount` routed through `apiRequest`;
  `cards` wrapped in `useMemo` so downstream identity stays
  stable.
- **O/P/R/W/X/Y/Z + AA partial** Cart UX + accessibility:
  AlertDialog confirm on Clear-all; tile button explicit
  `aria-label`; `useCart.readInitial` validates `chosenVariant`
  type; CartBar disclosure-pattern aria; "Add all 0" suppressed;
  banner roles fixed (ListxmlBanner → status, OnboardingBanner
  → none); tile counts no longer flash 0 during load;
  hardcoded strings for `+Add` and `Cart contents` extracted.

Tier 3 — debt:

- **BB** `listxml_available` zombie field deleted from
  `SetupCheck` schema + types + tests.
- **CC** `_probe_path`'s `kind` parameter now drives `is_dir`
  / `is_file` checks instead of being silently discarded.
- **DD** `Badge.BIOS_MISSING` now appended in `_badges()` when
  the machine's parent appears in `world.bios_chain`.
- **EE** `schemas.py` over the 500-line cap split into
  `schemas_setup.py` + `schemas_fs.py` with re-exports for
  back-compat.
- **FF** `dryRunConfirmDeferred` dead string deleted.
- **GG** `FeaturedTile` / `FeaturedTileQuery` types hoisted to
  `strings.ts` (single source of truth).
- **HH** Tile-count `page_size=1` rationale documented.
- **II** Cmd+K kbd label adapts to platform (⌘K on macOS,
  Ctrl+K elsewhere).
- **JJ** eslint `argsIgnorePattern: '^_'` accepts the project's
  underscore-prefix convention.
- **LL** `handleTileSelect` toggle-off preserves non-tile-driven
  filter state (search box, letter, only-X toggles).
- **KK partial** Cart-flow e2e adjusted to FP24-Y / FP24-B; five
  additional e2e cases deferred (Vitest unit coverage already
  pins those contracts; finding accepted Vitest-only).

Plus two ride-alongs: `HelpRoute` setState-in-effect (eslint
blocker that fell out of the FP24 lint sweep, not in the
original enumeration) — fixed by deriving `selectedSlug` from
the URL and routing onSelect through `setSearchParams`.

455 backend tests / 240 frontend tests / ruff + mypy + bandit
clean / eslint + tsc clean / coverage 86.93%.

### P15 — Cart and curated library (closed 2026-05-08)

User feedback 2026-05-07: opening the app showed 21,049 cards
with no clear path to pick a few games and copy them. P15 turns
the dead bottom-bar into a cart-first selection model with
per-game `+Add`, featured INI-derived tiles, sticky cart-bar
with expand-up panel, and a live SSE-driven Copy flow. Plan at
`docs/plans/P15-cart-curated-library.md`;
spec at `docs/specs/P15-cart-curated-library.md`.

**Backend (B1–B5):**

- **B1** `tests/filter/test_runner.py::test_cloneof_map_empty_self_parents`
  + `tests/api/test_routes_games.py::test_cloneof_map_collapses_winners`
  pin the FP23 fix at the test level: non-empty `cloneof_map` ⇒
  winners strictly less than machines.
- **B2** `/api/setup/check` extended with `cloneof_map_size: int`
  on the existing `reference_files.listxml` block. (The
  `listxml_available` flag added during planning was deleted in
  FP24-BB once the empty-parse banner branch derived its state
  from `exists` + `cloneof_map_size` directly.)
- **B3** `GamesPage.total_bytes: int` populated server-side as
  the sum over the same `filtered` slice that produces `total`;
  bottom-bar GB figure now reflects post-collapse winners.
- **B4** `POST /api/games/validate` accepts
  `{ short_names: string[] }` (bounded 10,000 / 64-char per item
  via FP24-F) and returns `{ existing, missing }` against
  `world.machines` — set lookup, no pagination.
- **B5** `UiConfig.cart_clear_on_copy: Literal['always','on_success','never']`
  defaults to `'on_success'`.

**Frontend (F1–F14):**

- **F1** TypeScript mirrors for the five backend fields above.
- **F2** `useCart` — localStorage-backed (`mame-curator:cart:v1`),
  `add` / `remove` / `addAll` (returns `{added, truncated}` after
  FP24-S) / `setVariant` / `clear`, `isStorageBroken` probe (FP24-G)
  for private-browsing modes, MAX_CART_SIZE = 10,000 ceiling.
- **F3** `useValidateCart` mutation hook for pre-Copy reconcile.
- **F4** `strings.ts` additions: `FEATURED_TILES` catalogue
  (Capcom Classics / Beat 'em Ups / Run & Gun / Best of 1992 /
  SHMUPS Vertical), onboarding copy, cart strings, listxml banner
  copy.
- **F5** `OnboardingBanner` — dismissible, `localStorage`-keyed
  (`mame-curator:onboarding-dismissed:v1`); auto-dismisses on
  first add. Visibility derived from props (FP24-D).
- **F6** `FeaturedTilesRow` — horizontal tile buttons; each tile
  fetches its count via `/api/games?page_size=1` (page_size=0
  not supported by backend); 5-min react-query staleness.
- **F7** `CartBar` — replaces `ActionBar.tsx`; collapsed shows
  `🛒 N games · [Dry-run] [Copy] [⌃]`; `[Add all M]` appears when
  a featured tile is active. (Per-cart GB figure dropped in
  FP24-B — no per-row byte data on `GameCard`.)
- **F8** `CartPanel` — expand-up panel listing cart items with
  per-row `✕` remove + `Clear all` (AlertDialog confirm via
  FP24-O).
- **F9** `GameCard` `+Add` affordance + cart-aware "✓ Added"
  state. Outer `<button>` became `role="button"` div + onKeyDown
  in FP24-E/Q to avoid nested-button DOM.
- **F10** `useCopySession` SSE hook — job_started → progress →
  job_completed / job_failed lifecycle, transient-error reconnect
  preservation (FP24-I), unmount race guard (FP24-J),
  malformed-payload try/catch (FP24-K). Used by `LibraryPage`'s
  `onCopy` route.
- **F11** `LibraryPage` end-to-end cart wiring: `+Add` calls
  `cart.add`; featured tile click sets filter + `bulkAddTotal`;
  bulk-add paginates the full filter result (FP24-M); pre-Copy
  validate drops orphans with a single toast; cart auto-clear on
  `succeeded` (per `cart_clear_on_copy` config).
- **F11.1** `ListxmlBanner` empty-parse branch — banner now
  renders when listxml exists but `cloneof_map_size === 0`,
  closing the gap FP23 left.
- **F12** Top-nav reshape — left rail → horizontal nav with
  `Library | 🛒 N | Settings | Help | ⋯ More` (Sessions /
  Activity / Stats under "More"). URL paths preserved so deep
  links still work. Cart NavLink became a button in FP24-C
  (was shadowing Library on `/`).
- **F13** `SettingsPage` `cart_clear_on_copy` Select alongside
  `default_sort` in the Display Card.
- **F14** Playwright `cart-flow.spec.ts`: banner dismiss → tile
  filter → bulk-add → expand-panel → Copy. (Five additional E2E
  cases the FP24-KK finding named were deferred — Vitest unit
  coverage already pins those contracts.)

Closing `/audit` (4 actionable lint findings) + 8-lane
`/indie-review` (30+ findings across Tier 1/2/3) folded into
FP24, closed in 13 commits 2026-05-08. Plus two ride-alongs
(`HelpRoute` setState-in-effect, eslint argsIgnorePattern).

455 backend tests / 240 frontend tests / ruff + mypy + bandit
clean / eslint + tsc clean / coverage 86.93%.

### FP23 — Parent/clone collapse listxml fix + DryRun wiring (closed 2026-05-07)

Discovered during the P15 cart-and-curated-library brainstorm:
the running v1.2.0 app showed 21,049 cards in the Library bottom-
bar with the 1942 family appearing 7 times across regions /
revisions / bootlegs / hacks. Round 1 of the P15 spec cold-eyes
review caught the mis-diagnosis ("the picker isn't wired" —
wrong) and pointed at the real cause: `cloneof_map={}` at world-
load time, so `filter/runner.run_filter` groups by self and every
machine becomes its own winner.

Per [ADR-0002](docs/decisions/0002-cloneof-from-listxml.md),
parent/clone relationships are stripped from Pleasuredome DATs
and must come from MAME `-listxml`. The user's `config.yaml` had
`paths.listxml: null` since v1.0.0 — silent failure (FP18's
setup banner counts INIs but not listxml).

- **MAME 0.287 listxml installed** (302 MB, 27,604 cloneof
  entries; 3 versions newer than the user's 0.284 DAT — cloneof
  for old arcade titles is stable across this drift). Library
  bottom-bar drops 21,049 → 10,591 after restart;
  `/api/games/1942/alternatives` returns the parent + 7 clones,
  matching the original screenshot exactly.
- **`ListxmlBanner.tsx`** (3 unit tests) renders above the
  Library grid when
  `setupCheck.reference_files.listxml.exists === false` so future
  users see the silent-failure state explicitly. Closes the gap
  that let the bug ship for 23 days.
- **`useDryRun` hook** (`POST /api/copy/dry-run`) wired to the
  previously-no-op `onDryRun` handler in `LibraryPage`; opens
  the existing `DryRunModal` with the report on success. P15
  swaps the `selected_names` source from `cards` → `cart.items`
  — modal contract unchanged so the hook keeps working through
  the cart redesign.
- **`onCopy` stays a no-op stub** — full Copy lifecycle (SSE +
  conflict resolution) is genuinely P15-scale (~500 lines + tests)
  and fits naturally with the cart-driven input swap.

446 backend tests / 188 frontend tests / ruff + mypy + bandit
clean / coverage 86.66%.

### Planned — `DS03` Dependency freshness sweep

User request 2026-05-08: ensure every external library in
`pyproject.toml` and `frontend/package.json` is on its latest
stable release, per global rule § 5 ("Use the latest external-
library version, with current idioms"). DS03 is a dedicated
single-coordinated-bump sweep covering backend deps, frontend
deps, and pinned GitHub Actions versions; runs the full CI
matrix once for the whole bump rather than piecemeal upgrades.
Idiom-modernisation rewrites are out of scope (separate fix-
pass if a major version's new idioms surface drive-by). See
`ROADMAP.md` `DS03`.

### Planned — `FP22` Launch button gates on RetroArch config

User reported 2026-05-04 that clicking Launch on a game with
RetroArch unconfigured returns 422 with no in-app guidance to
fix. Roadmap'd as `FP22`: gate the Launch button on a setup-check
flag, surface RetroArch state in the Setup banner, and route the
422 through `strings.errors.byCode` for friendlier copy. See
`ROADMAP.md` `FP22`.

### Planned — `/indie-review` 2026-05-04 fold-in

10-lane multi-agent independent code review surfaced findings
batched into three tiered phases:

- **FP20** — Tier 1 (security + data-loss): parser XXE / zip-bomb
  hardening, copy activity-log + recyclebin manifest atomicity,
  missing `app.state.world_lock`, `compose_allowlist`
  non-existent-path admission, `help.py` env-override resolve,
  `download()` URL scheme allowlist, global `useApiQuery` toast,
  `GameCard` `aria-label` clobber, `LibraryPage` query-error
  surface, `SnapshotsTab` restore inline error, `FsBrowser`
  `Esc`-closes-everything, `HelpPage` DOMPurify config.
- **FP21** — Tier 2 (hardening): `explain_pick` decisive
  semantics, `Session` typed-error drift, recyclebin manifest
  per-file shape, preflight free-space includes BIOS, TOCTOU
  source-vanish → SKIPPED, `media.py` `FileResponse` event-loop
  unblock, `launch_game` typed `ApiException`, SSE
  register-before-replay race, late-progress drop, snapshot LRU,
  `AppConfigPatch` Pydantic, cross-file import staging, download
  streaming + cap, `useLaunchGame`/`useOverride` baked-in
  `onError`, `useKeyboard` ref-based handler, `LibraryGrid`
  WAI-ARIA grid pattern.
- **DS02** — Tier 3 (structural debt): file-cap splits across 5
  files, CI gate for caps, i18n leaks, a11y polish (skip-to-main,
  aria-busy on Launch, slider thumb labels), `parse_listxml_
  bios_chain` spec orphan, `_atomic` mkdir contract, Settings
  tab URL state, `apiRequestVoid` asymmetry, spec doc sync.

See `ROADMAP.md` `FP20`, `FP21`, `DS02` blocks for finding-level
detail with `file:line` cites.

## [1.2.0] — 2026-05-04

### FP19 — Launch games from the site (RetroArch integration)

User asked: "offer the option to launch the games from the site,
check /mnt/Games/Scripts/Linux/RetroDB/ (RetroDB project; was
`/mnt/Storage/...` at the time of the original request) for
references on doing that."

Studied RetroDB's launcher pattern (`subprocess.Popen(shell=False)`,
argv pre-built, token-based registry, stderr drained). Adapted to a
slim per-request spawn for v1 — no token registry, no kill API
(RetroArch is a foreground app the user closes themselves).

- **New `paths.retroarch` + `paths.retroarch_core`** fields in
  `PathsConfig`. Both required for launch; absent configuration
  surfaces a 422 with copy that names the fix.
- **POST `/api/games/{name}/launch`** spawns RetroArch via
  `subprocess.Popen` with `shell=False`. ROM-resolution order:
  `dest_roms/<name>.zip` → `source_roms/<name>.zip` (404 if neither
  exists).
- **Frontend "Launch in RetroArch" button** in AlternativesDrawer.
  `useLaunchGame` mutation; success toast + error toast via
  `toastApiError`.

To configure on your machine:

```yaml
paths:
  retroarch: /mnt/Emulators/Multi-System/RetroArch/RetroArch-Linux-x86_64.AppImage
  retroarch_core: /path/to/mame_libretro.so
```

446 backend tests / 86.66% coverage. 182 frontend tests / build
clean.

## [1.1.1] — 2026-05-04

### FP18 — refresh-inis auto-patches config.yaml + banner counts 5 INIs

User reported INIs downloaded to disk but the running server wasn't
using them — config.yaml's `paths.{catver,languages,bestgames,series,
mature}` were unset, so the lifespan parsed them as `None`. The
Settings → Setup banner reinforced the confusion by hardcoding "4 INIs
required" (FP16 § C) when v1.0.1 had already added mature.ini to the
default download set.

- **`refresh-inis` now patches `config.yaml`.** New `--config` flag
  (default `./config.yaml`); after a successful download, fields under
  `paths.*` that are currently unset are pointed at the downloaded
  files. Existing user-supplied paths are never clobbered. Atomic
  write via `_atomic.atomic_write_text`. Output ends with a "restart
  the server" hint. Pass `--no-config` to skip the patch.
- **Setup banner counts 5 INIs** (was 4). `mature.ini` joined the
  default download set in v1.0.1.

End-to-end smoke test: clean `/tmp/config-test.yaml`, run
`uv run mame-curator refresh-inis --dest /tmp/mame-ini-test --config
/tmp/config-test.yaml` → 5/5 downloaded + config patched + restart
hint shown.

446 backend tests / 88.16% coverage. 182 frontend tests / build
clean.

## [1.1.0] — 2026-05-04

### FP17 — Library filter expansion (closed 2026-05-04)

User-requested filter additions on the /library FiltersSidebar:

- **Letter filter** (A-Z + `#` for digit-prefixed games). Click a
  letter button to filter; click again to clear. Drawn from
  `/api/library/facets`'s `letters` (only buckets with games are
  shown).
- **Genre Select** dropdown — exact-match against
  `world.ctx.category`. Sentinel "(any)" first option clears.
- **Publisher Select** + **Developer Select** — same pattern.
- New endpoint `GET /api/library/facets` returns deduped sorted
  `{genres, publishers, developers, letters}` from the winners
  set. New `LibraryFacets` schema. New `useFacets` hook
  (60-second staleTime — facets only change on world rebuild).
- Backend `/api/games` route accepts new `letter` / `developer`
  query params alongside the existing `genre` / `publisher`.

446 backend tests / 88.16% coverage. 182 frontend tests / build
clean.

## [1.0.1] — 2026-05-04

### Fixed — INI default URLs (closed 2026-05-04)

The v1.0.0 default URLs for `mame-curator refresh-inis` returned
404 against AntoPISA's MAME_SupportFiles GitHub mirror. Root
cause: WebFetch indexing during P07 § B mistook the per-file
subdirectories (`catver.ini/`, `languages.ini/`, ...) for files.
Corrected to the `<file>/<file>` pattern; verified locally with
all 5 INIs downloaded successfully (~3 MB total). `mature.ini`
was discovered to be available at `catver.ini/mature.ini` and
added to defaults.

Test added: `test_default_sources_covers_five_mandatory_inis`
asserts the new 5-INI set + URL shape so a future regression
that drops the subdir pattern fails the suite.

### FP16 — Library shipping blockers + INI visibility (closed 2026-05-04)

User-reported bugs from real-data UAT during the v1.0.0 cut. All
four shipped before the v1.0.0 tag was re-cut at the same SHA.

- **Search and year-range filtering silently no-op'd in production.**
  Frontend `useGames` sent `search` / `year_from` / `year_to`, backend
  expects `q` / `year_min` / `year_max`. Renamed frontend params to
  match.
- **Clicking a game did nothing.** `LibraryPage.onOpen` was an FP11 §
  B6 placeholder comment that never got wired. Added
  `useAlternatives` + `useOverride` hooks; drawer now mounts on
  card click; override mutation invalidates queries + toast.
- **No UI signal of INI presence.** `useSetupCheck` hook added;
  `SettingsRoute` now passes `setupInfo` to SettingsPage; setup
  banner renders a per-INI status line listing missing files +
  the exact `mame-curator refresh-inis` command to fix them.
- **Stale `index.html` cached by browser hit 404s on deleted bundle
  hashes.** Added cache-control headers in `_SPAStaticFiles`:
  `assets/*` are immutable (Vite hash-keyed); `index.html` +
  fallback paths revalidate every load.
- **Sessions explainer text tightened** to clarify the v1 feature is
  filter-bookmark, not per-game review tracking.

Roadmap addition: **P14 candidate** — per-game review state
(reviewed / skipped / pending) for the user mental model that v1
Sessions doesn't fit.

446 backend tests / 89.07% coverage. 182 frontend tests / build clean.

## [1.0.0] — 2026-05-04

First public release. Everything below shipped under `[Unreleased]`
between 2026-04-27 and 2026-05-04 is rolled into this tag. The
phase-by-phase summary that follows captures the v1 scope.

### Phase summary

- **P00 — Scaffold + tooling baseline (2026-04-27).** Project skeleton,
  five-gate CI (ruff / format / mypy / bandit / pytest), Conventional
  Commits convention, MIT license.
- **P01 — `parser/` module (2026-04-27).** `parse_dat()` streams a
  ~48 MB / 43k-machine DAT in ~5 s via `lxml.iterparse`; the four
  mandatory progettoSnaps INIs (`catver` / `languages` / `bestgames` /
  `mature`); the official MAME `-listxml` for CHD detection +
  parent/clone joining (Pleasuredome strips `cloneof` / `romof`).
- **P02 — `filter/` module (2026-04-27).** Four-phase rule chain (drop
  → pick → override → session-slice). `Sessions` continuation-mode
  inclusion focus. 158 tests, 96%+ coverage.
- **P03 — `copy/` module (2026-04-30).** Atomic ROM copy + BIOS chain
  resolution + RetroArch `.lpl` writer + recycle-bin for replaced
  files + playlist conflict handling. 300 tests; 5 fix-passes folded
  in (FP01 / FP02 / FP04 / FP07 / FP08) + the pre-P04 debt sweep
  DS01.
- **P04 — `api/` module (2026-05-01).** FastAPI surface with 40 routes,
  SSE for live copy progress, sandbox + R29-R34 filesystem-browser
  endpoints. FP09 indie-review fold-in.
- **P05 — `media/` module (2026-05-02).** libretro-thumbnails URL
  builder + sha256-keyed lazy-fetch disk cache. FP10 fold-in.
- **P06 — Frontend MVP (2026-05-02).** Vite + React 19 + Tailwind v4 +
  shadcn/ui SPA: library grid (4 layouts), alternatives drawer,
  themes (Light / Dark / Double Dragon / Pac-Man / SF2 / Neo-Geo),
  Sessions / Activity / Stats / Settings / Help pages, Cmd-K palette,
  ErrorBoundary tree. FP11 closing-review fold-in (40 findings across
  10 clusters).
- **P07 — Reference-data refresh + in-app help (2026-05-04, slim).**
  `downloads.py` primitive (sha256-verified atomic download with
  retry + mirror fallback); `mame-curator refresh-inis` CLI;
  `cards_per_row_hint` UI Select; HelpPage DOMPurify; Cmd-K wired to
  bundled help topics. Self-update + INI diff-preview UI deferred to
  P12 (post-v1) per Karpathy 9 push-back.
- **P08 — Clone-and-run bootstrap (2026-05-04, slim).** `run.sh` /
  `run.bat` provision Python + uv + deps + interactive setup +
  serve + browser open in one idempotent script. In-browser wizard
  deferred post-v1.
- **P09 — Polish + v1.0.0 cut (2026-05-04).** Updated README with
  `./run.sh` quickstart; CHANGELOG bootstrapped with this entry; tag
  `v1.0.0`.

### Settings + UX fix-passes folded into v1.0.0

- **FP12 — Settings page list editors + path picker (2026-05-04).**
  `<ChipListEditor>`, `<DragReorderList>`, `<YearRangeEditor>`,
  vendored shadcn `<Select>`, full `<FsBrowser>` modal with sandbox
  grant flow, in-place editable Paths tab, Snapshots + Backup tabs.
  10 clusters A-J in 13 commits.
- **FP13 — FP12 closing-review fold-in (2026-05-04).** 22 findings
  from `/audit` (clean) + 3-lane `/indie-review` closed in 6 commits;
  SettingsPage extracted from 551 → 305 lines via 6 sibling
  components; new `lib/apiErrorToast.ts` translates ApiError → user
  copy.
- **FP14 — GameCard layout overflow (2026-05-04).** `aspect-[3/4]`
  pushed total card height past the virtualizer's row height,
  clipping the description heading. Replaced with `flex-1 min-h-0` +
  `object-contain`; image-fail placeholder shows the description so
  games without art are still identifiable; added shortname row for
  technical disambiguation (1942 Capcom vs Williams).
- **FP15 — Sessions UX (2026-05-04).** Wired the load-bearing no-op
  `LibraryPage.onSaveSession` (an FP11 placeholder that was never
  filled); added active-session pill in /library header; added
  one-line explainer above the Save button.

### Versioning policy

[Semantic Versioning 2.0.0](https://semver.org/spec/v2.0.0.html). v1
is the first stable contract. Breaking changes after v1 require a
major bump.

### FP15 — Sessions UX (closed 2026-05-04)

User reported sessions weren't discoverable from the Library page.
Investigation found three issues, all closed in one commit:

- **The "Save as session" button was a no-op.** `LibraryPage.tsx:65`'s
  `onSaveSession` was a placeholder comment that FP11 § B8 marked as
  wired but never actually was. Clicking opened the name dialog and
  silently did nothing. Now wires to `useSessionUpsert` with a Session
  derived from current year range + Settings → Picker tab chip lists.
  Success toast confirms the save.
- **Active-session pill** added to the /library header (between filters
  and LayoutSwitcher). Click navigates to /sessions. Shows
  "Session: <name>" when active, "No active session" when not.
- **One-line explainer** above the Save button in FiltersSidebar tells
  first-time users what a session is and what it captures.

182 frontend tests / build clean. No new tests — existing FiltersSidebar
tests cover the Dialog → callback contract; the mutation wiring is
exercised by manual UAT.

### P08 — Clone-and-run bootstrap scripts (closed 2026-05-04, slim)

Slim P08 ships only the bootstrap scripts; the original in-browser
wizard is deferred to post-v1 per Karpathy 9 push-back (the existing
terminal `mame-curator setup` + Settings page banner cover the same
ground for v1).

- **`run.sh` (Linux/macOS).** Python 3.12+ detection, uv auto-install,
  `uv sync`, runs `mame-curator setup` if config.yaml is missing,
  then `mame-curator serve` + browser open. Idempotent.
- **`run.bat` (Windows).** Same flow translated for cmd.exe.

### P07 — Reference-data refresh + in-app help (closed 2026-05-04)

Slim P07 (scope refined 2026-05-04 — self-update + INI diff-preview UI
deferred to P12 post-v1) shipped 5 clusters across 5 commits:

- **A — `downloads.py` primitive.** Async sha256-verified atomic
  download with exponential retry, mirror fallback, and
  `ManualFallback` sentinel. Used by P08 setup wizard.
- **B — `mame-curator refresh-inis`.** New CLI command that downloads
  the 4 mandatory progettoSnaps INIs (catver / languages / bestgames /
  series) from AntoPISA's GitHub mirror via `downloads.py`. Per-file
  outcome line on stdout; manual-fallback URL surfaced on failure.
- **C — `cards_per_row_hint` UI Select.** Closes P06 spec § 210
  deferral. New Select in Settings → UI tab, values
  `'auto' | 4 | 5 | 6 | 8`.
- **D — HelpPage DOMPurify.** Closes FP11 § H4 security debt. Adds
  `dompurify@3.4`; HelpPage memoises sanitized HTML before
  `dangerouslySetInnerHTML` to strip `<script>` and `javascript:` URLs.
- **E — Cmd-K help-topic search.** Help topics from `/api/help/index`
  merge into the palette as help-section items; selecting a topic
  navigates `/help?topic=<slug>` and HelpRoute pre-selects it.

446 backend tests / 89.04% coverage. 182 frontend tests / build clean.
No `/audit` or `/indie-review` on close per user direction
("less audit-intensive"); local gates were the close signal.

### FP14 — GameCard layout overflow + always-on identifier (closed 2026-05-04)

GameCard's `aspect-[3/4]` image area pushed total card height past
the virtualizer's 280px row, clipping the description heading via
`overflow-hidden` — game tiles rendered blank in production with
no way to identify games whose box art hadn't loaded. Replaced
the fixed-aspect image with `flex-1 min-h-0` + `object-contain`
so the image fills the remaining row space after CardContent
claims its natural height. Image-fail placeholder now shows the
description (instead of the generic "No artwork available"
string) so games are always identifiable. Added shortname
(`font-mono`) below the heading — what `mame-curator copy`
consumes; also disambiguates same-name re-releases
(1942 Capcom vs Williams).

### FP13 — FP12 closing-review fold-in (closed 2026-05-04)

22 actionable findings from FP12's closing `/audit` (clean) +
3-lane `/indie-review` (primitives / FsBrowser / SettingsPage
wiring) closed across 6 commits — one per cluster per FP11
cadence. SettingsPage went from 551 → 305 lines via 6 new
extractions (FiltersTab / PickerTab / UpdatesTab / MediaTab /
PrefSwitch / PathRow). New `lib/apiErrorToast.ts` helper
translates ApiError → strings.errors.byCode with detail
fallback; wired through useConfigPatch / useSnapshotRestore /
useFsGrantRoot. 177 frontend / 435 backend tests at close.
Closed at the same SHA as FP12 per P05+FP10 / P06+FP11
precedent.

Original fold-in summary follows: Cross-cutting theme
flagged by 2 of 3 lanes: silent react-query mutation errors —
`useFsGrantRoot` / `useConfigPatch` / `useSnapshotRestore` all
fire-and-forget without `onError`, so a 422/404/500 from the API
is invisible to the user. Plus: SettingsPage at 551 lines vs
coding-standards §2 hard-cap 350 (extract per-tab subcomponents);
WCAG announcement gaps on `<DragReorderList>` + `<ChipListEditor>`
chip semantics; destructive-confirm UX gaps in BackupTab Import +
DAT-swap cancel. See `ROADMAP.md § FP13` for the full cluster
breakdown. 1 deferred false positive (semgrep on HelpPage:67 —
P06/FP11 surface, folded into next debt-sweep).

### FP12 — Settings page list editors + path picker (closed 2026-05-04)

Replaces the FP11 spec-§-511 read-only Settings tabs with
edit-in-place primitives. One commit per cluster — all 10
shipped 2026-05-02..04.

Closed: A `<ChipListEditor>` (7 fields) · B `<DragReorderList>`
(arrow-button reorder; no dnd-kit per Karpathy rule 9) ·
C `<YearRangeEditor>` (paired Switch+number, null via switch) ·
D `default_sort` `<Select>` · E `updates.channel` `<Select>` ·
I Snapshots tab (R16 list + R17 restore via concrete-label
`ConfirmationDialog`; new `SettingsRoute` container per FP11 § B8) ·
J Backup tab (R18 export + R19 import; `BackupTab` primitive +
`useConfigExport` / `useConfigImport`; export does Blob →
`<a download>`, import does `File.text()` → `JSON.parse` →
mutate; ConfirmationDialog labels the file by name) ·
G `<FsBrowser>` modal (R29-R34 wired through self-contained
`useFs*` hooks; quick-jump for home / drive roots / allowed roots;
file vs directory mode; `fs_sandboxed` 403 surfaces grant prompt
that POSTs R33; first MSW-backed component test in the suite) ·
F editable `media.cache_dir` (Input on blur + Browse → FsBrowser;
mounted only when open so existing tests don't need MSW) ·
H Paths tab in-place editable (PathRow helper for source_roms /
dest_roms / source_dat / retroarch_playlist; DAT swap surfaces
destructive ConfirmationDialog "Swap DAT to <path>" before
patching since `replace_world` rebuilds the whole library).

Next: closing `/audit` + `/indie-review` (or CI-matrix-as-audit
per FP11 precedent) → fold any findings into a follow-on
fix-pass, otherwise close clean.

### P06 — Frontend MVP (closed 2026-05-02)

**P06 (`frontend/` SPA) — all 18 spec impl-steps shipped** across 19
commits since `P05-complete`. Vite + React 19 + TypeScript scaffold;
Tailwind v4 with 6 themes (`dark`, `light`, `double_dragon`,
`pacman`, `sf2`, `neogeo`) as `@theme inline` blocks keyed on
`data-theme`; 16 shadcn primitives (`button` / `card` / `sheet` /
`dialog` / `alert-dialog` / `tabs` / `switch` / `slider` /
`progress` / `sonner` / `tooltip` / `command` / `dropdown-menu` /
`radio-group` / `input` / `label`); runtime deps (`@tanstack/
react-query@^5.100`, `@tanstack/react-virtual@^3.13`, `react-router@^7.14`,
`framer-motion@^12.38`, `zod@^4.4`, `lucide-react@^1.14`, `clsx`,
`tailwind-merge`, `cva`, `@radix-ui/react-slot`); dev harness
(`vitest@^4.1` + `@testing-library/react@^16.3` + `msw@^2.14` +
`@playwright/test@^1.59`); `frontend/src/api/{types,client}.ts`
(57 hand-mirrored TypeScript interfaces + zod `.strict()` schemas
mirroring Pydantic `extra="forbid"` + `apiRequest()` fetch wrapper
with typed `ApiError` envelope handling); `tools/check_api_types_sync.py`
stdlib-only Python ↔ TS drift CI gate wired into `.github/workflows/
ci.yml`; `strings.ts` user-facing string catalogue (i18n-ready,
P06 ships English only); backend `_SPAStaticFiles` subclass on
`api/app.py` with conditional `frontend/dist/` mount + 2 backend
tests; 19 components/pages under TDD (`GameCard`, `LibraryGrid`
virtualized via react-virtual, `LayoutSwitcher`, `ThemeSwitcher`,
`FiltersSidebar` with 200ms-debounced search + Switch-only prefs,
`AlternativesDrawer` + `WhyPickedPanel` + `NotesEditor`, `ActionBar`,
`DryRunModal`, `CopyModal` with SSE state, `ConfirmationDialog`
with throw-on-OK invariant, `SessionsPage` / `ActivityPage` /
`StatsPage` / `SettingsPage` / `HelpPage`, `CmdKPalette` via cmdk,
`no-checkbox-for-prefs` invariant test); `useKeyboard` hook
(single-key + chord + meta-mode); `ErrorBoundary` class component
with reset-on-key + manual retry; `AppShell` + `ThemeProvider`;
`App.tsx` with `QueryClientProvider` + `BrowserRouter` + lazy-route
`Suspense`; production build at 152 KB gzipped entry (< 350 KB
budget); 1 Playwright smoke E2E + `e2e/fixtures/config.yaml`;
`frontend/dist/` committed (15 files, 152 KB total). Backend tests
425 pass with 89.12% coverage; frontend tests 71 pass across 21
Vitest files; all five Python CI gates + API type-sync gate clean.

### FP11 — P06 closing-review fold-in (closed 2026-05-02)

**FP11 spawned by /close-phase 2026-05-02** — P06's closing /audit
(eslint, tsc, gitleaks, trivy, semgrep, check_api_types_sync) +
/indie-review across 6 lanes (api-bridge / library-components /
alternatives-trio / pages / layout-+-hooks-+-app / backend-static-mount
/ test-infra) surfaced **~40 actionable findings** plus 2 vendored /
library-by-design false positives (added to
`docs/audit-allowlist.md` as allowlist-002 / 003).

Findings batched into 10 thematic clusters per the audit-fold
pattern: **A** critical bugs (palette hard-reload, SPA fallback
swallows `/api/*` + `/assets/*` 404s, CopyModal abort traps user,
LibraryGrid columns decoupled from CSS auto-fill grid); **B** spec
contract gaps (12 — `strings.ts` dead error codes, LibraryPage
`config.data!` crash, SettingsPage missing `snapshots`/`about` tabs,
ActivityPage URL state, AlternativesDrawer empty-state contradiction +
missing media, CmdKPalette keywords, App.tsx no-op stubs across 5
routes, ErrorBoundary single-depth vs spec's three); **C** drift-gate
hardening (regex truncation, `_inherits_basemodel` over-match,
duplicate-class fail-loud, 204 schema contract); **D** component
lifecycle / quality (10 — NotesEditor setState-in-effect + save
lifecycle + ThemeSwitcher Fast-Refresh break + GameCard div-as-button
+ emoji-as-functional-UI + FiltersSidebar year bounds + CopyModal
stranded states + ConfirmationDialog forbidden-set); **E** `strings.ts`
catalogue completeness sweep across 12+ surfaces with inlined English;
**F** standards/lint cleanups (TS strict-mode, bogus eslint-disable,
unused param); **G** zod ↔ Pydantic mirroring (Field bounds not
mirrored, `z.iso.datetime()` strictness, frozen-config drift,
`parse<T>` zod issues discarded); **H** acceptance + a11y (Inter
font reference, Node engines pin, pacman contrast, HelpPage XSS
FIXME, `aria-current` on selected topic, `<section aria-labelledby>`
links, `<time>` element on timestamps, AT-affecting strings); **I**
test infrastructure (dead `/api/health` mock, vitest `exclude`
defaults, playwright preview reuse); **J** spec sync (toolchain
versions, `parents[3]`, `_SPAStaticFiles` rationale, error-code
reconciliation).

All 10 clusters closed across ~25 commits since `e569214` (the
P06 final-ship commit). 428 backend tests + 85 frontend tests +
1 Playwright smoke pass; coverage 89.14% backend; all five Python
CI gates green on Ubuntu / macOS / Windows × 3.12 / 3.13.

**Notable post-close follow-up:** the `_SPAStaticFiles` carve-out
(A2) needed Windows backslash normalisation when CI surfaced two
Windows-only failures on the FP11 push. `path.replace("\\", "/")`
applied before the `_NO_FALLBACK_PREFIXES` startswith check;
Linux-runnable property test added to `test_static_mount.py` so
future regressions surface on Linux pytest without needing the
Windows runner. Commit `8918cb5`.

P06 closes at the same SHA as FP11 — both phases ship together.
See `docs/journal/P06.md` and `docs/journal/FP11.md`. Full
finding-by-finding bullet list in ROADMAP.md § FP11.

### P05 — Media subsystem (closed 2026-05-02)

**P05 (`media/` module) shipped** — `src/mame_curator/media/` (3 files, ~120 LoC) implementing the libretro-thumbnails URL builder + lazy-fetch sha256 disk cache per `docs/specs/P05-media.md`. `escape_libretro` applies the 10-character filename rule (`&*/:\<>?|"` → `_`); `urls_for(machine)` returns frozen `MediaUrls` with `boxart`/`title`/`snap` (no `video` field — design §6.3 routes video through progettoSnaps in P06+, MediaUrls absence is load-bearing for the R39 short-circuit). `fetch_with_cache(url, cache_dir, *, client)` returns the on-disk path on cache hit, downloads-then-atomic-writes on miss, returns `None` on upstream 404 (no negative caching), raises `MediaFetchError` on other upstream/network failures. `cache_path_for(url, cache_dir)` is a pure helper (no I/O); cache key = `sha256(url).hexdigest()` with the URL path's suffix appended. R39 (`/media/{name}/{kind}`) swapped from inline URL build + bare `client.get` to `urls_for` + `fetch_with_cache`; `kind=video` short-circuits with `media_upstream_not_found` BEFORE `urls_for` (load-bearing — `MediaUrls` has no `video` attribute). `app.state.media_client` migrated from bare `httpx.AsyncClient()` to `AsyncClient(timeout=10.0, follow_redirects=True)` so the 10s timeout moves from per-call to client construction and libretro CDN 301/302 redirects transit transparently.

**423 tests pass project-wide; coverage 89.12%; `media/` aggregate 100% (above 90% gate); all five gates green.** 47 net new tests (23 escape + 6 urls + 12 cache in `tests/media/` + 6 new integration tests in `tests/api/test_routes_media.py` + `media_cache_dir` fixture in `tests/api/conftest.py` for tmp_path-isolated per-test cache).

### FP10 — P05 indie-review fold-in (closed 2026-05-02)

P05's closing `/audit` returned clean across ruff / bandit / gitleaks; `/indie-review` against the P05 surface returned 5 actionable findings (1 Tier-1, 1 Tier-2, 3 Tier-3) → batched into FP10. FP10's own closing `/audit` returned clean across ruff / bandit / mypy / gitleaks (full src+tests+docs) / trivy (0 HIGH/CRITICAL) / semgrep (200 rules: p/security-audit + p/python + p/fastapi, 0 findings); `/indie-review --fix HEAD` returned **Accept** verdict (all 5 fixes close their findings; tests spec-anchored; no new bugs). One-round converge — by far the fastest fix-pass yet. **5 actionable items, 4 new regression tests:**

- **A1 (Tier 1):** `api/app.py:45` `httpx.AsyncClient` constructed with `follow_redirects=True` so libretro CDN 301/302 redirects transit transparently instead of surfacing as `MediaFetchError("upstream 301 ...")` → spurious 502s.
- **A2 (Tier 2):** `media/cache.py:73-77` raises `MediaFetchError("empty body for ...")` on 200 + empty body. `raw.githubusercontent.com` rate-limit interstitials and CDN edge cases occasionally return `200 + Content-Length: 0`; the guard prevents a zero-byte file from poisoning the cache slot forever.
- **A3 (Tier 3):** `routes/media.py:53` `MediaUpstreamError(str(exc))` (was `f"upstream error: {exc!r}"`). User-facing `detail` no longer leaks `MediaFetchError(...)` class name or carries the redundant prefix; chained `__cause__` carries the typed cause for logs.
- **A4 (Tier 3):** `media/cache.py:60-62` one-line invariant comment naming the append-only-via-`atomic_write_bytes` assumption that makes the `path.exists()` race benign. Future "verify checksum" or "delete corrupt entry" paths would reintroduce TOCTOU; the comment makes the contract visible.
- **A5 (Tier 3):** `media/cache.py:68` network-error message uses `{url!r}: {exc}` (single `!r`). `ConnectTimeout(...)` class name no longer leaks into the user-facing detail; chained `__cause__` already carries the typed exception.

`docs/specs/P05-media.md` updated for A1 + A2 (contract-touching). A3 / A4 / A5 are message/comment-only and need no spec change. No `docs/specs/FP10.md` per the "specs are for features, not fixes" rule. See [`docs/journal/FP10.md`](docs/journal/FP10.md) and [`docs/journal/P05.md`](docs/journal/P05.md). Next phase: **P06 — Frontend MVP.**

### P04 — HTTP API (closed 2026-05-01)

**P04 (`api/` module) shipped** — 14 source files in `src/mame_curator/api/` (~2200 LoC) implementing all 40 routes from design spec § 6.5: games + alternatives + explanation + notes + stats; overrides + sessions CRUD; config GET/PATCH + snapshots + export/import; copy dry-run + start/pause/resume/abort + SSE status + history; activity log; sandboxed `/api/fs/*` browser + grant API; setup + updates check stubs; help + minimal media-proxy. Singleton `JobManager` bridges sync `run_copy(on_progress=...)` to async SSE event consumers via a worker thread + `_ProgressSynthesizer` (`loop.call_soon_threadsafe` for cross-thread emission). Frozen `WorldState` blob on `app.state.world` swapped wholesale on writes. Strict filesystem allowlist (`Path.resolve` + `is_relative_to`) with runtime grant API. Atomic-write protocol on every config / overrides / sessions / notes / snapshots / copy-history write. New `serve` CLI subcommand. `_atomic.atomic_write_bytes` helper added (Rule of Three: third site after `executor.py` + `cli/`).

**376 tests pass project-wide; coverage 88.56%; api/ aggregate ~86% (above 80% gate); all five gates green.** 75 new tests in `tests/api/` (15 long-form behavioral L01–L15 + 40 per-route shape tests + 3 sandbox-grant + 1 P01 hypothesis property test (now passing) + 16 FP09 regression + Cluster-R tests).

### FP09 — P04 indie-review fold-in (closed 2026-05-01)

`/audit` returned clean across ruff / mypy / bandit / gitleaks / semgrep (p/security-audit + p/python + p/fastapi) + 9 project-specific grep gates. `/indie-review` against the P04 surface returned 13 actionable findings → batched into FP09. FP09's own closing `/indie-review` flagged 4 patch-introduced findings + 1 spec-vs-code drift → folded inline as Cluster R per the FP02 / DS01 / FP05 / FP06 / FP08 precedent. **18 actionable items total:**

- **Tier 1 (3 — A1, A2, A3):** A1 repr-quote `{exc}` at 5 sites (`state.py:75/86`, `routes/fs.py:60`, `routes/media.py:51`, `jobs.py:_on_worker_error`) — multi-line exception messages no longer break the FP06–FP08 single-line `detail` invariant. A2 `routes/copy.py:R27` typed CopyReport response via `model_validate_json` + `response_model=CopyReport`. A3 R19 import re-applies `_SESSION_NAME_RE` per imported session-name (was bypassing the R11 regex; reserved-name collision risk).
- **Tier 2 (9 — B1, B2, B3, B4, B5, B6, B7, B8, B9):** B3 lifecycle/progress storage split (Cluster R H1 widening — see below). B4 shared `httpx.AsyncClient` on `app.state.media_client` (lifespan-managed) eliminates per-request TLS handshake storms. B5 spec line 338 narrowed from 250 ms → 50 ms to match implementation. B6 `replace_world` skips `compose_allowlist` recompute when `config is None`; `patch_config` short-circuits no-op PATCH; P01 hypothesis xfail flipped to passing. B7 `fs_list` parent-resolution simplified + filtered against allowlist. B9 `_atomic.atomic_write_bytes` + `atomic_write_text` now `os.fsync` the parent directory after rename per spec § Atomic-write protocol step 4. B1 / B2 / B8 confirmed as reviewer-side false positives — Session validator forces non-default include rules (round-trip lossless on valid inputs); listxml-pass combine violates anti-jump rule 2; `_help_dir()` arithmetic verified correct (reviewer miscount).
- **Cluster R (5 — H1, H2, M1, M2, Open Q2):** H1 the original `Job.history: deque(maxlen=200_000)` could evict `job_started` on >200k-event jobs; replaced with `lifecycle_history: list` (unbounded but small — ~3N+5 events for an N-file copy) plus `progress_history: deque(maxlen=200_000)`. Replay merges via `heapq.merge(... key=lambda ev: ev.ts)`. New regression test synthesises >200k progress ticks and asserts `job_started` survives. H2 added load-bearing-invariant comment to `replace_world` documenting that `compose_allowlist` is a pure function of `config.paths` + `config.fs.granted_roots`. M1 split `JobNotFoundError(404)` from `CopyReportCorruptError(502)` in R27 so operators can distinguish "id unknown" from "filesystem rot". M2 corrected `app.py` shared-client comment (httpx defaults to HTTP/1.1 + keep-alive; HTTP/2 is a P05 concern). Open Q2 spec/code timing harmonised at 50 ms.

11 fixes (8 code + 3 doc) plus 16 new regression tests. **376 tests pass project-wide; coverage 88.56%; all five gates green.** No `docs/specs/FP09.md` per the "specs are for features, not fixes" rule. See [`docs/journal/FP09.md`](docs/journal/FP09.md) and [`docs/journal/P04.md`](docs/journal/P04.md). Next phase: **P05 — media subsystem.**

### Fixed — Windows CI test (2026-05-01)

`tests/parser/test_cli_parse.py::test_error_routes_to_stderr_with_path_prefix` was failing on Windows runners because `Path.__repr__` normalizes the path to POSIX slashes (`WindowsPath('C:/Users/...')`) while the assertion looked for the native-backslash form. The G9 contract is "the path appears in the error", not "in a specific separator style" — assertion now accepts either `str(bad_path)` or `bad_path.as_posix()`. Test-only change; production code unchanged. Bundles with the P04 commit so the next push restores green CI on the Windows matrix.

### FP04 — Parser hardening sweep (closed 2026-05-01)

Plumbed `OSError` into the typed-error contract at every CLI-visible parser exception path. Six surgical try-clause expansions across `parser/dat.py` (zipfile open + `_stream_machines` iterparse) and `parser/listxml.py` (three `parse_listxml_*` iterparse loops), plus one `try/finally` cleanup binding to eliminate the theoretical fd-leak window in `_resolve_xml`. All sites previously caught only the type-specific exception (`BadZipFile` / `XMLSyntaxError`), letting `OSError` (perm-denied, EIO, IsADirectoryError, file-disappeared race) propagate raw past the CLI's `ParserError` catch as a Python traceback — `cli/spec.md` violation. 5 regression tests added (`tests/parser/test_dat.py` + `tests/parser/test_listxml.py`). 300 tests pass; coverage 95.11%; all five gates green. Closes the deferred items from DS01 (originally surfaced in pre-P03 indie-review 2026-04-27); the audit also caught 4 sibling `iterparse`-only-catches-`XMLSyntaxError` sites in `listxml.py` + `_stream_machines` (same threat model, same fix shape — folded into the same fix-pass). No `docs/specs/FP04.md` per the "specs are for features, not fixes" rule. Follow-up: P04 (HTTP API).

### FP08 — `runner.py` warning path-quoting (closed 2026-05-01)

The smallest fix-pass yet — 2 source edits + 2 regression tests. FP07 closing `/indie-review` flagged `copy/runner.py:233`'s recycle-failure warning interpolating `old_zip.name` raw (same threat model as FP06 B3 / FP07 A4: DAT machine short-name flows through to a JSON-serialised warning + CLI status line). FP08's own closing review caught a sibling site at `runner.py:92` that the initial audit's `warnings.append(f"...")` grep missed — the list-comprehension form `warnings: list[str] = [f"{w.name}: {w.kind}" for w in bios_warnings]`. Same value-flow class, same fix shape. **One-round cold-eyes spec review** (clean → READY TO SIGN OFF — by far the fastest converge yet). Closing audit + indie-review caught the R1 scope error; folded inline as Cluster R per the FP06 R2 precedent.

- **Tier 1 (1 — A1):** `copy/runner.py:233` warning emit now interpolates `{old_zip.name!r}`. The `{exc}` portion is a `CopyError` subclass already repr-quoted post-FP07 A4.
- **Cluster R (1 — R1):** `copy/runner.py:92` BIOS-warning list-comp now interpolates `{w.name!r}: {w.kind}`. Audit-pattern lesson logged: `warnings.append(f"...")` grep doesn't find the list-comp form; future fix-passes should trace value-flow into `CopyReport.warnings` rather than relying on a single grep pattern.

2 new regression tests added to `tests/copy/test_fp01_fixes.py` covering both sites end-to-end via `run_copy` (LF-bearing winner short-name for R1; LF-bearing existing-zip basename for A1). **295 tests pass project-wide; coverage 95.03%; all five gates green.** Long-form contract: [`docs/specs/FP08-runner-warning-quoting.md`](docs/specs/FP08-runner-warning-quoting.md). Follow-ups: FP04 (parser hardening, unchanged); P04 (HTTP API).

### FP07 — `cli/` + typed-error path-quoting sweep (closed 2026-05-01)

Completes the path-quoting sweep that FP06 scoped to `filter/`. Five surgical edits land the `repr`-quoted-path contract uniformly across `cli/`, `copy/`, and `parser/` error rendering. **Two rounds of cold-eyes spec review** (round 1: 1 critical — A1 test had dead `try/except OSError` around a non-syscall — plus 2 medium clarifications folded; round 2: clean → READY TO SIGN OFF). Closing `/audit` returned clean; closing `/indie-review` flagged 1 medium (M1: CLI test assertions too loose — fold inline as Cluster R) + 1 medium on surrounding code (M2: `runner.py:233` warning — spawn FP08).

- **Tier 1 (5 — A1, A2, A3, A4, A5):** A1-A3 quote `args.dat`, `args.out`, `args.filter_report` via `{!r}` at three error-message f-strings in `cli/__init__.py:139, 200, 249`. A4 fixes `CopyError.__str__` at `copy/errors.py:26` to render `(path={self.path!r})` — single rendering site covers every CopyError subclass (`RecycleError`, `PlaylistError`, `CopyExecutionError`, `PreflightError`) at every raise site without 7+ duplicate edits. A5 mirrors the fix in `parser/errors.py:14` `ParserError.__init__` for every ParserError subclass (`DATError`, `INIError`, `ListxmlError`). Strategy is a deliberate single-point-of-change at the base class — future raise sites added to either module inherit the fix automatically; this is the right level of abstraction for a contract change of this shape (Rule of Three's intent — when 5+ near-identical sites would be touched, fix at the base instead).
- **Cluster R (1 — R1):** Closing-review M1 — original CLI test assertion `assert "\n" not in err.rstrip("\n")` only strips trailing LFs; if any future `{exc}` value contains an embedded LF (e.g. multi-line `ValidationError.__str__`) the assertion fires on the exception body, not on the path. Narrowed the three CLI test assertions to `assert "evil\nname.<ext>" not in err` (literal-LF form of the path) — directly tests the contract without over-claiming about the rest of the message.

**Out of scope (deferred to FP08):** `copy/runner.py:233` `warnings.append(f"recycle of {old_zip.name} failed: ...")` — `old_zip.name` flows from DAT machine short names (user-data path); same threat model. One-line edit + regression test next fix-pass. 9 new tests across `tests/copy/test_errors.py` (NEW), `tests/parser/test_errors.py` (NEW), `tests/parser/test_cli_parse.py`, `tests/filter/test_cli_filter.py`, `tests/copy/test_cli_copy.py` — plus 1 updated test in `tests/copy/test_fp01_fixes.py` for the new repr-quoted shape. **293 tests pass project-wide; coverage 94.93%; all five gates green.** Long-form contract: [`docs/specs/FP07-error-path-quoting.md`](docs/specs/FP07-error-path-quoting.md). Follow-ups: FP08 (one-line `runner.py:233` warning fix); FP04 (parser hardening, unchanged).

### FP06 — FP05 closing-review fold-in (closed 2026-05-01)

Closing `/indie-review` on FP05 surfaced 4 actionable findings in surrounding code (`cli/__init__.py`, `filter/sessions.py`, `filter/_io.py`, `filter/overrides.py`) — folded as FP06. **Four rounds of cold-eyes spec review** (round 1: 1 critical + 3 high + 4 medium + 5 low — Pydantic v2 `__cause__` claim wrong; round 2: 1 critical + 2 high + 4 medium — B3a/B3b assertion clarity, "4 vs 5" header inconsistency; round 3: 1 critical + 1 high + 2 medium — `sessions.py:115` is static-string not name-quoting site, Pydantic version-pin constraint; round 4: clean → READY TO SIGN OFF). Closing `/audit` + `/indie-review` after implementation flagged one missed name-quoting site at `sessions.py:81` (`self.active` from YAML interpolated raw — reproduced LF leak through `ValidationError.__str__`); folded inline as Cluster R per the FP02 / DS01 / FP05 precedent. **7 actionable items total:**

- **Tier 1 (1 — A1):** wrap `--purge-recycle` short-circuit at `cli/__init__.py:215-225` in its own `try/except OSError`; surfaces a clean `error:` line + exit 1 instead of a Python traceback when the recycle directory is unreadable. The DS01 C6 / FP05 B9 contract (`cli/spec.md` § "Errors the CLI catches but never raises") was broken on this single early-return path.
- **Tier 2 (3 — B1, B2, B3):** B1 lock-in tests for `Sessions` exception-shape contract (direct construction → `ValidationError` with `errors()[0]['ctx']['error']` shape; loader path → `SessionsError` with path-prefixed message). B2 `Sessions._active_must_reference_a_defined_session` flipped from `raise SessionsError(...)` to `raise ValueError(...)`, restoring Pydantic's `ValidationError` wrapping and matching `Session._validate_session`'s convention; loader's existing `try: Sessions(...) except ValidationError → SessionsError(f"{path!r}: ...")` rewrap now fires correctly. B3 quote user-controlled strings via `repr()` at 13 sites total (10 path + 3 name post-R2): `_io.py:32, 35, 40`; `sessions.py:50, 81, 86, 93, 107, 119, 138, 150`; `overrides.py:35, 41, 45`. Defends single-line error contract against control-byte spoofing in filenames or YAML keys (newlines, ANSI escapes).
- **Cluster R (3 — R1, R2, R3):** R1 fixes the misleading `__cause__` docstring at `sessions.py:27-30` (Pydantic v2 leaves `__cause__=None`; the original `ValueError` is at `validation_error.errors()[0]['ctx']['error']`) and adds a parallel comment block above `_active_must_reference_a_defined_session` documenting the same wrap behavior post-B2. R2 — closing-review caught a B3 scope error: `sessions.py:81` interpolates `self.active` (loaded from YAML) without `repr` quoting; the bare interpolation leaks raw LF bytes through `ValidationError.__str__`. Reproduced at the prompt: `Sessions(active="evil\nname", sessions={"other": Session(include_genres=("X*",))})` produces a multi-line error message. Fixed inline as Cluster R per fix-pass precedent. New `test_active_with_control_char_quoted_in_error` pins. R3 — closing-review M1 caught that the original B1b path-context assertion `assert repr(f) in msg or repr(str(f)) in msg` was satisfied both pre-fix and post-fix on a clean fixture path because `repr` of a clean string-path coincidentally produces the same single-quote characters a bare interpolation would. Strengthened to a fixture path with literal LF (`tmp_path / "evil\nname.yaml"`) plus strict "no LF in head" assertion that survives a future "I'll just simplify the f-string" refactor.

**Out of scope (deferred to FP07):** `cli/__init__.py:139, 187, 200, 225, 233, 240, 260` and `copy/recyclebin.py` path-quoting (different module surface; FP06 deliberately scoped to `filter/`'s loaders so each fix-pass keeps a cohesive audit surface). 8 new tests across `tests/filter/test_io.py` (NEW), `test_overrides.py`, `test_sessions.py`, plus the A1 monkeypatched-OSError test in `tests/copy/test_cli_copy.py` and the R2 control-char test. **284 tests pass project-wide; coverage 94.63%; all five gates green.** Long-form contract: [`docs/specs/FP06-fp05-review-fold-in.md`](docs/specs/FP06-fp05-review-fold-in.md). Follow-ups: FP07 (cli/ + copy/recyclebin.py path-quoting); FP04 (parser hardening, unchanged).

### FP05 — DS01 closing-review fold-in (closed 2026-05-01)

DS01's closing `/indie-review` returned 14+ surrounding-code findings; FP05 absorbed 20 actionable sub-bullets across Tier 1 (3 real bugs: recycle_partial=True implementation, empty-string `active` rejection, `MemoryError` swallow narrowing), Tier 2 (8 hardening items + 2 reclassified after empirical investigation: B1 transitive-missing-warning conflated with leaf BIOS machines; B4 pause/cancel race didn't apply because `pause()` already short-circuits on `_cancel_flag`), Tier 3 (3 refactors: `_io.read_capped_text` + `_atomic.atomic_write_text` helper extraction; EXDEV handling), and 6 minor LOWs. Three rounds of cold-eyes spec review preceded sign-off (round 1: 8 issues; round 2: 5 + 2 contradictions; round 3: clean). FP05's own closing review surfaced 6 FP05-introduced drift items (Cluster R per the FP02 precedent), all closed inside FP05: recycle_root path mismatch, residual self-reference guard in bios.py, lingering BIOSResolutionError spec mention, dead OSError clause in _atomic.py, atomic_write_text call outside the try block, and cli/spec.md exit-code table out of sync with B10. 275 tests pass; coverage 94.67%; all five gates green. Long-form contract: [`docs/specs/FP05-ds01-review-fold-in.md`](docs/specs/FP05-ds01-review-fold-in.md). Follow-ups: FP06 (4 findings in surrounding code from FP05 closing review); FP04 (parser hardening, unchanged).

### DS01 — Pre-P04 debt-sweep fold-in (closed 2026-05-01)

`/debt-sweep` 2026-05-01 (scope `P02-complete..HEAD`) surfaced findings; four rounds of cold-eyes spec review converged on **20 actionable sub-bullets** (with C9 retained in the spec body as a footnoted stale-finding entry — flags already had `help=` strings at HEAD; shipped silently in DOC01/P03). D3 was added during cold-eyes review to prune two stale Tier-3 entries from this same `[Unreleased]` block. Folded into one fix-pass per the App-Build "every audit finding is tracked" hard rule. Prefix is `DS##` (debt-sweep) per the App-Build ID scheme — sourced from `/debt-sweep`, even though many sub-bullets are recovered FP-shaped findings (FP01 deferrals that did not actually close in FP02; pre-P03 sweep `[Unreleased]` Tier-2/3 hardening items; the `runner.py:258` swallow that FP02 deferred forward; record drift on commit `179325a`). Long-form contract: [`docs/specs/DS01-pre-p04-debt-sweep.md`](docs/specs/DS01-pre-p04-debt-sweep.md). Roadmap: [`ROADMAP.md` § DS01](ROADMAP.md). 20 sub-bullets across four clusters:

- **Cluster A — `copy/` spec+code drift (5):** `data/copy-history` persistence claim drop (3 sites: per-module spec + long-form roadmap); `session_id` ULID claim narrow; unused `self_reference` enum arm drop; `wait_if_paused` race-safety comment; `logger.exception()` on `runner.py:258` bare `except`.
- **Cluster B — Test gaps (4):** Hypothesis property tests for `resolve_bios_dependencies`; `test_cancel_with_keep_partial` strengthened to mid-session cancel; `test_lpl_no_bom` strengthened to UTF-8 round-trip; `source_dir` fixture widened to `scope="module"`.
- **Cluster C — `filter/` + `cli/` hardening (8):** `Sessions(active=...)` `model_validator`; `FilterResult.dropped` to tuple (with enumerated test rewrites at `tests/filter/test_runner.py:71-75`); YAML 1 MB cap; explicit `None` checks over `or {}` falsy-coalesce; `try/except OSError` around `read_text`; CLI `_cmd_filter` `OSError` wrap; atomic report write; sentinel-path antipattern removal.
- **Cluster D — Allowlist + record (3):** `_preferred_score` substring-vs-fnmatch allowlisted (see `docs/audit-allowlist.md` allowlist-001); commit `179325a` (2026-04-30) credited as a body bullet (below) — closes the FP01-deferred macOS/Windows path-separator entry; stale Tier-3 entries struck through with dated footnote.

**Body bullets — DS01 record-keeping closures**

- **`179325a` (2026-04-30)** — cross-platform path-separator fix in `tests/copy/test_fp01_fixes.py` and `tests/copy/test_playlist.py`. The FP01 deferred-list entry for the macOS/Windows path-separator known-issues note was uncredited until DS01.

**Out of scope (deferred to FP04):** `parser/dat.py` `_resolve_xml` `OSError` non-catch + theoretical fd-leak. Tracked as `FP04 — Parser hardening sweep` in ROADMAP, opened by DS01 cold-eyes review so the items are tracked as a roadmap entry rather than CHANGELOG-only prose.

### FP02 — FP01 round-2 fold-in (2026-04-30)

Round-2 indie-review on FP01-patched code surfaced 3 fresh-eyes Tier-2 + 6 Tier-3 findings on the surrounding `copy/` code (not regressions on FP01 fixes themselves). Folded into FP02; closing audit + indie-review pass on FP02 itself surfaced spec drift introduced by the FP02 changes (duplicate `AppendDecision` definition in `copy/spec.md`; stale `recycle_file` docstring), folded into the same FP02 round and closed. Highlights:

- **Tier 2** — `OverwriteRecord.parent` field dropped (always equalled `old_short`; the runner has no `cloneof_map` to compute the actual parent — FP01 #4 design contract); `AppendDecision` widened from a `StrEnum` to a Pydantic model `(kind: AppendDecisionKind, replaces: str | None)` so multi-conflict sessions steer to the right existing entry instead of relying on a brittle "first existing-but-not-winner" heuristic; recycle directories now keyed on `session_id` (`data/recycle/<session_id>/`) instead of just the timestamp, so two sessions recycling within the same second can no longer collide on the directory and overwrite each other's `manifest.json`.
- **Tier 3** — spec typo `mid-copy3` → `mid-copy`; `_chd_missing(plan)` helper extracted (was duplicated across `run_copy` and `_finalize`); `make_cb` closure factory replaced by `functools.partial`; playlist entries filtered to `SUCCEEDED` + `SKIPPED_IDEMPOTENT` (pre-FP02 the builder included `SKIPPED_MISSING_SOURCE` outcomes whose `dst` was never written, producing `mame.lpl` entries pointing at non-existent files); `KeyboardInterrupt` test extended to cover the `progress=callback` branch (previously only `progress=None`); recycle 3+ same-name same-session collision test added.

### FP01 — P03 indie-review fold-in (2026-04-30, closed)

Indie-review pass against fresh P03 surfaced 6 Tier-1 spec/code drift + atomicity bugs that `/audit` (ruff/mypy/bandit/pytest-cov/grep) missed. P03 stays open until FP01 closes; tag `P03-complete` will land after FP01 close. Findings folded into ROADMAP under `## FP01`. Highlights:

- Tier 1 — `copy_one` signature drift (spec lists `progress=None` only; code requires `short_name`/`role` kwargs); missing `KeyboardInterrupt` cleanup in `copy_one`; `OverwriteRecord` allocated but never appended; `PlaylistError` not raised on missing append decision (spec mandates); broken `recycle_file` collision logic (`for _ in [None]` is a 1-shot generator); `read_lpl` doesn't tolerate the legacy 6-line format spec promised — narrowing spec to v1.5+ JSON only.
- Tier 2 — six `# type: ignore[arg-type]` without rationale (root-cause fix: type the work list as `tuple[str, Literal["winner","bios"]]`); FAILED-branch + OVERWRITE+delete coverage gaps; `self_reference` warning enum arm unused; `wait_if_paused` race comment; `O_APPEND` 4 KiB atomicity comment; chunked-path failure test; cancel-keeps-partial test strengthening; hypothesis property tests for `resolve_bios_dependencies`.
- Tier 3 — `errors.py` `__str__` test; `playlist.py` error-branch tests; `session_id` ULID claim narrowed; `data/copy-history` persistence claim dropped (out of v1 scope); known-issues note for cross-platform path separators; `test_lpl_no_bom` strengthened.

### DOC01 — Phase D documentation audit fold-in (2026-04-30)

Five-lane cold-eyes documentation review across standards consistency, workflow integration, spec ↔ architecture alignment, phase-history accuracy, and discoverability/onboarding. Round 1 batched 3 Tier-1 / 17 Tier-2 / 7 Tier-3 actionable findings (after deduplicating cross-lane overlaps and one Tier-1 demoted to Tier-3 on re-read). Round 2 surfaced 2 Tier-1 / 7 Tier-2 / 4 Tier-3 follow-on findings — round-1 patches that did not propagate fully to sibling files (long-form roadmap step 7/8, `pick_winner` / `explain_pick` signatures in spec, layer-diagram order between README and CLAUDE.md, `DOC##` glossary gap). Both rounds folded into the same `DOC01` fix-pass; loop closes when one re-review pass returns zero actionable findings. Highlights:

- **Tier 1** — long-form roadmap acceptance checkboxes for shipped
  phases (P00/P01) ticked; fabricated closing-commit citations in
  `docs/journal/{P00,P01,P02}.md` corrected against `git log`
  (P00 + P01 shipped together in `56449c6`); README front-page
  status flipped (P02 ✅, advance "next" indicator to P03).
- **Tier 2** — standards slot `coding.md` adds §8; spec ↔ code
  drift fixes in `filter/spec.md` (`tuple` not `list`, no
  `apply_overrides()` standalone, no Mature-category fallback,
  `pick_winner` documented); `parser/spec.md` listxml-acquisition
  cross-reference fixed; `cli/spec.md` `filter` flipped to
  shipped; README adds links to authoritative docs, Conventional
  Commits note, inline layer diagram, real clone URL; glossary
  adds "non-merged ROM set"; `[Unreleased]`-until-v1.0.0 policy
  documented.
- **Tier 3** — §15 scope note added; CLAUDE.md PR-vs-direct-push
  policy stated; design § 12 wizard parenthetical; P02 journal
  fix-commit subjects un-truncated; SHA prefixes added to
  closing-commit citations.

### Pre-Phase-3 independent-review sweep — pass 3 (2026-04-27)

Third multi-agent sweep, dispatched after Phase 2 shipped. Four lanes
(filter rule chain / filter YAML I/O / CLI surface / parser deltas).
Two CRITICAL spec violations and one HIGH zombie field surfaced — folded
into the roadmap as Phase 2 → Phase 3 gate criteria (see roadmap §Phase 2
"Pre-Phase-3 indie-review findings"). Tier 2 hardening + Tier 3 structural
findings tracked here per the project's CHANGELOG-as-sweep-log convention.

#### Tier 2 — hardening (deferred until Tier 1 ships)

- 🔒 **filter rule chain** — `_score_preferred` uses substring `in` match where
  spec implies `fnmatch` (drops + sessions both use fnmatch).
  (`filter/picker.py:40-52`)
- 🔒 **filter rule chain** — `explain_pick` reports any non-uniform tiebreaker;
  spec says "tiebreakers that actually decided the winner." The strict reading
  is "would removing this tiebreaker change the winner?" — implementation
  over-reports. (`filter/picker.py:121-126`)
- 🔒 **filter rule chain** — `Sessions(active=...)` model construction bypasses
  validation; only `load_sessions` enforces `active in sessions`. Programmatic
  callers crash with `KeyError` at `runner.py:100` instead of `SessionsError`.
  Move into a Pydantic `model_validator`.
- 🔒 **filter rule chain** — `_score_region` returns `-1` for both `Region.UNKNOWN`
  and the second-priority region (USA at index 1). Spec says UNKNOWN ranks last.
  (`filter/picker.py:67-74`)
- 🔒 **filter rule chain** — `FilterResult.dropped` is `dict[str, DroppedReason]`
  (mutable in-place despite `frozen=True`). All other fields are tuples.
  (`filter/types.py:51-59`)
- 🛡️ **filter YAML I/O** — `yaml.safe_load` defends against CWE-502 deserialization
  but not against alias-bombs; loaders also read entire file into memory before
  parse. Threat is low for self-authored configs but escalates when Phase 7's
  `setup/` ships preset downloads. Cap file size now (1 MB suggested).
  (`filter/overrides.py:31`, `filter/sessions.py:59`)
- 🛡️ **filter YAML I/O** — `sessions: null` (and `[]`, `0`, `""`) silently coerced
  to empty by `raw.get("sessions") or {}`. Same falsy-coalesce bug at
  `body or {}` for individual session bodies. Replace with explicit `None`
  + `isinstance` checks. (`filter/sessions.py:66,71`)
- 🛡️ **filter YAML I/O** — TOCTOU between `path.exists()` fast-path and
  `path.read_text()` lets `OSError` (file deleted, NFS hiccup) escape as
  untyped exception. Wrap `read_text` in `try/except OSError`.
  (`filter/overrides.py:28-31`, `filter/sessions.py:56-59`)
- 🛡️ **filter YAML I/O** — non-string YAML keys silently coerced to strings by
  Pydantic (`overrides: { 123: foo }` → `{"123": "foo"}`); empty key (`: x`)
  becomes `{"None": "x"}`. Spec says "non-empty strings"; no `min_length=1`
  constraint enforces it. (`filter/overrides.py:23`)
- 🛡️ **CLI** — `_cmd_filter` doesn't catch `OSError` from `--catver`/`--listxml`/etc.
  pointing at a directory or unreadable file; raw Python traceback reaches the
  user, violating cli/spec.md §"Errors the CLI catches but never raises."
  (`cli/__init__.py:126`)
- 🛡️ **CLI** — non-atomic write of report JSON. `args.out.write_text(...)` left
  half-written on Ctrl-C / OOM. Phase 3's `copy/` will consume this report;
  use tmp-file + `Path.replace` for atomicity. (`cli/__init__.py:131`)
- 🛡️ **CLI** — sentinel-path antipattern: when `--overrides` / `--sessions` are
  unset, the loader is called with `Path("/nonexistent/overrides.yaml")` to
  trigger the missing-file fast path. Brittle (someone creates the path,
  loaded silently); fails six-month test. Replace with direct `Overrides()` /
  `Sessions()` construction. (`cli/__init__.py:115-124`)
- 🛡️ **parser deltas** — `_resolve_xml` doesn't catch `OSError` from
  `zipfile.ZipFile(...)` (perm-denied, EIO, broken symlink). Same root cause
  as the CLI finding; spec line 138 says every CLI-visible error path stays
  inside `ParserError`. Tier-2 BadZipFile fix scoped narrowly; this completes
  the hardening. (`parser/dat.py:48-50`)
- 🛡️ **parser deltas** — fd leak window in `_resolve_xml`: `zip_ctx = zipfile.ZipFile(path)`
  binds before the `with` block, so a future `__enter__` failure leaks the fd.
  Theoretical (CPython `__enter__` is `return self`) but the idiomatic fix is
  one-line: move `ZipFile(path)` inside the `with` and the `try` around it.
  (`parser/dat.py:49-56`)

#### Tier 3 — structural / spec-tightening

- 🧹 **filter rule chain** — `contested_groups` and `warnings` ordering depends
  on Python dict iteration order; sort by `parent` / canonical key before
  tupling for byte-identical determinism. (`filter/runner.py:43-46,64`)
- 🧹 **filter rule chain** — `_cmd_filter` is 39 lines, conflates four concerns
  (build context, overrides, sessions, run + report). Extract `_build_context`.
  (`cli/__init__.py:99-138`)
- <del>🧹 **CLI** — module docstring (used as `--help` description) lists `copy` as a
  shipped subcommand; only `parse` and `filter` are. (`cli/__init__.py:1-7`)</del>
  — *closed silently in DOC01/P03 (2026-04-30); confirmed stale in DS01 cold-eyes review 2026-05-01*
- <del>🧹 **CLI** — `--catver`, `--dat`, `--languages`, `--bestgames`, `--overrides`,
  `--sessions` lack `help=` strings. (`cli/__init__.py:48-54`)</del>
  — *closed silently in DOC01/P03 (2026-04-30); confirmed stale in DS01 cold-eyes review 2026-05-01*
- 🧹 **CLI** — `args.out.parent.mkdir(parents=True, exist_ok=True)` silently
  materializes arbitrary directory trees from a typo. Document or constrain.
  (`cli/__init__.py:130`)
- 🧹 **CLI** — no INFO log lines for milestones; `-v / --verbose` flips the
  level but the CLI itself emits nothing. Add `logger.info()` at parse and
  load steps for slow-DAT visibility.
- 📝 **spec — filter** — pin: `preferred_*` is `fnmatch` (or `in`); session
  None-value behavior on year/publisher/developer; `lo == hi` is single-year-OK;
  listxml-vs-DAT `<machine>`-name strictness asymmetry is intentional.
- 📝 **spec — filter** — `populate_by_name=True` on `Overrides` is dead weight
  given the loader doesn't accept the alternate key; remove or document the
  alternate YAML key.
- 📝 **spec — parser** — listxml-vs-DAT strictness asymmetry: DAT raises
  `DATError` on missing `<machine name>`; listxml silently skips. Defensible
  but spec is silent.

### Phase 2 complete — filter rule chain (2026-04-27)

Implemented the four-phase filter pipeline: drop (Phase A) → pick
(Phase B) → override (Phase C) → session-slice (Phase D). 154 tests
pass at 97.4% overall coverage; every `filter/` submodule sits at
≥97% (per-phase floor 95% met). All five CI gates green.

#### Added
- **`filter/spec.md`** — full audit-surface contract: 13 typed
  drop reasons, 7-step tiebreaker chain, override + session
  semantics, YAML schemas for `overrides.yaml` / `sessions.yaml`,
  region + revision-key heuristic regexes.
- **`filter/config.py`** — `FilterConfig` (frozen Pydantic, defaults
  match design spec §6.2).
- **`filter/overrides.py`** — `Overrides` model + `load_overrides`
  with `populate_by_name=True` so callers can use either the
  in-memory `entries=` form or the YAML `overrides:` alias.
- **`filter/sessions.py`** — `Session` / `Sessions` models +
  `load_sessions` with empty-session and reversed-year-range guards.
- **`filter/heuristics.py`** — `region_of` (15 region tags + UNKNOWN)
  and `revision_key_of` (family ranks: v-version > rev-letter >
  set-number > unmarked).
- **`filter/types.py`** — `DroppedReason` (StrEnum), `TiebreakerHit`,
  `ContestedGroup`, `FilterResult`, `FilterContext` (all frozen
  Pydantic models with `extra="forbid"`).
- **`filter/drops.py`** — 13 Phase A predicates evaluated in spec
  order; `drop_reason()` returns the first matching reason.
- **`filter/picker.py`** — 7-step Phase B tiebreaker chain composed
  via tuple sort key; `pick_winner()` + `explain_pick()`.
- **`filter/runner.py`** — `run_filter()` orchestrator composing
  Phases A → B → C → D. Override warnings (unknown parent / target /
  cross-group) surface in `FilterResult.warnings` rather than
  crashing.
- **`parser/listxml.py`** — added `parse_listxml_cloneof()` to
  reconstruct parent/clone relationships that Pleasuredome DATs
  strip. Same lxml fast-iter streaming pattern as the existing
  `parse_listxml_disks`.
- **`cli/__init__.py`** — `mame-curator filter` subcommand reads
  DAT + listxml + 5 INIs + overrides + sessions, runs the pipeline,
  writes a JSON `report.json`, prints a one-line summary per result
  group. Honors the cli/spec.md error-routing + exit-code-1 contract.
- **`tests/filter/`** — 90 new tests covering: config schema (4),
  overrides (7), sessions (10), heuristics (17), listxml-cloneof (4),
  drop predicates (16), picker tiebreakers (10), runner end-to-end
  (10), Hypothesis property determinism + idempotency (2),
  30-machine snapshot regression (1), CLI filter (2). Snapshot
  fixture exercises every drop reason, every tiebreaker, the
  override path, and the session slicer.

### Pre-Phase-2 Tier 2 hardening (2026-04-27)

Closed the three Tier 2 items deferred from the first indie-review sweep, plus
their associated spec gaps. 72 tests pass at 95% coverage; all five CI gates
green.

#### Code fixes
- 🐛 **H2** — `_parse_simple_ini` required `]` to be the last character, so
  `[Section] ; trailing comment` and `[Section]# comment` were silently dropped.
  A real-world consequence: an inline-commented `[FOLDER_SETTINGS]` header would
  fail to filter and its keys (`RootFolderIcon=...`) would leak into the parsed
  output as fake machines. Switched to truncating at the first `]`.
  (`parser/ini.py:_parse_simple_ini`)
- 🐛 **M2** — `_resolve_xml` opened `zipfile.ZipFile` without catching
  `zipfile.BadZipFile`. A corrupt or truncated `.zip` would propagate that
  exception out of the parser, slip past the CLI's `ParserError` catch, and
  surface as a Python traceback in the user's terminal — a `cli/spec.md`
  contract violation. Wrapped to `DATError` with the path attached.
  (`parser/dat.py:_resolve_xml`)
- 🛡️ **M3** — `run()` had `return 1` as an "unreachable" fall-through after
  the dispatch chain. Argparse's `required=True` makes that branch unreachable
  from any real argv, so reaching it would mean the dispatch table is out of
  sync with `build_parser()`. Returning `1` would silently hide the bug
  (looks like a runtime error); raising `AssertionError` surfaces it loudly in
  tests. (`cli/__init__.py:run`)

#### Spec edits
- **`parser/spec.md`** — pinned: INI section headers with inline comments
  (`[Mature] ; old format`) are tolerated by truncating at the first `]`;
  corrupt/truncated DAT zips raise `DATError`, never propagate `BadZipFile`.
- **`cli/spec.md`** — added the "unreachable fall-through discipline" clause
  to the dispatch-pattern section: `run()`'s default branch MUST raise
  `AssertionError`, not return a runtime-error exit code.

### Pre-Phase-2 independent-review sweep — pass 2 (2026-04-27)

Second multi-agent sweep after Tier 1 fixes landed. Reframed around spec
accuracy: "where is the spec unclear, not the code wrong?" Every finding
classified as (a) code-not-following-spec → fix code, (b) spec gap → tighten
spec, or (c) code-quality → backlog. Closed nine spec gaps (G1–G10) and
created `cli/spec.md` (C1) so the CLI surface has a contract per standards §7.

#### Spec edits
- **`parser/spec.md`** — pinned: empty `<rom>`/`<biosset>` `name` → DATError;
  `<year>` outside `[1970, 2100]` → None; DriverStatus is open-membership
  (warn + None on unknown, never DATError); INI encoding policy (strict
  UTF-8 with latin-1 fallback warning, never silent U+FFFD); zip-slip
  protection on `.zip` wrappers; `Rom.size` non-negative; `_META_SECTIONS`
  filter applies to all five INI parsers.
- **`coding-standards.md`** — §9 now mandates errors → stderr, success/summary
  → stdout, and that errors at trust boundaries MUST include the offending
  input identifier (path, URL, key, line). §8 adds phase-staged dependency
  declaration: phase-N runtime deps live in `[project.optional-dependencies]`
  until the importing code ships.
- **`cli/spec.md` (new)** — pins subcommand inventory, exit codes (1 runtime,
  2 reserved for argparse), output routing, error-message contract, logging
  configuration discipline, and the `set_defaults(func=...)` migration plan
  for Phase 2/3.

#### Code fixes (one commit per gap)
- 🛡️ **G1+G6** — empty `<rom>`/`<biosset>` `name` and negative `Rom.size`
  raise DATError via Pydantic Field constraints.
- 🛡️ **G2** — `<year>` outside `[1970, 2100]` → None.
- 🛡️ **G3** — unknown `<driver status>` warning rate-limited to once per
  unique status string (avoids 43k log lines on a single MAME schema bump).
- 🛡️ **G4** — INI encoding: try strict UTF-8, fall back to latin-1 with a
  warning. Never silent corruption.
- 🛡️ **G5** — zip-slip protection: `.zip` member with absolute path or `..`
  component → DATError.
- 🛡️ **G7** — `_META_SECTIONS` filter applied to `parse_languages`,
  `parse_bestgames`, `parse_mature` (was: only catver + series).
- 🛡️ **G8+G9** — CLI errors route to stderr with the input path prefixed.
- 📦 **G10** — `fastapi` / `uvicorn` / `httpx` / `sse-starlette` moved from
  `[project.dependencies]` to `[project.optional-dependencies].api`. Phase 1
  end users no longer pull the web stack.

### Pre-Phase-2 independent-review sweep (2026-04-27)

Three-lane multi-agent review (parser / CLI / filter spec). 6 actionable Tier 1
findings, 5 Tier 2, 3 Tier 3. Tier 1 fixed in this batch.

#### Tier 1 — fixed
- 🐛 **parser**: `<rom size>` non-numeric value raised bare `ValueError` instead
  of `DATError`, breaking the spec's typed-exception contract. (`dat.py:_rom_from_element`)
- 🐛 **parser**: `lxml.iterparse` sibling cleanup was incomplete — `Element.clear()`
  empties an element but doesn't detach it from its parent, so the spine of the
  43k-machine DAT accumulated empty `<machine>` siblings throughout the parse,
  defeating streaming. Applied the canonical lxml fast-iter idiom. (`dat.py`, `listxml.py`)
- 🐛 **parser**: `parse_series` accepted progettoSnaps' `[FOLDER_SETTINGS]` /
  `[ROOT_FOLDER]` metadata sections as if they were series names. Added a
  metadata-section deny-list. (`ini.py:parse_series`)
- 🐛 **parser**: spec promised duplicate-key INI emits `logger.warning`;
  implementation silently overwrote. (`ini.py:_parse_simple_ini`)
- 🐛 **cli**: runtime errors returned exit code 2, conflicting with argparse's
  reserved meaning (usage error). Changed to 1. (`cli.py:_cmd_parse`)
- 🐛 **cli**: `logging.basicConfig(...)` ran at module import time, mutating
  global root-logger state for any process importing `mame_curator.main`. Moved
  into `main()` and gated level on a new `--verbose` flag. (`main.py`)

#### Tier 2 — deferred (hardening, pre-Phase-2)
- INI section headers with inline `;` comments silently dropped (parser H2).
- Unknown driver-status warning fires per element instead of once per status (parser M5).
- CLI errors should go to stderr, not stdout, with path-prefixed messages (cli M1).
- `_cmd_parse` doesn't catch `BadZipFile` (cli M2).
- Replace unreachable fall-through in `run()` with an explicit assertion (cli M3).

#### Tier 3 — structural backlog
- Adopt `parse_cmd.set_defaults(func=...)` dispatch pattern for Phase 2/3 subcommands.
- Add at least one `tests/parser/test_real_dat_fixture.py` with a truncated
  Pleasuredome-style DAT to anchor tests against external behavior, not internal modules.
- Add `--version` flag.

### Added
- **Phase 1 complete** — DAT and INI parsers (`parser/`):
  - Streaming DAT parser (`lxml.iterparse`) tolerant of `.xml` or `.zip` input.
  - Five INI parsers (catver / languages / bestgames / mature / series) sharing a single small walker.
  - CHD detector via official MAME `-listxml`.
  - `Machine` Pydantic model (frozen, validated) with `Rom`, `BiosSet`, and `DriverStatus`.
  - Manufacturer split for `"Foo (Bar license)"` → `(publisher, developer)`.
  - CLI subcommand `mame-curator parse <dat>` prints summary stats.
  - Smoke run against the user's real 43,579-machine 0.284 DAT: parsed in 4.6 s.
  - Empirical finding: Pleasuredome DATs strip `cloneof` / `romof` — Phase 2's filter joins parent/clone info from official MAME `-listxml` instead.
- **Phase 0 complete** — project scaffolding: uv-managed Python ≥ 3.12 venv,
  src/ layout, ruff (lint + format), mypy (strict), pytest (with coverage + ≥85%
  enforced gate), bandit, pre-commit hooks (mirroring CI), GitHub Actions CI matrix
  on Linux/macOS/Windows × Python 3.12/3.13, MIT license, README skeleton,
  example yaml configs (config / overrides / sessions).
- Release workflow gated on green CI: tagging `vX.Y.Z` triggers a re-run of
  all CI checks against the tag; only if every check passes is a GitHub
  Release created with the built sdist + wheel attached.
