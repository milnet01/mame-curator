import {
  GamesPageSchema,
  type GamesPage,
  type ReviewStateFilter,
} from "@/api/types";
import { useInfiniteQuery } from "@tanstack/react-query";
import { apiRequest } from "@/api/client";
import { useApiQuery } from "./useApi";

export interface GamesQuery {
  page: number;
  pageSize: number;
  search?: string;
  yearFrom?: number;
  yearTo?: number;
  /** FP17: backend `letter` param. ``'#'`` selects digit-prefixed games. */
  letter?: string;
  /** FP17: backend `genre` / `publisher` / `developer` filters. All match
   *  exactly, but a main type ("Shooter") also finds every kind of it. */
  genre?: string;
  publisher?: string;
  developer?: string;
  onlyContested?: boolean;
  onlyOverridden?: boolean;
  onlyChdMissing?: boolean;
  onlyBiosMissing?: boolean;
  /** P14 — review-state visibility filter. Default `all` on the backend. */
  reviewState?: ReviewStateFilter;
  /** The last game held: the page starts behind it, whatever `page` says. */
  after?: string;
}

/** Which page `useGamesList` asks for. */
type PageParam = Pick<GamesQuery, "page" | "after">;

export function toQueryString(q: GamesQuery): string {
  // The server (`api/routes/games.py`) names these `q`, `year_min` and
  // `year_max`, not the field names here.
  const params = new URLSearchParams();
  params.set("page", String(q.page));
  params.set("page_size", String(q.pageSize));
  if (q.search) params.set("q", q.search);
  if (q.yearFrom) params.set("year_min", String(q.yearFrom));
  if (q.yearTo) params.set("year_max", String(q.yearTo));
  if (q.letter) params.set("letter", q.letter);
  if (q.genre) params.set("genre", q.genre);
  if (q.publisher) params.set("publisher", q.publisher);
  if (q.developer) params.set("developer", q.developer);
  if (q.onlyContested) params.set("only_contested", "1");
  if (q.onlyOverridden) params.set("only_overridden", "1");
  if (q.onlyChdMissing) params.set("only_chd_missing", "1");
  if (q.onlyBiosMissing) params.set("only_bios_missing", "1");
  if (q.reviewState && q.reviewState !== "all")
    params.set("review_state", q.reviewState);
  if (q.after) params.set("after", q.after);
  return params.toString();
}

export function useGames(query: GamesQuery) {
  const qs = toQueryString(query);
  return useApiQuery<GamesPage>(
    ["games", qs],
    `/api/games?${qs}`,
    GamesPageSchema,
    { staleTime: 5_000 },
  );
}

/**
 * mame-curator-1234 (CR-09-5): every game the filters match, a page at a
 * time; `fetchNextPage` loads the next. Keyed under `["games"]`, so the
 * invalidations that refresh `useGames` refresh this too.
 */
export function useGamesList(query: Omit<GamesQuery, "page" | "after">) {
  const qs = toQueryString({ ...query, page: 1 });
  // mame-curator-1304: under a review filter each mark takes a game out of the
  // list, so later games move up and a page number passes over some. Those
  // pages are asked for by the last game held instead.
  const marksShorten =
    query.reviewState !== undefined && query.reviewState !== "all";
  return useInfiniteQuery({
    queryKey: ["games", "list", qs],
    queryFn: ({ pageParam }) =>
      apiRequest<GamesPage>(
        `/api/games?${toQueryString({ ...query, ...pageParam })}`,
        GamesPageSchema,
      ),
    initialPageParam: { page: 1 } as PageParam,
    // An empty page ends the list too, so a total that overstates it cannot
    // keep asking for pages that are not there.
    getNextPageParam: (last, pages): PageParam | undefined => {
      const page = pages.length + 1;
      // The total drops with each mark, so it cannot say whether more games
      // follow those held; only a full page can.
      if (marksShorten) {
        return last.items.length === query.pageSize
          ? { page, after: last.items.at(-1)?.short_name }
          : undefined;
      }
      const loaded = pages.reduce((n, p) => n + p.items.length, 0);
      return last.items.length > 0 && loaded < last.total
        ? { page }
        : undefined;
    },
    staleTime: 5_000,
  });
}
