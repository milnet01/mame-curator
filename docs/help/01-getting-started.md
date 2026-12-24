# Getting started

MAME Curator turns a full MAME ROM set into a short list of the best
playable arcade games. It then copies those games to a separate folder
for RetroArch. Your original ROM folder is never changed.

## Starting the app

Run `./run.sh` on Linux or macOS, or `run.bat` on Windows. The app
opens in your browser. If it is already running, starting it again opens
the running copy instead of a second one.

## First-time setup

The first time, the app asks three questions, one per screen:

- where your MAME games are (a folder holding a non-merged set);
- where your game list is (a MAME DAT file, ending in `.xml` or `.zip`);
- where the chosen games should be copied to. The folder must already exist.

When you finish, your games load and the guide begins. You do not need to
restart anything. If the app later cannot read your game list, **Start here**
asks these questions again.

To change an answer later, open **Settings** and choose **Answer the setup
questions again**. Your answers now are filled in, and nothing is saved until
you finish the last question. **Back to Settings** leaves at any time. The
versions and pictures you chose, your sessions and your notes stay as they are.

Your RetroArch playlist goes in the folder you copy to, as `mame.lpl`. To
put it somewhere else, use **Settings**.

## Two extra sets of files

The app works without these, but its choices are much better with them. The
guide says when one is missing, with a link to the right part of **Settings**.

**The MAME listxml file** tells the app which games are versions of each
other, which ones do not work yet or need extra disc files, and which BIOS
files a game needs. It is not the game list you chose in setup. The MAME
program makes it:

1. Open a terminal (on Windows, a Command Prompt) in the folder MAME is in.
2. Type `mame -listxml > mame.xml` and press Enter. It can take a minute.
   On Linux and macOS you may need `./mame` in place of `mame`.
3. In **Settings → Paths**, choose that file under **MAME listxml file**.

**The reference INI files** are free community lists of each game's type,
languages and ratings, and of the games for adults. In **Settings → Updates**,
under **Reference INI files**, press **Preview**, then **Apply**.

Both take effect at once. Then choose **Start here** to go back to the guide.

## The guide

The first time the app opens, it shows a guide. It asks one question per
screen, in large text, and takes you from choosing games to a finished
copy. Choose **Look around on my own** to leave it at any time, except
while a copy is paused: resume or stop it first. Choose **Start here** in
the top menu to come back to it. If you leave during a copy, the guide and
the Library both show that copy again when you open them. A copy from the guide
adds to your existing game list. It never changes your cart.

After you choose which games, the guide asks **Hide compilations?**
Compilations are boards that hold several games at once. Your answer is
saved, and you can change it under **Settings → Filters**.

Next it asks **Which languages can you read?** Choose one or more, then
**Done**, or choose **Keep every language**. Games with text only in other
languages are left out. Games with no language listed are kept. You can
change this under **Settings → Filters** too.

## Backups

**Settings → Backup** saves your settings and choices to one file, and reads
such a file back. Reading one in replaces your settings, with two exceptions:

- **The RetroArch program and core stay as they are.** The app runs them when
  you launch a game, so a file never chooses them. On a new computer, set them
  in **Settings → Paths**.
- **Folder access stays as it is.** Allow a folder again in the folder picker.

Restoring a snapshot is different: it is your own earlier settings, so it
brings the RetroArch program and core back too.

## Text size

The **Text size** box at the top of every page makes text larger or
smaller. The app remembers your choice in this browser.

## Finding your way around

- **Start here** — the guide.
- **Library** — every game that passed your filters, one card each.
- **Settings** — your folders, your filters and the app's options.
- **Help** — these pages.
- **More** — Sessions, Activity and Stats.

## Keyboard shortcuts

- `Ctrl-K` (`⌘K` on a Mac) — jump to a page or a help topic.
- `/` — on the Library page, jump to the search box.
- `Esc` — close a drawer or dialog.

On the Library page, press `Tab` until a game has a coloured ring. Then:

- Arrow keys — move between games. `Home` and `End` jump to the first and last,
  with or without `Ctrl`.
- `Enter` — open the game, to see its versions.
- `R`, `S` or `?` — mark the game reviewed, skipped or needs decision. The same
  key again clears the mark.

## Your data stays here

The app runs on your own computer. It sends nothing anywhere: no
telemetry, no analytics, no cloud sync.
