import { useEffect } from "react";
import { useMutationState } from "@tanstack/react-query";
import { useGames, type GamesQuery } from "@/hooks/useGames";
import { strings } from "@/strings";

interface ProgressChipProps {
  /** The Library's filters. */
  query: Omit<GamesQuery, "page">;
  /** Games the filters match, every page counted; null until known. */
  total: number | null;
}

/** P14: how many of the games the filters match have a review mark. The server
 *  counts the pending ones, so games on pages not loaded yet count too. */
export function ProgressChip({ query, total }: ProgressChipProps) {
  const { data, refetch } = useGames({
    ...query,
    page: 1,
    pageSize: 1,
    reviewState: "pending",
  });
  // A mark changes the count only once the server has it. Marks are saved one
  // at a time (useReviewState), so the last in the list is the newest.
  const lastSaved = useMutationState({
    filters: { mutationKey: ["reviewState"], status: "success" },
    select: (mark) => mark.mutationId,
  }).at(-1);
  useEffect(() => {
    if (lastSaved !== undefined) void refetch();
  }, [lastSaved, refetch]);

  // A filter for one mark leaves only games that have it.
  const oneMark =
    query.reviewState !== undefined &&
    query.reviewState !== "all" &&
    query.reviewState !== "pending";
  const pending = oneMark ? 0 : data?.total;
  if (total === null || pending === undefined) return null;

  // The two counts can be a moment apart.
  const handled = Math.max(0, total - pending);
  const pct = total === 0 ? "0" : ((handled / total) * 100).toFixed(1);
  return (
    <span
      data-testid="library-progress-chip"
      className="rounded border bg-muted/50 px-2 py-1 text-xs text-muted-foreground"
    >
      {strings.library.progressChip(handled, total, pct)}
    </span>
  );
}
