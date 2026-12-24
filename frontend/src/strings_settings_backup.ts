/** Words of the Settings page's Snapshots and Backup tabs. */
export const settingsBackupStrings = {
  backupBlurb:
    "Configuration snapshots can be restored from disk. Restore confirmation surfaces a destructive-action dialog.",
  snapshotRestoreConfirm: (count: number) =>
    `Restore ${count} configuration file${count === 1 ? "" : "s"} from this snapshot? Current settings will be replaced.`,
  /** FP12 § I — Snapshots tab copy. */
  snapshotsTitle: "Saved snapshots",
  snapshotsLoading: "Loading snapshots…",
  snapshotsLoadError: "Could not load snapshots.",
  /** FP20-J — generic fallback when ``restore.error`` is non-ApiError. */
  snapshotRestoreError: "Could not restore that snapshot.",
  snapshotRestoring: "Restoring your settings…",
  snapshotRestored: "Your settings have been restored.",
  snapshotsEmpty:
    "No snapshots yet — one is written automatically before each PATCH.",
  /** P14 / mame-curator-1078 — the snapshot each save writes leaves out
   * the review marks (`data/state.yaml`). The ones written before a
   * restore and before an update hold them. */
  snapshotsStateExclusionNote:
    "Your review marks are saved only in the snapshots made before an update or a restore. Restoring any other snapshot leaves your marks as they are.",
  snapshotItemFiles: (count: number) =>
    `${count} file${count === 1 ? "" : "s"}`,
  snapshotRestoreLabel: "Restore",
  snapshotRestoreConfirmTitle: "Restore configuration?",
  snapshotRestoreActionLabel: (count: number) =>
    `Restore ${count} file${count === 1 ? "" : "s"}`,
  /** FP12 § J — Backup tab copy. */
  backupTabBlurb:
    "Export a JSON bundle of every config / session / override file, or replace them all from a previously-exported bundle.",
  backupExportLabel: "Export bundle",
  backupImportLabel: "Import bundle",
  backupExportError: "Could not export configuration.",
  backupImportError: "Could not import configuration.",
  backupImporting: "Importing your settings…",
  backupImported:
    "Your settings have been imported. Your RetroArch program and core stay as they were.",
  backupImportInvalidJson: "That file is not a valid JSON bundle.",
  backupImportInvalidShape:
    "That JSON is not a configuration bundle (expected `config`, `overrides`, `sessions`, `notes` keys).",
  backupImportTooLarge:
    "That file is too large — configuration bundles should be well under 5 MB.",
  backupImportConfirmTitle: "Replace configuration?",
  backupImportConfirm: (filename: string) =>
    `Replace every configuration file with the contents of ${filename}? Current settings will be overwritten.`,
  backupImportActionLabel: (filename: string) =>
    `Replace settings from ${filename}`,
};
