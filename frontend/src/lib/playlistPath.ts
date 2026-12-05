import { folderOf } from "./folderOf";

/**
 * mame-curator-1145 §4.3: where a new user's playlist goes, inside the chosen
 * destination. Paths come from the server, so they carry its slash.
 */
export function playlistIn(dest: string, name = "mame.lpl"): string {
  const slash = dest.includes("\\") && !dest.includes("/") ? "\\" : "/";
  return `${dest}${dest.endsWith(slash) ? "" : slash}${name}`;
}

/**
 * mame-curator-1288: where the playlist goes when the destination moves. It
 * follows the games, keeping its name, only when it sat directly in the old
 * destination; a playlist placed elsewhere, as in RetroArch's own folder,
 * stays put.
 */
export function playlistAfterMove(
  playlist: string,
  oldDest: string,
  newDest: string,
): string {
  if (folderOf(playlist) !== oldDest) return playlist;
  const name = playlist.slice(oldDest.length).replace(/^[\\/]/, "");
  return playlistIn(newDest, name);
}
