/** Words around and between the pages: menus, buttons, loading and labels. */
export const shellStrings = {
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
  /** The browser tab and window name, one per page. */
  pageTitle: {
    of: (page: string) => `${page} - MAME Curator`,
    fix: "Change a game",
  },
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
    // No brackets: a voice user says the number they see, and a checker skips
    // words in brackets.
    cart: (n: number) => `Cart: ${n}`,
    more: "More",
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
};
