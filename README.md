# MAME Curator

> Turns a huge MAME arcade collection into a short list of games worth playing.

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Sponsor](https://img.shields.io/badge/Sponsor-%E2%9D%A4-db61a2?logo=GitHub)](https://github.com/sponsors/milnet01)

MAME is a program that plays old arcade games. A full MAME collection holds
many copies of the same game, and much that is not a game at all. MAME Curator
is for anyone who has such a collection and wants only the good games, once
each. It picks a version of every game, lets you change its choices, and
copies the games you want into a separate folder, ready for RetroArch (a
program that plays them). Your original folder is never changed.

It runs on your own computer and you use it in your web browser. It is free.

**Get it:** download one file from the
[Releases page](https://github.com/milnet01/mame-curator/releases/latest) and
run it. There is nothing else to install.

![The MAME Curator library, filtered to Capcom games from 1988 to 2000: a grid of arcade cover art including 1941: Counter Attack, 19XX: The War Against Destiny, Three Wonders, Armored Warriors and Alien vs. Predator, each with its year and publisher. Search and filters are in a left sidebar, featured collections run across the top, and an Add all 93 button is at the foot.](docs/screenshots/library.png)

## What you need

- **Your own game files (ROMs).** None are supplied. They must be a
  "non-merged" set: each game's file holds everything for that game, apart
  from shared system (BIOS) files.
- **The matching DAT file**, a list of the games in your set (`.xml` or
  `.zip`).
- **Strongly recommended: MAME's own game list**, made with
  `mame -listxml > mame.xml`. Without it, versions of one game show as
  separate games, and BIOS files are not copied.
- A modern web browser.

## Download and start

| Computer | File | How to start it |
|---|---|---|
| Linux (Ubuntu 22.04, Debian 12 or newer) | `MAME_Curator-<version>-x86_64.AppImage` | Allow it to run as a program (Properties → Permissions, or `chmod +x`), then double-click it. |
| Windows | `MAME_Curator-<version>-x86_64.exe` | Double-click it. It keeps a console window open; closing that window stops the app. The file is not code-signed, so Windows may show a SmartScreen warning. |
| Mac with Apple Silicon | `MAME_Curator-<version>-arm64.dmg` | Open it and drag **MAME Curator** to Applications. The app is not signed, so the first time, right-click it and choose **Open**. If macOS still refuses, use **Open Anyway** under System Settings → Privacy & Security, or run `xattr -dr com.apple.quarantine "/Applications/MAME Curator.app"`. |

On a Mac with an Intel processor, [run it from the source code](#run-from-the-source-code).

**The first time:**

1. Start the app. It opens in your browser and asks three questions, one per
   screen: where your games are, where your DAT file is, and which folder to
   copy to.
2. Your games load and a guide begins. It takes you step by step from choosing
   games to a finished copy. Choose **Look around on my own** to leave it, and
   **Start here** to come back.
3. Add MAME's game list, if you have it: in **Settings → Paths**, choose it
   under **MAME listxml file**.
4. In **Settings → Updates**, under **Reference INI files**, press **Preview**,
   then **Apply**. These are free community lists (of categories, languages and
   ratings) that the filters and version picking use.

**To stop the app** on Linux or macOS, use your system monitor, or log out: the
download has no window of its own there.

**If it closes straight away**, the reason is in its log file:

- Linux: `~/.local/state/mame-curator/log/mame-curator.log`
- Windows: `%LOCALAPPDATA%\mame-curator\Logs\mame-curator.log`
- macOS: `~/Library/Logs/mame-curator/mame-curator.log`

## What it does

- **Guides you.** One question per screen, in large text, from choosing games
  to a finished copy. A **Text size** box is at the top of every page.
- **Leaves out what you do not want.** By default: system files and machines
  that are not games, games that do not yet run properly, games needing disc
  images (CHD), games with Japanese-only text and adult games. In
  **Settings → Filters** you can also drop categories (such as casino or
  mahjong), genres, publishers or years. Several of these rules need MAME's
  game list and the reference files above.
- **Picks one version of each game**, going by community ratings, then
  original over variant, how well it runs, region and revision.
- **Lets you overrule it.** Click a game to see all its versions and choose
  another, or to choose a different picture for it.
- **Shows cover art and a short Wikipedia summary**, and can use art that
  ES-DE or RetroArch already downloaded.
- **Keeps your place.** Mark games as reviewed or skipped, and save a choice of
  years, genres and makers as a named session.
- **Copies your games**, with the BIOS files they need. **Dry-run** shows what
  would happen first. Replaced files go to a recycle folder.
- **Writes a RetroArch playlist** (`mame.lpl`), so games show their full
  names. Once RetroArch is set up in Settings, you can launch a game from the
  app.

## Screenshots

| | |
|--|--|
| ![The Alternative versions panel for Street Fighter II: The World Warrior, saying 38 versions in this family, with a Wikipedia summary and a list of versions, including two bootleg sets and the 1991 World release, each with a Use this version button.](docs/screenshots/alternatives-drawer.png) | ![The Settings page on its Filters tab, with switches for what to leave out and boxes for years, categories, genres, publishers and developers.](docs/screenshots/settings-filters.png) |
| **Versions.** See every version of a game and choose one. | **Filters.** Choose what is left out. |
| ![The Sessions page with no saved sessions yet and a New session button.](docs/screenshots/sessions.png) | ![The guide's first screen, asking Which games would you like? Its choices are The best version of every game, A ready-made group, A type of game, and Look around on my own.](docs/screenshots/guide.png) |
| **Sessions.** Save a selection under a name, such as `80s shooters`. | **Guide.** Answer one question per screen. |

## Privacy and limits

- No telemetry, no analytics, no accounts, no cloud sync. The app goes online
  only to fetch pictures, game summaries and reference files, and to look for
  updates.
- It does not supply ROMs.
- It does not export to LaunchBox or EmulationStation, and does not handle
  MAME's software lists (console and computer games).

## Run from the source code

This needs Python 3.12 or newer and git.

```bash
git clone https://github.com/milnet01/mame-curator.git
cd mame-curator
./run.sh             # macOS / Linux; use run.bat on Windows
```

The script installs what else it needs, then opens the app at
<http://127.0.0.1:8080>, or at the next free port if another program uses
that one. Run it again whenever you want the app.

A fresh copy may hold newer code than the latest release.
[Command-line use](docs/help/04-command-line.md) covers the other commands.

## Disclaimer

MAME Curator does not include, distribute or host any ROM files, and we
do not condone piracy. Only use ROMs you have the right to use; the law
differs from country to country, so check yours. Game names and art
belong to their owners. MAME Curator is not made by, affiliated with or
endorsed by the MAME team or any game maker.

## For developers

Issues and pull requests are welcome. [`CONTRIBUTING.md`](CONTRIBUTING.md)
covers setup, the checks to run and the conventions.

The parts of the code, each depending only on those it names:

```
parser/    ← pure, no internal deps
filter/    ← parser/
copy/      ← parser/ + filter/
api/       ← all of the above
media/     ← parser/
updates/   ← parser/ + downloads.py
frontend/  ← the React web interface
main.py    ← wires everything together
```

- [Developer commands](docs/dev-commands.md)
- [Coding standards](docs/standards/coding-standards.md)
- [Decisions](docs/decisions/) and why they were made
- [Glossary](docs/glossary.md) of MAME terms
- [Roadmap](ROADMAP.md) and [changelog](CHANGELOG.md)

## License

[MIT](LICENSE).
