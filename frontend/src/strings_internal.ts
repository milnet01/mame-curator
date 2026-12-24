/**
 * User-facing string catalogue.
 *
 * Holds every visible label, message, banner, error description and
 * action button copy, except the guide's text, which lives in
 * `strings_guide.ts` and `strings_guide_settings.ts`. Section-keyed so a
 * future i18n migration is `import strings from './strings.<lang>'` and a
 * single locale switch — P06 ships English only (per spec § "Out of scope").
 *
 * `errors.byCode` maps the `ApiError.code` values rendered by
 * `mame_curator.api.errors` to friendly UX strings. Unknown codes fall
 * back to `detail` (the server's prose) per spec § "Error envelope
 * handling".
 */

// FP24-GG: hoisted from FeaturedTilesRow.tsx so the strings catalogue
// can name the type and the row component can import it back as the
// single source of truth (no inline-cast duplication).
export interface FeaturedTileQuery {
  publisher?: string;
  developer?: string;
  genre?: string;
  yearFrom?: number;
  yearTo?: number;
}

export interface FeaturedTile {
  id: string;
  title: string;
  description: string;
  query: FeaturedTileQuery;
}

/** The cart bar's count of games. */
const cartSummary = (n: number) =>
  `${n.toLocaleString()} game${n === 1 ? "" : "s"}`;

export const strings = {
  app: {
    name: "MAME Curator",
    tagline: "Curate, copy, and verify your MAME library.",
  },

  /** Layout option labels (LayoutSwitcher dropdown). */
  layouts: {
    masonry: "Masonry",
    list: "List",
    covers: "Covers",
  },

  /** Theme palette labels (ThemeSwitcher dropdown). Keys mirror `ThemeName`. */
  themes: {
    dark: "Dark",
    light: "Light",
    double_dragon: "Double Dragon",
    pacman: "Pac-Man",
    sf2: "SF2",
    neogeo: "Neo Geo",
  },

  common: {
    cancel: "Cancel",
    /** Shown after a link that opens a new tab, on screen and to screen readers. */
    opensInNewTab: "(opens in a new tab)",
    save: "Save",
    retry: "Try again",
    /** A page whose file failed to load: Try again cannot fetch it, a reload can. */
    reloadPage: "Reload the page",
    // FP25-H: in-flight label for the Retry button while LibraryErrorPanel's
    // refetch is running — gates double-clicks and gives a visible signal.
    retrying: "Retrying…",
    /** The way forward from a page that could not load. */
    loadFailedHint: "Check that the app is still running, then try again.",
    tryAgain: "Please try again.",
  },

  // DS02 B1 — route-level Suspense / data-fetch loading labels. Until
  // DS02 these strings were hardcoded JSX text inside App.tsx; the
  // catalogue is the only acceptable source per design § "Strings".
  loading: {
    sessions: "Loading sessions…",
    activity: "Loading activity…",
    stats: "Loading stats…",
    help: "Loading help…",
    settings: "Loading settings…",
    /** mame-curator-1102 — grid placeholder while /api/games has no data yet. */
    library: "Loading games…",
    generic: "Loading…",
  },

  // DS02 Cluster C — a11y labels for landmarks + skip-link. Kept in
  // a dedicated namespace so the audit can grep `strings.a11y.` and
  // know it's screen-reader-only copy; visual labels live in `nav` /
  // `library` / `help` per their domain.
  a11y: {
    skipToMain: "Skip to main content",
    mainLandmark: "Main content",
    helpTopicsLandmark: "Help topics",
    helpContentLandmark: "Help content",
    filtersLandmark: "Filters",
    cartLandmark: "Cart",
    /** The value shown on the button, after what the button is for. */
    layoutSwitcher: (layout: string) => `Layout: ${layout}`,
    themeSwitcher: (theme: string) => `Theme: ${theme}`,
  },

  nav: {
    library: "Library",
    sessions: "Sessions",
    activity: "Activity",
    stats: "Stats",
    settings: "Settings",
    help: "Help",
    commandPalette: "Go to a page or help topic",
    cart: (n: number) => `Cart (${n})`,
    more: "More",
  },

  library: {
    /** FP21-T — accessible name for the LibraryGrid composite. */
    gridLabel: "Game library grid",
    emptyTitle: "No games match your filters",
    emptyHint:
      "Try a different search, or clear your filters to see your full library.",
    resetFilters: "Reset filters",
    /** mame-curator-1294 — the empty Library while no game list has loaded. */
    setupTitle: "Setup is not finished",
    setupHint:
      "MAME Curator has not read a game list yet, so there are no games to show.",
    finishSetup: "Finish setup",
    /** FP20-I — inline error panel when the games query fails. */
    loadFailedTitle: "Could not load the game library",
    loadFailedHint:
      "The backend may be down or unreachable. Check the server, then retry.",
    placeholderFlyer: "No artwork available",
    countSummary: (n: number, gb: string, biosDeps: number) =>
      `${n.toLocaleString()} games · ${gb} · ${biosDeps} BIOS dep${biosDeps === 1 ? "" : "s"}`,
    actions: {
      dryRun: "Dry-run",
      copy: "Copy",
      /** mame-curator-1233: opens a copy window closed while it ran. */
      showCopy: "Show copy",
    },
    badges: {
      contested: "Has alternative versions",
      overridden: "Manually overridden",
      chd_missing: "CHD file missing",
      bios_missing: "BIOS dependency missing",
      has_notes: "Has user notes",
      // P14 — review-state badges (chunk 10), rendered frontend-side from
      // the cached review-state map (NOT emitted by backend `_badges()`).
      reviewed: "Reviewed",
      skipped: "Skipped",
      needsDecision: "Needs decision",
    },
    // P14 — toast copy for the optimistic mutation rollback path
    // (`useReviewState` onError).
    stateUpdateFailed: "Couldn't update review state — try again.",
    /** P14 — segmented review-state filter (chunk 11) + walkthrough chip (chunk 13). */
    reviewState: {
      legendLabel: "Review state",
      optionAll: "All",
      optionPending: "Pending",
      optionReviewed: "Reviewed",
      optionSkipped: "Skipped",
      optionNeedsDecision: "Needs decision",
    },
    progressChip: (handled: number, total: number, pct: string) =>
      `${handled.toLocaleString()} / ${total.toLocaleString()} handled · ${pct}%`,
    walkthroughToggle: "Walkthrough mode",
    walkthroughCaughtUp: "All caught up in this view.",
    featured: {
      heading: "Featured",
      tiles: [
        {
          id: "capcom-classics",
          title: "Capcom Classics",
          description: "Capcom CPS-1 / CPS-2 era arcade hits",
          query: { publisher: "Capcom", yearTo: 2000 },
        },
        {
          id: "beat-em-ups",
          title: "Beat 'em Ups",
          description: "Side-scrolling brawlers",
          query: { genre: "Platform / Fighter Scrolling" },
        },
        {
          id: "run-and-gun",
          title: "Run & Gun Shooters",
          description: "Run-and-gun shooters",
          query: { genre: "Platform / Shooter Scrolling" },
        },
        {
          id: "best-of-1992",
          title: "Best of 1992",
          description: "Arcade titles released in 1992",
          query: { yearFrom: 1992, yearTo: 1992 },
        },
        {
          id: "shmups-vertical",
          title: "SHMUPS — Vertical",
          description: "Vertical-scroll shoot-em-up classics",
          query: { genre: "Shooter / Flying Vertical" },
        },
      ] as readonly FeaturedTile[],
      countLabel: (n: number) =>
        `${n.toLocaleString()} game${n === 1 ? "" : "s"}`,
    },
    cart: {
      summaryEmpty: "Cart empty",
      summary: cartSummary,
      summaryWithSize: (n: number, size: string) =>
        `${cartSummary(n)} · ${size}`,
      addToCart: (gameName: string) => `Add ${gameName} to cart`,
      removeFromCart: (gameName: string) => `Remove ${gameName} from cart`,
      added: "✓ Added",
      add: "+Add",
      bulkAdd: (n: number) => `Add all ${n.toLocaleString()}`,
      expand: "Expand cart",
      collapse: "Collapse cart",
      clearAll: "Clear all",
      // FP24-O: AlertDialog labels for the destructive Clear-all flow.
      clearAllConfirm: {
        title: "Clear cart?",
        description: (n: number) =>
          `This removes ${n.toLocaleString()} game${n === 1 ? "" : "s"} from your cart. This cannot be undone.`,
        action: (n: number) =>
          `Remove ${n.toLocaleString()} game${n === 1 ? "" : "s"} from cart`,
      },
      validateDroppedToast: (n: number) =>
        `${n} cart item${n === 1 ? "" : "s"} removed — they're no longer in your library.`,
      variantBadge: (variantName: string) => `⇄ ${variantName}`,
      storageUnavailableToast:
        "Browser storage unavailable; cart will not persist for this session.",
      maxCartReachedToast: (max: number) =>
        `Cart full (max ${max.toLocaleString()}); some items were not added.`,
    },
    onboarding: {
      body: "Tap a game to add it to your list. Click COPY when you're done.",
      dismissAriaLabel: "Dismiss onboarding banner",
    },
    filters: {
      searchLabel: "Search",
      searchPlaceholder: "Search games…",
      yearRangeLabel: "Year range",
      onlyContested: "Only contested picks",
      onlyOverridden: "Only manual overrides",
      onlyChdMissing: "Only CHD missing",
      onlyBiosMissing: "Only BIOS missing",
      saveAsSession: "Save as session",
      sessionNameLabel: "Session name",
      /** FP15 § C — one-line explainer above the Save button.
       *  FP16: clarified that this is filter-bookmark, not per-game
       *  progress tracking, after a user reported the mental-model
       *  mismatch ("I meant I went through games A to C"). */
      sessionsExplainer:
        "Sessions are named filter bookmarks (year range + preferred genres / publishers / developers). They do not track per-game review progress.",
      /** FP17 § C — letter / genre / publisher / developer filters. */
      letterLabel: "Starting letter",
      letterAriaLabel: (l: string) =>
        l === "#"
          ? "Filter to games starting with a digit"
          : `Filter to games starting with ${l.toUpperCase()}`,
      genreLabel: "Genre",
      publisherLabel: "Publisher",
      developerLabel: "Developer",
      anyOption: "(any)",
    },
    /** FP15 § A toast on successful session save. */
    sessionSaved: (name: string) => `Saved session "${name}".`,
    /** FP16 § B toast on successful manual override. */
    overrideApplied: (game: string) => `Now using ${game}.`,
    /** mame-curator-1149: the choice took, but the reply carried warnings,
     *  which are about other saved choices. */
    overrideOldChoicesUnusable: (count: number) =>
      count === 1
        ? "Your choice is saved, but 1 older choice could not be used, because it does not match your current game list."
        : `Your choice is saved, but ${count} older choices could not be used, because they do not match your current game list.`,
    /** mame-curator-1189: the way out of that warning. */
    overrideForgetOld: (count: number) =>
      count === 1 ? "Forget this choice" : "Forget these choices",
    overrideForgotten: (count: number) =>
      count === 1 ? "The old choice is gone." : "The old choices are gone.",
    /** FP15 § B header pill copy (active + idle states). */
    activeSessionPill: (name: string) => `Session: ${name}`,
    activeSessionTitle: (name: string) =>
      `Active session "${name}". Click to manage sessions.`,
    noActiveSessionPill: "No active session",
    noActiveSessionTitle:
      "No active session — save the current filters as one to focus your library.",
    /** FP23 — Library-page banner shown when paths.listxml is unset
     *  (per ADR-0002, the picker can't collapse parent/clone groups
     *  without it, so every machine surfaces as its own card). */
    listxmlMissing: {
      title: "MAME listxml not configured",
      body: "Without a MAME listxml file, region and version variants of the same game appear as separate cards. Set the listxml file on the Paths tab of Settings to collapse them into one card per game.",
      cta: "Open Settings",
      // mame-curator-1200: the title when a file is set but gave no clone data.
      emptyParseTitle: "MAME listxml gave no clone data",
      // mame-curator-1168: also shown when the file could not be read,
      // because startup now skips a bad listxml instead of failing.
      emptyParseBody:
        "The listxml file could not be read, or it lists no clone games. Region and version variants will appear as separate cards.",
    },
    // FP24-FF: dryRunConfirmDeferred deleted — the FP23-era toast for
    // the deferred Copy wiring is no longer needed; P15's cart redesign
    // shipped the real DryRun → Copy flow via useCopySession.
  },

  alternatives: {
    drawerTitle: "Alternative versions",
    // P10 chunk 11 — Wikipedia "About" flavor text (CC-BY-SA attribution).
    wikipediaReadMore: "Read more on Wikipedia",
    wikipediaLicense: "Text from Wikipedia, CC BY-SA 4.0.",
    /** Subtitle when the family contains only the winner. */
    onlyVersionText: "This is the only version in the library.",
    /** mame-curator-1100 — subtitle while the family list is still loading. */
    loadingVersions: "Loading versions…",
    /** mame-curator-1107 — subtitle when the family list failed to load. */
    loadFailed: "Couldn't load the other versions of this game.",
    /** Subtitle when the family contains multiple versions. */
    familySummary: (n: number) =>
      `${n.toLocaleString()} version${n === 1 ? "" : "s"} in this family`,
    pickedLabel: "Currently selected",
    overrideButton: "Use this version",
    /** AT-only labels for the per-row Use button. */
    selectedAriaLabel: (description: string) =>
      `${description} — currently selected`,
    useAriaLabel: (description: string) => `Use this version: ${description}`,
    whyPickedTitle: "Why was this picked?",
    whyPickedSubtitle:
      "Each line shows a tiebreaker rule and the trait that decided.",
    whyPickedEmpty:
      "No tiebreaker chain — only one candidate survived filtering.",
    candidatesLabel: "Candidates considered:",
    /** mame-curator-1283: the "Why was this picked?" panel's own states. */
    whyPickedLoading: "Loading why this version was picked…",
    whyPickedLoadFailed: "Why this version was picked could not be loaded.",
    notesLabel: "Notes",
    notesLoading: "Loading your notes…",
    notesLoadFailed: "Your notes for this game could not be loaded.",
    notesPlaceholder: "Notes (saved automatically when you click away)…",
    flyerAlt: (description: string) => `Box art for ${description}`,
    /** mame-curator-1143 — a game with no picture. The 7 days is the
     *  server's MISS_DAYS (media/misses.py). */
    pictureMissing:
      "No picture was found for this game. The app looks again after 7 days.",
    pictureRetry: "Look for a picture again",
    pictureRetrying: "Looking for a picture…",
    pictureFound: "Found a picture.",
    pictureStillMissing:
      "Still no picture. None of the picture sources has one.",
    pictureRetryFailed: "Could not look for a picture. Try again in a moment.",
    /** FP19 — Launch button + status copy. */
    launch: "Launch in RetroArch",
    launching: "Launching…",
    launchSuccess: (name: string) => `Launched ${name}.`,
    /** FP22-B — inline hint under the disabled Launch button. Split into
     *  prefix / link-label / suffix so the link in the middle is a real
     *  <Link> component and screen readers announce a normal sentence. */
    launchConfigurePrefix: "Configure RetroArch in",
    launchConfigureLinkLabel: "Settings → Paths",
    launchConfigureSuffix: " to enable launching.",
  },

  sessions: {
    pageTitle: "Sessions",
    emptyTitle: "No saved sessions yet",
    emptyHint:
      "Save the current filter set as a named session to switch between focuses.",
    activeBadge: "Active",
    actions: {
      newSession: "New session",
      activate: "Activate",
      deactivate: "Deactivate",
      rename: "Rename",
      delete: "Delete",
      activateAriaLabel: (name: string) => `Activate ${name}`,
      deleteAriaLabel: (name: string) => `Delete ${name}`,
    },
    metaLabels: {
      genres: "Genres",
      publishers: "Publishers",
      developers: "Developers",
      years: "Years",
    },
    metaJoiner: " · ",
    /** mame-curator-1283: a null end sets no limit on that side. */
    yearRange: (from: number | null, to: number | null) =>
      from === null
        ? `up to ${to}`
        : to === null
          ? `${from} onwards`
          : `${from}–${to}`,
    confirmDelete: {
      title: "Delete saved session",
      description: (name: string) =>
        `Permanently remove the saved session "${name}". This cannot be undone.`,
    },
    newSessionHint:
      'To create a session, configure filters in the library and click "Save as session".',
    loadError: "Could not load sessions.",
    activateFailed: (name: string) => `"${name}" could not be activated.`,
    deactivateFailed: "The session could not be deactivated.",
    deleteFailed: (name: string) => `"${name}" could not be deleted.`,
  },

  activity: {
    pageTitle: "Activity",
    emptyTitle: "No activity yet",
    emptyHint: "Run a copy to see events here.",
    loadError: "Could not load activity.",
    /** mame-curator-1233: a ?page= past the end of the list. */
    pastEnd: (page: number, last: number) =>
      `There is no page ${page}. The last page is ${last}.`,
    goToLastPage: "Go to the last page",
    /** mame-curator-1199: which games a copy skipped or failed. */
    copyNames: {
      show: "Show which",
      skipped: "Skipped",
      failed: "Not copied",
      bios: (name: string) => `${name} (BIOS)`,
      unavailable: "The names are not available for this copy.",
      reason: {
        SUCCEEDED: "copied",
        SKIPPED_IDEMPOTENT: "already copied",
        SKIPPED_MISSING_SOURCE: "not in your ROM folder",
        SKIPPED_EXISTING_VERSION: "another version is already there",
        FAILED: "could not be copied",
      },
    },
    pagination: {
      next: "Next",
      prev: "Previous",
      page: (p: number, total: number) => `Page ${p} of ${total}`,
    },
  },

  stats: {
    pageTitle: "Stats",
    sections: {
      genre: "By genre",
      decade: "By decade",
      publisher: "Top publishers",
      driverStatus: "Driver status",
    },
    totalSize: (gb: string) => `Total library size: ${gb}`,
    loadError: "Could not load stats.",
    noData: "No data yet.",
  },

  settings: {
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
    backupBlurb:
      "Configuration snapshots can be restored from disk. Restore confirmation surfaces a destructive-action dialog.",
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
    snapshotRestoreConfirm: (count: number) =>
      `Restore ${count} configuration file${count === 1 ? "" : "s"} from this snapshot? Current settings will be replaced.`,
    /** FP12 § I — Snapshots tab copy. */
    snapshotsTitle: "Saved snapshots",
    snapshotsLoading: "Loading snapshots…",
    loadError: "Could not load your settings.",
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
    /** FP12 § G — `<FsBrowser>` modal copy. */
    fsBrowserTitle: "Choose a folder",
    fsBrowserTitleFile: "Choose a file",
    fsBrowserDescription:
      "Open folders until you reach the one you want, then choose Use this folder.",
    fsBrowserDescriptionFile:
      "Open folders until you find the file, then press it.",
    fsBrowserHome: "Home",
    fsBrowserUp: "Up",
    fsBrowserUpAtTop: "Already at the top.",
    fsBrowserBrowse: "Browse…",
    fsBrowserUseDirectory: "Use this folder",
    fsBrowserLoading: "Loading…",
    fsBrowserListError: "This folder could not be opened.",
    fsBrowserHomeError:
      "Your home folder could not be found. Choose a drive to carry on.",
    fsBrowserEmpty: "No files or folders here.",
    fsBrowserNoFolders: "No folders here.",
    fsBrowserOnlyFiles:
      "This folder holds only files, so there are no folders to open. You can still use it.",
    fsBrowserDirTag: "folder",
    fsBrowserTruncated:
      "This folder is too big to show everything, so some items are not listed.",
    /** mame-curator-1175 — the drives and folders granted in the picker. */
    allowedTitle: "Drives and folders the app may use",
    allowedHint:
      "You allowed these in the folder picker. Remove one to take that back.",
    allowedNone:
      "None yet. When you allow a drive or folder in the folder picker, it shows here.",
    allowedMissing: "Not there now",
    allowedLoading: "Loading the list…",
    allowedRemove: "Remove",
    allowedRemoveAria: (path: string) => `Remove ${path}`,
    allowedRemoveTitle: "Stop the app using this?",
    allowedRemoveConfirm: (path: string) =>
      `MAME Curator will no longer look in ${path}. If you need it again, the folder picker will ask you.`,
    /** mame-curator-1169 — make a folder from the picker. */
    fsNewFolder: "New folder",
    fsNewFolderName: "Name of the new folder",
    fsNewFolderMake: "Make folder",
    fsNewFolderExists:
      "Something with that name is already here. Try another name.",
    fsNewFolderFailed:
      "That folder could not be made here. Try a name without / or \\ that does not end in a dot.",
    /** FP13 § D4 — accessible name for the per-row Browse button. */
    fsBrowseAriaLabel: (target: string) => `Browse for ${target}`,
    fsGrantTitle: "Allow MAME Curator to look here?",
    /** mame-curator-1170: says how wide the grant is, and that it is kept. */
    fsGrantConfirm: (path: string, kind: "drive" | "folder") =>
      kind === "drive"
        ? `MAME Curator cannot look on the drive ${path} yet. If you allow it, the app can see this drive only, not the rest of your computer. The app remembers this, so it will not ask again.`
        : `MAME Curator cannot look in ${path} yet. If you allow it, the app can see this folder and the folders inside it, and nothing else. The app remembers this, so it will not ask again.`,
    fsGrantActionLabel: (path: string) => `Allow ${path}`,
  },

  copy: {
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
    reconnecting:
      "The connection to the copy has dropped. Trying to reconnect…",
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
  },

  help: {
    pageTitle: "Help",
    emptyTitle: "No help topics available",
    emptyHint: "No help pages were found in the docs/help folder.",
    loadingTopic: "Loading topic…",
    loadError: "Could not load help topics.",
    topicLoadError: "Could not load this help page.",
  },

  cmdK: {
    placeholder: "Type a page or help topic…",
    goTo: {
      library: "Go to Library",
      sessions: "Go to Sessions",
      activity: "Go to Activity",
      stats: "Go to Stats",
      settings: "Go to Settings",
      help: "Go to Help",
    },
    shortcutMac: "⌘K",
    shortcutOther: "Ctrl+K",
    sections: {
      // FP27 A5: dropped 'games' + 'settings'. Zero production
      // producers ever populated those sections; only test fixtures
      // did. See docs/specs/FP27-zombie-features-data-integrity.md § A5.
      actions: "Actions",
      help: "Help topics",
    },
    emptyHint: "No matches.",
  },

  destructive: {
    // Concrete labels per design §8 / spec § ConfirmationDialog rule.
    deleteSession: (name: string) => `Delete session "${name}"`,
    revokeRoot: (path: string) => `Stop using ${path}`,
  },

  errors: {
    /** Friendly headline for a generic toast when no specific copy applies. */
    genericTitle: "Something went wrong",
    networkTitle: "Connection problem",
    networkBody:
      "The backend did not respond. Make sure `mame-curator serve` is running.",
    /** DS02 E1: fallback shown when the alternatives drawer's render tree throws. */
    alternativesFailed: "Alternatives unavailable",
    /** DS02 E2: fallback shown when the copy modal's render tree throws. */
    copyModalFailed: "Copy options unavailable",
    /** A path the server refused, by `FieldError.loc`. */
    rejectedPath: {
      "paths.source_roms": "Your ROM folder could not be found.",
      "paths.source_dat": "Your MAME DAT file could not be found.",
      "paths.dest_roms": "The folder to copy to could not be found.",
      "paths.retroarch_playlist":
        "The folder for your RetroArch playlist could not be found.",
      "paths.retroarch": "RetroArch could not be found, or cannot be run.",
      "paths.retroarch_core": "The RetroArch core could not be found.",
    },
    /** Map of `ApiError.code` → friendly message. Unmapped codes fall back to `detail`.
     *
     * Keys MUST exist as `code = "..."` ClassVar values in
     * `mame_curator.api.errors`, or as an `UpdateError` code the update
     * routes raise (mame-curator-1010), except the `response_*` ones,
     * which `api/client.ts` makes itself. The
     * client's `network` code is not here: `apiErrorToast.ts` words it from
     * `networkTitle` / `networkBody` (FP11 § B1: prior versions carried
     * dead codes that no backend handler issued — `parent_not_found`,
     * `winner_must_be_in_family`, `path_outside_allowed_roots` were
     * spec-aspirational). NOTE (FP33 L3): the `tools/check_error_codes_sync.py`
     * gate this comment once promised was never built — the FP11 follow-up
     * was dropped. `strings.test.ts` only verifies these keys are *reachable*
     * (via the `errors.byCode` dynamic-access allowlist), NOT that they mirror
     * the backend `ApiException.code` set. Keep this map in sync with
     * `api/errors.py` by hand until that gate lands. */
    byCode: {
      game_not_found: "No game with that short name in the loaded DAT.",
      override_not_found: "No override registered for that parent.",
      override_rejected:
        "That version could not be used, so nothing has changed. Reload the page and try again.",
      session_name_invalid:
        "Session names must start with a letter and use only letters, numbers, hyphens, and underscores.",
      session_not_found: "No session by that name.",
      fs_sandboxed:
        "The app may not use that place yet. Choose it with Browse… and allow it when asked.",
      fs_too_wide:
        "That covers the whole disk or the system's own folders, so the app will not use it. Choose the folder that holds your files instead.",
      fs_already_covered: "That path is already inside an allowed root.",
      fs_folder_exists: "Something with that name is already there.",
      fs_path_invalid: "The supplied path is not a valid directory.",
      fs_not_found: "That path does not exist.",
      fs_root_not_found: "That allowed root is no longer registered.",
      fs_config_root_not_revocable:
        "Roots from `config.yaml` cannot be revoked here — edit the config and restart.",
      job_already_running:
        "Another copy job is already running. Wait or cancel it first.",
      job_not_found:
        "No active copy job — it may have finished or never started.",
      copy_report_corrupt:
        "The copy report on disk is unreadable. Check disk integrity.",
      activity_unreadable:
        "Your activity log could not be read. Check that you can open the file activity.jsonl in the app's data folder, then try again.",
      playlist_conflict_cancelled:
        "A playlist already exists at the destination — choose APPEND or OVERWRITE to continue.",
      playlist_unreadable:
        "The existing playlist is in an old format or damaged, so nothing was copied and it was left as it is. Move or rename that file, then copy again.",
      copy_names_unknown:
        "Nothing was copied, because these are no longer in your library:",
      copy_setup_required:
        "Your game list is not loaded yet, so nothing can be copied. Finish setting up first.",
      copy_nothing_selected: "Choose at least one game to copy.",
      snapshot_not_found: "No configuration snapshot with that ID.",
      snapshot_unusable:
        "That saved copy of your settings could not be used, so it was not restored. Your current settings are unchanged. Try a different one.",
      theme_invalid: "That theme file could not be used. Nothing was changed.",
      theme_not_found: "That theme is no longer saved.",
      help_topic_not_found: "That help topic is unavailable.",
      media_kind_invalid: "That media kind is not supported.",
      media_cache_unreadable:
        "The folder that holds downloaded pictures could not be read. Nothing was deleted. Check that its drive is connected and that you are allowed to open it.",
      media_source_unknown:
        "That media source does not accept a configuration key.",
      media_upstream_not_found:
        "The requested media is not in the libretro library.",
      // FP21-J / FP22-D: typed launch_game errors lifted out of bare HTTPException.
      retroarch_not_configured:
        "RetroArch is not configured. Set paths.retroarch and paths.retroarch_core under Settings → Paths.",
      // mame-curator-1010: codes carried by `updates/app.py::UpdateError`,
      // raised by `api/routes/updates.py` and `updates_ini.py`.
      update_in_progress:
        "An update is already running. Wait for it to finish.",
      update_tool_missing:
        "Updating needs git and uv on this computer's PATH, and one of them is missing.",
      update_dirty_tree:
        "Files in the MAME Curator folder were changed by hand, so it will not update over them. Commit or undo those changes first.",
      update_fetch_failed:
        "Could not reach GitHub to get the update. Check the internet connection and try again.",
      update_not_fast_forward:
        "This copy has its own changes that the release does not contain, so it cannot update automatically.",
      update_merge_refused:
        "git refused the update, usually because a file in the folder is in the way. The details name it.",
      update_git_failed:
        "git could not finish a step of the update. The details show what it said.",
      update_nothing_to_roll_back: "There is no update to roll back.",
      update_head_moved:
        "This copy has changed since the update, so rolling back would throw that away. Nothing was changed.",
      update_record_failed:
        "The update could not save the way back, so it did not start. Check that the data folder can be written to.",
      update_not_available:
        "You already have the latest version, so there is nothing to update.",
      update_no_asset:
        "This release has no download for your system. Open the release page instead.",
      update_unverifiable:
        "This release gives no checksum for its download, so it cannot be verified. Open the release page instead.",
      update_download_failed: "The download failed. Try again later.",
      update_digest_mismatch:
        "The download was damaged or changed (its checksum did not match), so it was deleted.",
      update_not_supported:
        "This install cannot update itself. Open the release page instead.",
      ini_preview_missing: "Preview the INI refresh before applying it.",
      ini_parse_failed:
        "A downloaded INI file could not be read, so nothing was changed.",
      // mame-curator-1083: the cross-site guard refused a browser request.
      cross_site_blocked:
        "Blocked a request that came from another website. Open MAME Curator from its own address (http://127.0.0.1:8080 by default) and try again.",
      rom_file_not_found:
        "The ROM file is missing on disk. Run a curated Copy first so the .zip is in your destination folder.",
      validation_error:
        "The form has invalid values. Check the highlighted fields.",
      config_invalid: "The configuration is not valid.",
      response_shape_invalid:
        "The server returned an unexpected shape. Refresh and try again.",
      response_not_json: "The server response was not JSON.",
      response_unexpected_204:
        "The server sent an empty answer. Refresh and try again.",
      internal: "The backend hit an unexpected error.",
    },
  },

  notes: {
    saving: "Saving…",
    saved: "Saved",
    saveError: "Could not save — check the connection.",
  },
};

export type StringsCatalogue = typeof strings;
