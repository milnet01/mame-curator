import { useEffect } from "react";
import { useQueryClient, type Mutation } from "@tanstack/react-query";
import { apiErrorMessage, toastError } from "@/lib/apiErrorToast";
import { strings } from "@/strings";

/**
 * A guide screen says how its own save went. React Query calls nothing on a
 * screen that has gone, so when the user leaves while `saving`, this waits
 * for the answer and tells a failure in a toast.
 */
export function useTellFailureIfLeft(saving: boolean): void {
  const saves = useQueryClient().getMutationCache();
  useEffect(() => {
    if (!saving) return;
    return () => {
      // A save that has its answer is no longer pending: its screen tells it.
      const unanswered = new Set<Mutation<unknown, Error, unknown, unknown>>(
        saves.findAll({ status: "pending" }),
      );
      if (unanswered.size === 0) return;
      const stop = saves.subscribe(({ mutation }) => {
        if (!mutation || !unanswered.has(mutation)) return;
        const { status, error } = mutation.state;
        if (status === "pending") return;
        unanswered.delete(mutation);
        if (unanswered.size === 0) stop();
        if (status !== "error") return;
        toastError(strings.guide.fix.failedHeading, {
          description: apiErrorMessage(error),
        });
      });
    };
  }, [saving, saves]);
}
