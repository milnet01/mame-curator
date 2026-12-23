import { useContext, useEffect } from "react";
import { AnnounceLoading } from "./announceLoading";

interface LoadingStatusProps {
  message: string;
  /** Padding class; the route-level fallback uses more room. */
  padding?: "p-4" | "p-8";
}

/**
 * What a page or panel says while its data is still on the way. Inside the
 * shell a screen reader hears it from the shell's own live region (see
 * `LoadingAnnouncer`); elsewhere this element is the region.
 */
export function LoadingStatus({
  message,
  padding = "p-4",
}: LoadingStatusProps) {
  const announce = useContext(AnnounceLoading);
  useEffect(() => {
    if (!announce) return;
    announce(message);
    return () => announce("");
  }, [announce, message]);
  const region = announce
    ? {}
    : ({ role: "status", "aria-live": "polite" } as const);
  return (
    <div {...region} className={`${padding} text-sm text-muted-foreground`}>
      {message}
    </div>
  );
}
