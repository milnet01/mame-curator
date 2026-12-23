/** Words for importing, trying on and deleting themes (mame-curator-1292). */
export const themeStrings = {
  heading: "Theme",
  blurb:
    "Choose the app's colours, or make your own: save a starter file, change its colours in a text editor, then import it.",
  import: "Import a theme",
  starter: "Save a starter file",
  help: "How to make your own theme",
  yourThemes: "Your themes",
  tooBig: "That file is too big for a theme. The limit is 16 KiB.",
  unreadable:
    "That file could not be read. Check it is still there, then try again.",
  loadFailed: "Your themes could not be loaded.",
  delete: (name: string) => `Delete theme ${name}`,
  deleteShort: "Delete",
  confirmDeleteTitle: "Delete this theme?",
  confirmDelete: (name: string) =>
    `"${name}" will be removed from the app. If you are using it, the app goes back to its built-in Dark or Light theme.`,
  deleteFailed: (name: string, why: string) =>
    `"${name}" could not be deleted. ${why}`,
  saveFailed: (name: string, why: string) =>
    `"${name}" could not be saved. ${why}`,
  gone: (name: string) => `"${name}" has been deleted, so it cannot be kept.`,
  chooseFailed: (name: string, why: string) =>
    `The app could not switch to "${name}". It is still in Your themes. ${why}`,
  putBackFailed: (why: string) =>
    `Your earlier theme could not be put back. ${why}`,
  close: "Close",
  preview: {
    title: (name: string) => `Trying on "${name}"`,
    about: (seconds: number) =>
      `Your earlier theme comes back in ${seconds} seconds unless you keep this one.`,
    replaces: (name: string) =>
      `Keeping it replaces the theme you already have called "${name}".`,
    hardToRead: "Some text may be hard to read:",
    warning: (text: string, on: string, ratio: number) =>
      `${text} on ${on}: ${ratio.toFixed(1)}, aim for 4.5`,
    secondsLeft: (n: number) =>
      n === 1 ? "1 second left" : `${n} seconds left`,
    lastCall: (n: number) => `${n} seconds left.`,
    extended: (n: number) => `You have ${n} seconds again.`,
    saving: "Saving…",
    keep: "Keep this theme",
    goBack: "Go back",
    moreTime: "More time",
  },
};
