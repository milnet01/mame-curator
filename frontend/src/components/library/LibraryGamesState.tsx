import type { ReactNode } from "react";
import { LibraryErrorPanel } from "@/components/library/LibraryErrorPanel";
import { type useGamesList } from "@/hooks/useGames";
import { loadFailed } from "@/lib/queryFailure";
import { strings } from "@/strings";

/** The games list's error panel or loading line, or, once games have
 *  loaded, `children` (the grid). */
export function LibraryGamesState({
  games,
  children,
}: {
  games: ReturnType<typeof useGamesList>;
  children: ReactNode;
}) {
  // FP20-I: query failure surfaces as an inline alert with a
  // Retry affordance; the FP20-G global toast already flashed
  // at error time, but it dismisses — this panel keeps the
  // failure visible until the user retries, and through the retry (FP26-V).
  if (loadFailed(games)) {
    return (
      <LibraryErrorPanel
        onRetry={() => games.refetch()}
        isFetching={games.isFetching}
      />
    );
  }
  // mame-curator-1102: no data yet for this query — `cards` is the `[]`
  // default, so the grid would claim nothing matched. isPending, not
  // isFetching: a background refetch of data already on screen must not
  // blank the grid.
  if (games.isPending) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="p-4 text-sm text-muted-foreground"
      >
        {strings.loading.library}
      </div>
    );
  }
  return children;
}
