/**
 * Pure, non-React helpers for `LibraryPage.tsx` (mame-curator-1077). No
 * component state lives here; the page's stateful logic is in
 * `useLibraryController.ts`.
 */
import type { FilterSidebarState } from "@/components/library/FiltersSidebar";
import { apiRequest } from "@/api/client";
import { GamesPageSchema, type GamesPage } from "@/api/types";
import { toQueryString } from "@/hooks/useGames";
import { OPEN_YEAR_RANGE } from "@/lib/yearRange";
import type { GuideSelection } from "@/lib/fetchGameNames";
import { strings } from "@/strings";

export const DEFAULT_FILTERS: FilterSidebarState = {
  search: "",
  yearRange: OPEN_YEAR_RANGE,
  letter: null,
  genre: null,
  publisher: null,
  developer: null,
  onlyContested: false,
  onlyOverridden: false,
  onlyChdMissing: false,
  onlyBiosMissing: false,
  reviewState: "all",
};

/**
 * The filters a featured tile owns, set from `tile`, or cleared with `null`;
 * everything else in `prev` stays put. One list for both, so switching a
 * tile off clears what switching it on set (mame-curator-1251 RR-09-6).
 */
export function filtersForTile(
  tile: (typeof strings.library.featured.tiles)[number] | null,
  prev: FilterSidebarState,
): FilterSidebarState {
  const query: Partial<
    (typeof strings.library.featured.tiles)[number]["query"]
  > = tile?.query ?? {};
  return {
    ...prev,
    publisher: query.publisher ?? null,
    developer: query.developer ?? null,
    genre: query.genre ?? null,
    yearRange: [
      query.yearFrom ?? DEFAULT_FILTERS.yearRange[0],
      query.yearTo ?? DEFAULT_FILTERS.yearRange[1],
    ],
  };
}

/** mame-curator-1144: the selection "Look through them first" sent, if any. */
export function readGuideSelection(state: unknown): GuideSelection | null {
  const sent = (state as { guideSelection?: GuideSelection } | null)
    ?.guideSelection;
  return sent ?? null;
}

/** mame-curator-1196: what the version guide's way back sends the Library,
 *  the card to focus: the version in use when the guide was left. */
export interface ReturnToLibrary {
  focusCard: string;
}

export function readReturnFocus(state: unknown): string | null {
  const sent = (state as Partial<ReturnToLibrary> | null)?.focusCard;
  return typeof sent === "string" ? sent : null;
}

export function filtersForGuideSelection(
  selection: GuideSelection | null,
): FilterSidebarState {
  if (selection?.kind === "genre") {
    return { ...DEFAULT_FILTERS, genre: selection.genre };
  }
  if (selection?.kind === "tile") {
    const tile = strings.library.featured.tiles.find(
      (t) => t.id === selection.id,
    );
    if (tile) return filtersForTile(tile, DEFAULT_FILTERS);
  }
  return DEFAULT_FILTERS;
}

// P14 — walkthrough-mode toggle persists across reloads.
export const WALKTHROUGH_KEY = "mame-curator:walkthrough-mode";

export function readWalkthroughPref(): boolean {
  try {
    const raw = localStorage.getItem(WALKTHROUGH_KEY);
    if (raw === null) return true;
    return raw === "true";
  } catch {
    return true;
  }
}

export function saveWalkthroughPref(on: boolean): void {
  try {
    localStorage.setItem(WALKTHROUGH_KEY, String(on));
  } catch {
    /* localStorage unavailable; the setting lasts until the page reloads. */
  }
}

// Module-level helper so useQueries queryFn doesn't close over any reactive
// deps — tile objects are `as const` so they're stable references.
//
// FP24-U: routed through apiRequest (typed errors, schema validation,
// envelope decoding) per coding-standards § 4 "no raw fetch in
// components."
//
// FP24-HH: page_size=1 (not the spec's "0") because the backend caps
// page_size at `Query(50, ge=1, le=500)`. Only the envelope's `total`
// field matters here; the 1-row payload is acceptable overhead. A
// future "?count_only=true" parameter would let us drop the items
// payload entirely.
export async function fetchTileCount(
  tile: (typeof strings.library.featured.tiles)[number],
): Promise<GamesPage> {
  const qs = toQueryString({ ...tile.query, page: 1, pageSize: 1 });
  return apiRequest<GamesPage>(`/api/games?${qs}`, GamesPageSchema);
}
