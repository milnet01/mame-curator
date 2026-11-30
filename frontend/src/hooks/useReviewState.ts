import {
  useMutation,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";

import { apiRequest } from "@/api/client";
import {
  StatePostRequestSchema,
  StateViewSchema,
  type ReviewStateValue,
  type StatePostRequest,
  type StateView,
} from "@/api/types";
import { toastError } from "@/lib/apiErrorToast";
import { strings } from "@/strings";
import { useApiQuery } from "./useApi";

const KEY = ["reviewState"] as const;

/** What a change replaced: one game's mark, or `undefined` for none. */
interface Undo {
  shortName: string;
  was: ReviewStateValue | undefined;
}

/** Set one game's mark in the cache; `undefined` removes it. */
function putMark(
  old: StateView | undefined,
  shortName: string,
  mark: ReviewStateValue | undefined,
): StateView {
  const entries = { ...(old?.entries ?? {}) };
  if (mark === undefined) delete entries[shortName];
  else entries[shortName] = mark;
  return { entries };
}

/**
 * mame-curator-1248 (CR-08-6): a failed change puts back its own game's mark
 * only, so a change to another game made meanwhile stays.
 */
function undoMark(qc: QueryClient, undo: Undo | undefined) {
  if (undo) {
    qc.setQueryData<StateView>(KEY, (old) =>
      putMark(old, undo.shortName, undo.was),
    );
  }
  toastError(strings.library.stateUpdateFailed);
}

/** Change one game's mark in the cache now, and say how to undo it. */
async function markNow(
  qc: QueryClient,
  shortName: string,
  mark: ReviewStateValue | undefined,
): Promise<Undo> {
  await qc.cancelQueries({ queryKey: KEY });
  const was = qc.getQueryData<StateView>(KEY)?.entries[shortName];
  qc.setQueryData<StateView>(KEY, (old) => putMark(old, shortName, mark));
  return { shortName, was };
}

/**
 * P14 — hydrate the per-game review-state map for the current world.
 *
 * Cache key is `['reviewState']` to align with the project's existing
 * `['games']` / `['sessions']` / `['library', 'facets']` keys, NOT the overloaded
 * `['state']` (which would shadow generic React-Query state-shaped reads).
 */
export function useReviewState() {
  return useApiQuery<StateView>(KEY, "/api/state", StateViewSchema);
}

/**
 * Optimistic POST /api/state. The cache is updated synchronously in
 * `onMutate` so the badge appears in the same frame as the keypress;
 * `onError` puts back that game's mark; `onSettled` invalidates to reconcile with the
 * server's view.
 */
export function useReviewStateSet() {
  const qc = useQueryClient();
  return useMutation<StateView, Error, StatePostRequest, Undo>({
    mutationFn: (body) =>
      apiRequest<StateView>("/api/state", StateViewSchema, {
        method: "POST",
        body: StatePostRequestSchema.parse(body),
      }),
    onMutate: (body) => markNow(qc, body.short_name, body.state),
    onError: (_err, _body, undo) => undoMark(qc, undo),
    onSettled: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}

/**
 * Optimistic DELETE /api/state/{short_name}. Same onMutate/onError/onSettled
 * shape as the setter; mutation arg is the short_name to clear back to pending.
 */
export function useReviewStateClear() {
  const qc = useQueryClient();
  return useMutation<StateView, Error, string, Undo>({
    mutationFn: (shortName) =>
      apiRequest<StateView>(
        `/api/state/${encodeURIComponent(shortName)}`,
        StateViewSchema,
        { method: "DELETE" },
      ),
    onMutate: (shortName) => markNow(qc, shortName, undefined),
    onError: (_err, _shortName, undo) => undoMark(qc, undo),
    onSettled: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}

/** Re-export the value type so consumers don't dual-import from `@/api/types`. */
export type { ReviewStateValue };
