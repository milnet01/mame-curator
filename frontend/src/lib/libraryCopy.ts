/**
 * The copy the Library started and has not yet settled with the cart
 * (mame-curator-1304). It outlives the page, which may be left or reloaded
 * while the copy runs, so the Library can tell its own copy from the guide's.
 */
import type { CartItem } from "@/hooks/useCart";

export interface LibraryCopy {
  jobId: string;
  /** The cart entries the copy was sent. */
  sent: CartItem[];
}

const KEY = "mame-curator:library-copy";

/** Held here when the browser refuses storage, so leaving the page still works. */
let unstored: LibraryCopy | null = null;

export function saveLibraryCopy(copy: LibraryCopy) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(copy));
    unstored = null;
  } catch {
    unstored = copy;
  }
}

export function readLibraryCopy(): LibraryCopy | null {
  if (unstored) return unstored;
  try {
    const held = JSON.parse(
      sessionStorage.getItem(KEY) ?? "null",
    ) as LibraryCopy | null;
    return held && Array.isArray(held.sent) ? held : null;
  } catch {
    return null;
  }
}

export function forgetLibraryCopy() {
  unstored = null;
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // Storage refused: nothing was stored there.
  }
}

/** The unsettled copy's job, for `useCopySession` to look for. */
export const libraryCopyJob = () => readLibraryCopy()?.jobId ?? null;
