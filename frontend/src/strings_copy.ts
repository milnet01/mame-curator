/** Words of the copy window. */
export const copyStrings = {
  dryRunTitle: "Dry-run preview",
  dryRunHint: "No files are written. Review the diff and confirm to copy.",
  /** Each follows a count: "4 already there". */
  dryRunSections: {
    new: "new",
    alreadyCopied: "already there",
    missingSource: "missing from your ROM folder",
    notInPlaylist: "not in your game list",
    biosIncluded: "BIOS included",
  },
  /** AT-only label on the progress indicator. */
  progressAriaLabel: "Copy progress",
  modalTitle: "Copy in progress",
  pause: "Pause",
  resume: "Resume",
  abort: "Cancel",
  abortTitle: "Stop the copy?",
  abortConfirm: (recyclable: boolean) =>
    recyclable
      ? "The files already copied can be kept, or moved to the recycle bin."
      : "Nothing has been copied yet.",
  /** The abort prompt's way out: it means carry on, so never "Cancel". */
  keepCopying: "Keep copying",
  /** Shown instead of the keep and recycle choices when nothing is copied. */
  abortNothingCopied: "Stop copying",
  abortKeepFiles: "Keep files",
  abortRecycleFiles: "Move to recycle bin",
  /** A copy that crashed: job_aborted with any reason but CANCELLED. */
  failed:
    "Something went wrong and the copy stopped before it finished. Some games may not have been copied, or may be missing from your game list.",
  failedDetail: (reason: string) => `What went wrong: ${reason}`,
  /** The status stream closed for good, so the outcome is not known. */
  lost: "This page can no longer see the copy, so it cannot say how far it got. The copy may still be running.",
  reconnecting: "The connection to the copy has dropped. Trying to reconnect…",
  /** The check for a copy already running failed; it is made again. */
  checkFailed:
    "MAME Curator could not check whether a copy is still running. It will keep checking, and show the copy here if there is one.",
  pauseFailed: "The copy could not be paused. It may still be running.",
  resumeFailed: "The copy could not be resumed. It may still be paused.",
  abortFailed: "The copy could not be stopped. It may still be running.",
  stateLine: (label: string) => `State: ${label}`,
  /** Above the warnings a copy ended with, and below them if some are left out. */
  endWarningsLead: "The copy also reported:",
  endWarningsMore: (n: number) => `And ${n.toLocaleString()} more.`,
  /** mame-curator-1110 — one BIOS-resolution warning from the copy job. */
  biosWarning: (name: string, kind: string) =>
    kind === "missing_from_listxml"
      ? `${name}: not in MAME's records, so its BIOS can't be worked out`
      : `${name}: ${kind}`,
  /** mame-curator-1294 — the same for many games, as one line. */
  biosUnknownFor: (n: number) =>
    `${n.toLocaleString()} games are not in MAME's records, so the BIOS files they need can't be worked out.`,
  /** job_finished's bios_missing: skipped, so the job can still end OK. */
  biosMissing: (n: number) =>
    `${n.toLocaleString()} BIOS file${n === 1 ? " these games need was" : "s these games need were"} not in your ROM folder, so some games may not run.`,
  /** job_finished's games_missing: skipped, so the job can still end OK. */
  gamesMissing: (n: number) =>
    `${n.toLocaleString()} game${n === 1 ? " was" : "s were"} not in your ROM folder, so ${n === 1 ? "it was" : "they were"} not copied.`,
  /** mame-curator-1103 — shown until the server reports the job's total. */
  preparing: "Preparing copy…",
  progressLine: (done: number, total: number, currentFile: string) =>
    `${done.toLocaleString()} / ${total.toLocaleString()} — ${currentFile}`,
  sessionState: {
    running: "Copying",
    paused: "Paused",
    terminating: "Stopping",
    finished: "Finished",
    aborted: "Cancelled",
  },
  /** Modal-close affordance shown in terminal states. */
  done: "Done",
};
