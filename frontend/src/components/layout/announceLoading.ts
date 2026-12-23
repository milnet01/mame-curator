import { createContext } from "react";

/** Puts words in the shell's live region; "" clears it. Null outside the shell. */
export const AnnounceLoading = createContext<((words: string) => void) | null>(
  null,
);
