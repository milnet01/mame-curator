import { useState, type ReactNode } from "react";
import { AnnounceLoading } from "./announceLoading";

/**
 * The live region `LoadingStatus` speaks through. It is on the page before
 * any loading message, because many screen readers say nothing for a region
 * that arrives with its words already inside.
 */
export function LoadingAnnouncer({ children }: { children: ReactNode }) {
  const [words, setWords] = useState("");
  return (
    <AnnounceLoading value={setWords}>
      <p role="status" className="sr-only">
        {words}
      </p>
      {children}
    </AnnounceLoading>
  );
}
