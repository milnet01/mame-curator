"""`mame-curator copy` subcommand handler."""

from __future__ import annotations

import argparse
import json
from pathlib import Path

from rich.console import Console
from rich.markup import escape

from mame_curator.cli.commands._interrupt import cancel_on_ctrl_c
from mame_curator.cli.commands._text import shown_path
from mame_curator.copy import (
    ConflictStrategy,
    CopyController,
    CopyError,
    CopyPlan,
    CopyReportStatus,
    purge_recycle,
    run_copy,
)
from mame_curator.copy.paths import is_same_file
from mame_curator.parser import ParserError, parse_dat
from mame_curator.parser.listxml import parse_listxml

# Required with --dry-run and --apply (copy/spec.md § CLI); --purge-recycle
# takes none of them.
_INPUTS = ("dat", "listxml", "filter_report", "source", "dest")
# How many missing winners the error line names before "and N more".
_SHOWN_MISSING = 5


def _read_winners(report: Path, err_console: Console) -> tuple[str, ...] | None:
    """The games `report` lists, or None once the reason it gives none is printed."""
    try:
        data = json.loads(report.read_text(encoding="utf-8"))
    except (OSError, UnicodeDecodeError, json.JSONDecodeError) as exc:
        err_console.print(
            f"[red]error:[/red] failed to read filter report {shown_path(report)}: "
            f"{escape(str(exc))}"
        )
        return None
    winners = data.get("winners", []) if isinstance(data, dict) else None
    if not isinstance(winners, list) or not all(isinstance(name, str) for name in winners):
        err_console.print(
            f"[red]error:[/red] filter report {shown_path(report)} has no list of game names "
            "under `winners`. Make it with `mame-curator filter`."
        )
        return None
    if not winners:
        # mame-curator-1182: with no winners, OVERWRITE would empty mame.lpl.
        err_console.print(
            f"[red]error:[/red] filter report {shown_path(report)} lists no winners; "
            "nothing to copy"
        )
        return None
    return tuple(winners)


def _data_dir(config_path: Path | None, err_console: Console) -> Path | None:
    """The folder of the activity log and recycle bin, or None once an error is printed.

    `--config`'s own data folder, as the app uses. Without it `./data`, never the
    file `serve` would read: the files of an earlier run are in `./data`.
    """
    if config_path is None:
        return Path("data")
    if config_path.is_dir():
        err_console.print(
            f"[red]error:[/red] {shown_path(config_path)} is a folder; "
            "--config needs the config.yaml file itself"
        )
        return None
    if not config_path.is_file():
        err_console.print(f"[red]error:[/red] config file not found: {shown_path(config_path)}")
        return None
    from mame_curator.api.state import data_dir_for

    return data_dir_for(config_path)


def _cmd_copy(args: argparse.Namespace) -> int:
    console = Console(soft_wrap=True)
    err_console = Console(stderr=True, soft_wrap=True)

    data_dir = _data_dir(args.config, err_console)
    if data_dir is None:
        return 1
    data_dir_line = f"  data folder: {shown_path(data_dir.absolute())}"

    if args.purge_recycle:
        # FP06 A1: the --purge-recycle short-circuit returns before B9's try
        # block runs, so OSError from purge_recycle (perm-denied recycle root,
        # broken symlink, NFS hiccup) was reaching the user as a traceback.
        # Flat outer try mirrors B9's pattern; B9's try is reserved for
        # parser-input loading and binds variables consumed downstream.
        console.print(data_dir_line)
        try:
            dirs, freed = purge_recycle(recycle_root=data_dir / "recycle")
        except OSError as exc:
            err_console.print(f"[red]error:[/red] failed to purge recycle: {escape(str(exc))}")
            return 1
        console.print(f"  recycle purged: {dirs} directories, {freed} bytes freed")
        return 0

    missing = [f"--{name.replace('_', '-')}" for name in _INPUTS if getattr(args, name) is None]
    if missing:
        # 2, the usage-error code: argparse would have used it, had it been
        # able to require these in some modes only.
        err_console.print(f"[red]error:[/red] --dry-run and --apply need {', '.join(missing)}")
        return 2
    # mame-curator-1300: `--delete-existing-zips` would recycle the originals.
    if is_same_file(args.source, args.dest):
        err_console.print(
            "[red]error:[/red] --source and --dest are one folder; choose a --dest other "
            "than the folder holding your games"
        )
        return 1

    try:
        machines = parse_dat(args.dat)
        # mame-curator-1118: one pass over the listxml, not two.
        listxml = parse_listxml(args.listxml)
        bios_chain = listxml.bios_chain
        chd_required = listxml.disks
    except ParserError as exc:
        err_console.print(f"[red]error:[/red] failed to load inputs: {escape(str(exc))}")
        return 1
    except OSError as exc:
        # FP05 B9: mirror DS01 C6 / FP05 B8 into _cmd_copy. Defense-in-depth
        # against bare OSError surfacing from `--dat` / `--listxml` paths
        # that point at directories or unreadable files. The parsers wrap
        # most OSError cases, but the TOCTOU between `.exists()` and read
        # can still surface a bare exception.
        err_console.print(f"[red]error:[/red] cannot read input: {escape(str(exc))}")
        return 1

    winners = _read_winners(args.filter_report, err_console)
    if winners is None:
        return 1
    absent = [short for short in winners if short not in machines]
    if absent:
        # mame-curator-1227: such a game would be copied with no playlist entry.
        named = ", ".join(map(repr, absent[:_SHOWN_MISSING]))
        more = f" and {len(absent) - _SHOWN_MISSING} more" if len(absent) > _SHOWN_MISSING else ""
        err_console.print(
            f"[red]error:[/red] filter report {shown_path(args.filter_report)} names games "
            f"the DAT does not hold: {escape(named)}{more}. Was it made from another DAT?"
        )
        return 1
    plan = CopyPlan(
        winners=winners,
        machines={short: machines[short] for short in winners},
        bios_chain=bios_chain,
        chd_required=chd_required,
        source_dir=args.source,
        dest_dir=args.dest,
        conflict_strategy=ConflictStrategy(args.conflict.upper()),
        delete_existing_zips=args.delete_existing_zips,
        dry_run=args.dry_run,
    )

    console.print(data_dir_line)
    controller = CopyController()
    try:
        with cancel_on_ctrl_c(controller):
            report = run_copy(plan, controller=controller, data_dir=data_dir)
    except KeyboardInterrupt:  # the second Ctrl-C
        err_console.print("[red]error:[/red] copy stopped at once, part-way")
        return 130
    except CopyError as exc:
        err_console.print(f"[red]error:[/red] copy failed: {escape(str(exc))}")
        return 1

    console.print(f"  status: {report.status.value}")
    console.print(f"  winners: {report.plan_summary.winners_count}")
    console.print(f"  bios deps: {len(report.bios_included)}")
    console.print(f"  succeeded: {len(report.succeeded)}")
    console.print(f"  skipped: {len(report.skipped)}")
    console.print(f"  failed: {len(report.failed)}")
    console.print(f"  recycled: {len(report.recycled)}")
    console.print(f"  bytes copied: {report.bytes_copied}")
    if args.dry_run:
        console.print("  [yellow](dry-run — no files written)[/yellow]")
    for warning in report.warnings:
        err_console.print(f"[yellow]warning:[/yellow] {escape(warning)}")

    # FP05 B10: distinct exit codes per CopyReportStatus.
    # OK: 0 (clean run).
    # CANCELLED (SIGINT family — user-initiated stop): 130 = 128 + signal 2.
    # CANCELLED_PLAYLIST_CONFLICT (deliberate user-prompt-cancel — distinct
    #   from signal-driven, so shell scripts that special-case 130 don't
    #   mis-attribute prompt-cancels): 3.
    # PARTIAL_FAILURE / FAILED: 1 (generic runtime error, per cli/spec.md).
    if report.status is CopyReportStatus.OK:
        return 0
    if report.status is CopyReportStatus.CANCELLED:
        return 130
    if report.status is CopyReportStatus.CANCELLED_PLAYLIST_CONFLICT:
        return 3
    return 1
