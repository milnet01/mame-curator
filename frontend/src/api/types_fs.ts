/**
 * API types for the folder picker.
 * `types.ts` says how they are kept true.
 */

export interface FsEntry {
  name: string;
  path: string;
  is_dir: boolean;
  hidden: boolean;
  size: number | null;
  mtime: Date;
}

export interface FsListing {
  path: string;
  entries: FsEntry[];
  parent: string | null;
  /** Sent only when the folder held more than the server lists. */
  truncated?: boolean;
}

export interface FsPath {
  path: string;
}

export interface FsAllowedRoot {
  id: string;
  path: string;
  source: "config" | "granted";
}

export interface FsAllowedRoots {
  roots: FsAllowedRoot[];
  /** mame-curator-1175: granted roots whose folder is gone; never allowed. */
  missing: FsAllowedRoot[];
}

export interface FsDriveRoots {
  roots: string[];
}

export interface FsGrantRootRequest {
  path: string;
}

export interface FsMakeFolderRequest {
  parent: string;
  name: string;
}
