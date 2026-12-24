/**
 * API types for the setup check, updates and Help.
 * `types.ts` says how they are kept true.
 */

export interface SetupPathStatus {
  path: string;
  exists: boolean;
  readable: boolean;
  writable: boolean;
  dat_parses: boolean | null;
}

export interface SetupPaths {
  source_roms: SetupPathStatus;
  source_dat: SetupPathStatus;
  dest_roms: SetupPathStatus;
}

export interface SetupReferenceStatus {
  path: string;
  exists: boolean;
  /** The app holds the file's data, though the file may have moved since. */
  loaded: boolean;
}

export interface SetupReferenceFiles {
  catver: SetupReferenceStatus;
  languages: SetupReferenceStatus;
  bestgames: SetupReferenceStatus;
  mature: SetupReferenceStatus;
  series: SetupReferenceStatus;
  listxml: SetupReferenceStatus;
}

/** mame-curator-1208: does a file start as a game list? */
export interface DatCheck {
  path: string;
  parses: boolean;
}

export interface SetupCheck {
  config_present: boolean;
  paths: SetupPaths;
  reference_files: SetupReferenceFiles;
  cloneof_map_size: number;
  listxml_build: string | null;
  retroarch_configured: boolean;
  /** mame-curator-1095: the DAT could not be read at startup. */
  setup_required: boolean;
  /** The running backend's version, shown on Settings → About. */
  app_version: string;
}

/** mame-curator-1010 §4.2 — the version check's answer. */
export interface AppUpdateInfo {
  current_version: string;
  latest_version: string | null;
  update_available: boolean;
  install_kind: "git" | "bundle" | "package";
  can_apply: boolean;
  notes_html: string | null;
  release_url: string | null;
  check_error: string | null;
  restart_pending: boolean;
  rollback_available: boolean;
}

/** mame-curator-1010 §4.6 — what a staged INI refresh would change. */
export interface IniPreview {
  changed_files: string[];
  /** [INI name, manual-download URL] for each file that failed. */
  failed: [string, string][];
  winners_added: string[];
  winners_removed: string[];
}

/** mame-curator-1010 §4.3 — what apply and rollback did. */
export interface UpdateApplyResult {
  install_kind: "git" | "bundle";
  from_version: string;
  to_version: string;
  rolled_back: boolean;
  sync_failed: boolean;
  restart_required: boolean;
  snapshot_id: string | null;
  downloaded_path: string | null;
  output: string | null;
}

export interface UpdatesCheck {
  app: AppUpdateInfo;
  ini: unknown[];
}

export interface HelpTopic {
  slug: string;
  title: string;
}

export interface HelpIndex {
  topics: HelpTopic[];
}

export interface HelpContent {
  slug: string;
  title: string;
  html: string;
}
