/** Words of the folder and file picker, and of the folders the app may use. */
export const folderPickerStrings = {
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
};
