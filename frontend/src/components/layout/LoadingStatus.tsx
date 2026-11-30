interface LoadingStatusProps {
  message: string;
  /** Padding class; the route-level fallback uses more room. */
  padding?: "p-4" | "p-8";
}

/** What a page or panel says while its data is still on the way. */
export function LoadingStatus({
  message,
  padding = "p-4",
}: LoadingStatusProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`${padding} text-sm text-muted-foreground`}
    >
      {message}
    </div>
  );
}
