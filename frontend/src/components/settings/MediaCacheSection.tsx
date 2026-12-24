import { useId, useRef, useState } from "react";

import { ConfirmationDialog } from "@/components/ConfirmationDialog";
import { Button } from "@/components/ui/button";
import { useClearMediaCache, useMediaCacheUsage } from "@/hooks/useMediaCache";
import { apiErrorMessage } from "@/lib/apiErrorToast";
import { strings } from "@/strings";

const size = strings.guide.size;

/**
 * mame-curator-1260 — how much space downloaded pictures take, and the button
 * that deletes them. The server decides which files are the app's own.
 */
export function MediaCacheSection({ cacheDir }: { cacheDir: string }) {
  const usage = useMediaCacheUsage(cacheDir);
  const clear = useClearMediaCache();
  const [asking, setAsking] = useState(false);
  const headingId = useId();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const error = clear.error ?? usage.error;
  const held = usage.data;

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col items-start gap-2 py-2 [overflow-wrap:anywhere]"
    >
      <h2
        id={headingId}
        ref={headingRef}
        tabIndex={-1}
        className="text-lg font-semibold"
      >
        {strings.mediaCache.heading}
      </h2>
      {/* On the page throughout, so a screen reader hears each change. */}
      <div role="status" className="flex flex-col gap-2">
        {clear.isPending && <p>{strings.mediaCache.clearing}</p>}
        {clear.data && (
          <p>
            {strings.mediaCache.cleared(
              clear.data.files,
              size(clear.data.bytes),
            )}
          </p>
        )}
        {!clear.isPending && usage.isPending && (
          <p>{strings.mediaCache.loading}</p>
        )}
        {!clear.isPending && held && (
          <p>
            {held.files === 0
              ? strings.mediaCache.none
              : strings.mediaCache.usage(held.files, size(held.bytes))}
          </p>
        )}
      </div>
      {error && (
        <p role="alert" className="text-destructive">
          {apiErrorMessage(error)}
        </p>
      )}
      {clear.data && clear.data.failed > 0 && (
        <p role="alert" className="text-destructive">
          {strings.mediaCache.failed(clear.data.failed)}
        </p>
      )}
      {held && held.files > 0 && (
        <Button
          variant="outline"
          // Large text wraps inside the button instead of widening the page.
          className="h-auto min-h-9 max-w-full shrink py-2 text-base whitespace-normal"
          aria-disabled={clear.isPending || undefined}
          onClick={() => {
            if (!clear.isPending) setAsking(true);
          }}
        >
          {strings.mediaCache.clear}
        </Button>
      )}
      {asking && held && (
        <ConfirmationDialog
          open
          large
          onOpenChange={setAsking}
          title={strings.mediaCache.confirmTitle}
          description={strings.mediaCache.confirm(
            held.files,
            size(held.bytes),
            held.folder,
          )}
          actionLabel={strings.mediaCache.confirmAction(held.files)}
          onConfirm={() =>
            clear.mutate(undefined, {
              // The button goes when nothing is left, and focus with it.
              onSuccess: () => headingRef.current?.focus(),
            })
          }
        />
      )}
    </section>
  );
}
