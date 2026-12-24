/** Words of the smaller pages: Sessions, Activity, Stats and Help. */
export const pageStrings = {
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

  help: {
    pageTitle: "Help",
    emptyTitle: "No help topics available",
    emptyHint: "No help pages were found in the docs/help folder.",
    loadingTopic: "Loading topic…",
    loadError: "Could not load help topics.",
    topicLoadError: "Could not load this help page.",
  },
};
