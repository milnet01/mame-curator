/** Words of the Settings page's tabs, except Snapshots and Backup. */
export const settingsStrings = {
  pageTitle: "Settings",
  // mame-curator-1038: every change auto-saves; this confirms it did.
  saved: "Settings saved",
  /** mame-curator-1283: the Filters tab's year fields. */
  yearFields: {
    before: "Drop games before year",
    after: "Drop games after year",
    apply: (label: string) => `Apply ${label} filter`,
  },
  /** mame-curator-1283: a reorderable list's buttons and what it says. */
  reorder: {
    up: (item: string) => `Move ${item} up`,
    down: (item: string) => `Move ${item} down`,
    moved: (item: string, position: number, total: number) =>
      `Moved ${item} to position ${position} of ${total}.`,
  },
  /** A list of removable words, such as the genres to drop. */
  chips: {
    removeAria: (item: string, list: string) => `Remove ${item} from ${list}`,
    removed: (item: string, list: string) => `Removed ${item} from ${list}.`,
  },
  sections: {
    paths: "Paths",
    filters: "Filters",
    picker: "Picker",
    ui: "Interface",
    updates: "Updates",
    media: "Media",
    snapshots: "Snapshots",
    backup: "Backup & restore",
    about: "About",
  },
  about: {
    disclaimer:
      "MAME Curator does not include, distribute or host any ROM files, and we do not condone piracy. Only use ROMs you have the right to use; the law differs from country to country, so check yours. Game names and art belong to their owners. MAME Curator is not made by, affiliated with or endorsed by the MAME team or any game maker.",
    support: "Support this project on GitHub Sponsors",
    version: (v: string) => `Version ${v}`,
    license: "Released under the MIT License.",
  },
  filterLabels: {
    drop_bios_devices_mechanical: "Drop BIOS / device / mechanical",
    drop_japanese_only_text: "Drop Japanese-only text games",
    drop_preliminary_emulation: "Drop preliminary emulation",
    drop_chd_required: "Drop CHD-required games",
    drop_mature: "Drop mature content",
    drop_multigame: "Hide compilations (several games on one board)",
  },
  /** mame-curator-1217: the languages to keep; none chosen keeps all. */
  keepLanguages: {
    label: "Languages you can read",
    help: "Only games with text in a chosen language are kept. None chosen keeps every language. Games with no language listed are always kept.",
  },
  /** FP12 § A — chip-list field labels (filters tab). */
  filterChipLists: {
    drop_categories: "Drop categories",
    drop_genres: "Drop genres",
    drop_publishers: "Drop publishers",
    drop_developers: "Drop developers",
  },
  filterChipPlaceholders: {
    drop_categories: "Add category…",
    drop_genres: "Add genre…",
    drop_publishers: "Add publisher…",
    drop_developers: "Add developer…",
  },
  pickerLabels: {
    prefer_parent_over_clone: "Prefer parent over clone",
    prefer_good_driver: "Prefer good driver",
    region_priority: "Region priority",
  },
  /** FP12 § B — drag-reorder list (region_priority) helper copy. */
  regionPriorityHelp:
    "Order matters: when multiple region variants exist, the one nearest the top wins.",
  /** FP12 § A — chip-list field labels (picker tab). */
  pickerChipLists: {
    preferred_genres: "Preferred genres",
    preferred_publishers: "Preferred publishers",
    preferred_developers: "Preferred developers",
  },
  pickerChipPlaceholders: {
    preferred_genres: "Add genre…",
    preferred_publishers: "Add publisher…",
    preferred_developers: "Add developer…",
  },
  uiLabels: {
    show_alternatives_indicator: "Show alternatives indicator",
    default_sort: "Default sort order",
    cards_per_row_hint: "Cards per row",
    cart_clear_on_copy: "Clear cart after copy",
    cart_clear_on_copy_options: {
      always: "Always",
      on_success: "On success only",
      never: "Never",
    },
  },
  /** FP12 § D — `default_sort` dropdown options (UI tab). */
  defaultSortOptions: {
    name: "By name",
    year: "By year",
    manufacturer: "By manufacturer",
    rating: "By rating",
  },
  /** P07 § C — `cards_per_row_hint` dropdown options (UI tab). */
  cardsPerRowOptions: {
    auto: "Automatic",
    "4": "4 columns",
    "5": "5 columns",
    "6": "6 columns",
    "8": "8 columns",
  },
  updatesLabels: {
    check_on_startup: "Check for app updates on startup",
    channel: "Update channel",
  },
  /** mame-curator-1010 — the Updates tab's actions and results. */
  updates: {
    checkNow: "Check now",
    checking: "Checking…",
    notChecked: "Not checked yet.",
    checkFailed: "The update check did not finish. Try again.",
    previewing: "Previewing…",
    rollingBack: "Rolling back…",
    whatsNew: "What's new",
    whatsNewTitle: (version: string) => `What's new in ${version}`,
    applyGit: "Update",
    applyBundle: "Download update",
    applying: "Working…",
    packageLink: "Open the release page",
    rollback: "Roll back",
    rollbackConfirmTitle: "Roll back to the previous version?",
    rollbackConfirmBody:
      "MAME Curator's code goes back to the version you had before the last update. Your settings and notes stay as they are. You can update again afterwards.",
    rollbackConfirmAction: "Roll back to the previous version",
    restartPending:
      "Restart MAME Curator to finish the update: close it, then start it again with run.sh (run.bat on Windows).",
    rolledBack:
      "The update failed, so MAME Curator went back to the version you had.",
    syncFailed:
      "Its libraries could not be put back yet; the next start with run.sh repairs them.",
    downloaded: (path: string) =>
      `Downloaded to ${path}. Close this window, then open the new file.`,
    iniTitle: "Reference INI files",
    iniBlurb:
      "Download the latest INI lists and see which games they would add to or remove from your library. Nothing changes until you apply.",
    iniPreview: "Preview",
    iniApply: "Apply",
    iniUpToDate: "The INI files are already up to date.",
    iniChanged: (files: string) => `Changed: ${files}.`,
    iniAdded: (n: number) => `Games that would join the library (${n})`,
    iniRemoved: (n: number) => `Games that would leave the library (${n})`,
    iniFailed: (name: string) =>
      `${name} could not be downloaded. Get it by hand:`,
    iniApplied: "INI files updated. The library now uses them.",
    startupToast: (version: string) => `Update available: ${version}`,
    startupToastAction: "View",
  },
  /** FP12 § E — `updates.channel` dropdown options. */
  updateChannelOptions: {
    stable: "Stable",
    dev: "Dev",
  },
  pathRowLabels: {
    sourceRoms: "Source ROMs",
    destination: "Destination",
    dat: "DAT",
    retroarchPlaylist: "RetroArch playlist",
    /** FP29 — paired Launch-button gate (FP19 + FP22-B). Empty input
        round-trips to ``null`` so the backend ``str | None`` schema
        stays clean. */
    retroarchExecutable: "RetroArch executable",
    retroarchCore: "RetroArch core",
    /** mame-curator-1254 — the Library's listxml banner sends users here. */
    listxml: "MAME listxml file",
  },
  /** mame-curator-1262: the MAME version the listxml header names. */
  listxmlBuild: (build: string) => `Written by MAME ${build}.`,
  /** FP12 § H — DAT swap is destructive (replaces the entire library). */
  datSwapConfirmTitle: "Swap DAT?",
  datSwapConfirm:
    "Switching the DAT replaces every machine in the library. Existing sessions, overrides, and notes that reference removed games stay on disk but are unreachable until you swap back.",
  datSwapActionLabel: (path: string) => `Swap DAT to ${path}`,
  pathNeeded: "This can't be left empty. The old value is back.",
  mediaCacheLabel: "Media cache directory",
  mediaCacheBrowseLabel: "Browse for media cache directory",
  // mame-curator-1081 — progettoSnaps pack folder (the source reads <dir>/snap).
  mediaSnapsLabel: "Snapshot pack folder",
  mediaSnapsHelp:
    "Where the progettoSnaps snapshot pack lives. `refresh-snaps` downloads here and the viewer reads it from the same place (images under <folder>/snap).",
  mediaSnapsBrowseLabel: "Browse for snapshot pack folder",
  // mame-curator-1126 — artwork another tool already scraped.
  mediaEsdeLabel: "ES-DE media folder",
  mediaEsdeHelp:
    "Optional. ES-DE's downloaded_media folder for your MAME system, e.g. …/ES-DE/downloaded_media/mame. Its covers, title screens and screenshots are used first.",
  mediaEsdeBrowseLabel: "Browse for ES-DE media folder",
  mediaRetroarchLabel: "RetroArch thumbnails folder",
  mediaRetroarchHelp:
    "Optional. RetroArch's thumbnails folder for your MAME playlist, e.g. …/retroarch/thumbnails/MAME.",
  mediaRetroarchBrowseLabel: "Browse for RetroArch thumbnails folder",
  // P10 chunk 10 — Media source readiness list + key/pack modals.
  mediaSources: {
    sectionLabel: "Art sources (priority order)",
    sectionHelp:
      "Sources are tried top-to-bottom; the first with an image wins. Use the arrows to reorder.",
    reorderAriaLabel: "Art source priority",
    statusActive: "Active",
    statusDisabled: "Disabled",
    configureButton: "Configure…",
    downloadPackButton: "Download pack…",
    // mame-curator-1084 — per-source on/off toggle + the "available (off)" list.
    toggleAriaLabel: (name: string) => `Toggle ${name} art source`,
    lockedHint: "always on",
    unconfiguredLabel: "Available sources (off)",
    unconfiguredHelp: "Turn one on to add it to the fallback chain above.",
  },
  mediaKeyModal: {
    title: "Configure MobyGames API key",
    // mame-curator-1079: the key is the user's, under their MobyGames plan.
    body: "Paste your MobyGames API key. It is saved to data/secrets/mobygames.key (owner-only, mode 0600) and never written to config.yaml. The key is your own: MobyGames' terms for your plan apply to how it is used (the Hobbyist plan is for non-commercial use).",
    inputLabel: "API key",
    save: "Save",
    cancel: "Cancel",
    error: "Could not save the key — check it and try again.",
  },
  mediaPackModal: {
    title: "Download the progettoSnaps snapshot pack",
    body: "The snapshot pack is large (~500 MB). Run this command in a terminal, then reopen this tab:",
    command: "mame-curator refresh-snaps",
    copyButton: "Copy command",
    copied: "Copied!",
    copyFailed: "Copy failed — select the command above and copy it.",
    close: "Close",
  },
  banners: {
    // R35 & R36 banners. The update actions sit beside the banner in the
    // Updates tab (mame-curator-1010), so the banner names versions only.
    setupReady: "Configuration looks ready.",
    setupIncomplete:
      "Some paths or reference files are missing — open the Paths section to fix.",
    updateAvailable: (current: string, latest: string) =>
      `Update available: ${current} → ${latest}.`,
    updateCurrent: (version: string) =>
      `You're on the latest version (${version}).`,
    // The check found no latest version (latest_version is null), so the
    // banner must not claim this is the latest.
    updateUnknown: (version: string, error: string | null) =>
      `You're on version ${version}. The update check did not finish${error ? `: ${error}` : ""}.`,
    restartRequired:
      "Some settings changed. Close MAME Curator and open it again for them to take effect.",
    // mame-curator-1145 §4.3: restart_required while setup mode is still on.
    gamesNotLoaded:
      "Your games are not loaded yet, because a file could not be read. Check your game list under Paths.",
    /** FP16 § C — per-INI status line under the setup banner. */
    iniStatusLine: (
      present: number,
      required: number,
      missing: readonly string[],
    ) =>
      missing.length === 0
        ? `Reference files: ${present} of ${required} ready.`
        : `Reference files: ${present} of ${required} ready. Missing or could not be read: ${missing.join(", ")}. Get them on the Updates tab.`,
    /** FP22-C — RetroArch readiness line under the setup banner. */
    retroarchConfigured: "RetroArch: configured.",
    retroarchNotConfigured:
      "RetroArch: not configured — set paths.retroarch and paths.retroarch_core in the Paths tab to enable launching.",
  },
  loadError: "Could not load your settings.",
};
