import type { ReactNode } from "react";
import { LoadingStatus } from "@/components/layout/LoadingStatus";
import { LibraryErrorPanel } from "@/components/library/LibraryErrorPanel";
import { RetryButton } from "@/components/RetryButton";
import { type useGamesList } from "@/hooks/useGames";
import { loadFailed } from "@/lib/queryFailure";
import { strings } from "@/strings";

/** The games list's error panel or loading line, or, once games have
 *  loaded and nothing holds them back, `children` (the grid). */
export function LibraryGamesState({
  games,
  holding = false,
  children,
}: {
  games: ReturnType<typeof useGamesList>;
  holding?: boolean;
  children: ReactNode;
}) {
  // FP20-I: query failure surfaces as an inline alert with a
  // Retry affordance; the FP20-G global toast already flashed
  // at error time, but it dismisses — this panel keeps the
  // failure visible until the user retries, and through the retry (FP26-V).
  // mame-curator-1283: only with no games to show. A failed next page keeps
  // those loaded, with a line above them.
  if (loadFailed(games) && games.data === undefined) {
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
  // mame-curator-1302: or they wait for what is shown above them.
  if (games.isPending || holding) {
    return <LoadingStatus message={strings.loading.library} />;
  }
  // mame-curator-1304: above the games, where it shows at any scroll. The
  // fragment keeps the grid in place as the line comes and goes.
  return (
    <>
      {games.isFetchNextPageError && (
        <div role="alert" className="mx-4 my-2 flex items-center gap-3 text-sm">
          <p>{strings.library.loadMoreFailed}</p>
          <RetryButton
            onRetry={() => void games.fetchNextPage()}
            retrying={games.isFetchingNextPage}
          />
        </div>
      )}
      {children}
    </>
  );
}
