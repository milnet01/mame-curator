import { useState } from "react";
import type { CopyModalState } from "@/components/library/CopyModal";
import { copyOutcome } from "@/lib/copyOutcome";

/**
 * mame-curator-1233: whether the Library's copy window shows. The user
 * decided 2026-11-16 that closing it during a copy hides it and the copy goes
 * on; the cart bar's Show copy opens it again. Closing an ended copy clears it.
 *
 * mame-curator-1282: a hidden copy shows again once it ends, so the user
 * hears how. Closing a lost copy, which may still be running, asks the server
 * again (`retake`), so one still running is taken up and Copy stays off.
 */
export function useCopyWindow(
  state: CopyModalState | null,
  reset: () => void,
  retake: () => void,
) {
  const [hiddenJob, setHiddenJob] = useState<string | null>(null);
  const outcome = state ? copyOutcome(state) : null;
  const hidden =
    state !== null && state.jobId === hiddenJob && outcome === "active";
  const close = () => {
    if (state && outcome === "active") {
      setHiddenJob(state.jobId);
      return;
    }
    reset();
    if (outcome === "lost") retake();
  };
  const show = () => setHiddenJob(null);
  return { hidden, close, show };
}
