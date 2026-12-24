/**
 * mame-curator-1302: the Library's banner above the games comes from
 * /api/setup/check, so the games wait for it and are never pushed down.
 */
import { useEffect, useState } from "react";
import type { useSetupCheck } from "@/hooks/useSetupCheck";

/** The longest the games wait for a check that neither answers nor fails. */
const HOLD_LIMIT_MS = 3_000;

/**
 * `holding`: keep the games back for now. `late`: they are shown without the
 * answer, so whatever it brings goes below them.
 */
export function useSetupCheckHold(check: ReturnType<typeof useSetupCheck>) {
  const known = check.data !== undefined;
  const [timedOut, setTimedOut] = useState(false);
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (known) return;
    const timer = setTimeout(() => setTimedOut(true), HOLD_LIMIT_MS);
    return () => clearTimeout(timer);
  }, [known]);
  // Kept once set: an answer, or the retry after a failure, does not undo it.
  if (!late && !known && (timedOut || check.failureCount > 0)) setLate(true);
  return { holding: !known && !late, late };
}
