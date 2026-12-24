/** Words for the downloaded pictures' size and clear (mame-curator-1260). */
const files = (n: number) =>
  `${n.toLocaleString()} downloaded file${n === 1 ? "" : "s"}`;

export const mediaCacheStrings = {
  heading: "Downloaded pictures",
  loading: "Working out how much space they take…",
  none: "No downloaded pictures are saved on this computer.",
  usage: (n: number, size: string) =>
    `${files(n)} ${n === 1 ? "takes" : "take"} up ${size}.`,
  clear: "Delete downloaded pictures",
  clearing: "Deleting…",
  confirmTitle: "Delete the downloaded pictures?",
  confirm: (n: number, size: string, folder: string) =>
    `This deletes ${files(n)} (${size}) from ${folder}: the game pictures the app fetched from the internet, and the game information that came with them. You cannot undo this, but the app downloads each picture again when it next needs it. Your own picture folders, the pictures you chose for games, and any other files in that folder stay as they are.`,
  confirmAction: (n: number) => `Delete ${files(n)}`,
  cleared: (n: number, size: string) => `Deleted ${files(n)}, ${size} in all.`,
  failed: (n: number) =>
    `${files(n)} could not be deleted. Another program may be using ${n === 1 ? "it" : "them"}, or the app may not be allowed to delete ${n === 1 ? "it" : "them"}.`,
};
