/** Words of the Library, of a game's versions, and of the notes on a game. */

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

export const libraryStrings = {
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
    /** mame-curator-1304 — games are listed, but the next lot did not load. */
    loadMoreFailed: "Could not load more games.",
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
    notesCount: (used: number, max: number) =>
      `${used.toLocaleString()} of ${max.toLocaleString()} characters`,
    notesFull: (max: number) =>
      `Notes can't be longer than ${max.toLocaleString()} characters.`,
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

  notes: {
    saving: "Saving…",
    saved: "Saved",
    saveError: "Could not save — check the connection.",
  },
};
