import { ChevronDown, ChevronUp, ShoppingCart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { strings } from "@/strings";

interface CartBarProps {
  itemCount: number;
  /** The cart's size in bytes; not shown while unknown. */
  totalBytes?: number;
  bulkAddTotal: number | null;
  expanded: boolean;
  onBulkAdd: () => void;
  /** True while Add all fetches: the button ignores presses and keeps focus,
   *  as RetryButton does (mame-curator-1165). */
  bulkAdding?: boolean;
  onToggleExpand: () => void;
  onDryRun: () => void;
  onCopy: () => void;
  // FP24-N: disabled while a Copy is in flight (validate or job
  // running) so a second click can't fire validate+start twice.
  copyDisabled?: boolean;
  /** Set while a copy's window is hidden: Copy becomes Show copy and calls it. */
  onShowCopy?: () => void;
}

// FP24-B: the size is the cart's own (`useCartSize`), never the filtered
// library's `total_bytes`, which misled users about copy size.
export function CartBar({
  itemCount,
  totalBytes,
  bulkAddTotal,
  expanded,
  onBulkAdd,
  bulkAdding = false,
  onToggleExpand,
  onDryRun,
  onCopy,
  copyDisabled = false,
  onShowCopy,
}: CartBarProps) {
  const empty = itemCount === 0;
  const ChevronIcon = expanded ? ChevronDown : ChevronUp;

  return (
    // mame-curator-1213: the buttons wrap below the summary, and among
    // themselves, so a narrow window (320px, about 400% zoom) does not widen
    // the page.
    <footer className="sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-3 border-t bg-background/95 px-4 py-2 backdrop-blur">
      <div className="flex items-center gap-2 text-sm tabular-nums">
        <ShoppingCart className="h-4 w-4" aria-hidden="true" />
        <span className={empty ? "text-muted-foreground" : "font-medium"}>
          {empty
            ? strings.library.cart.summaryEmpty
            : totalBytes === undefined
              ? strings.library.cart.summary(itemCount)
              : strings.library.cart.summaryWithSize(
                  itemCount,
                  strings.guide.size(totalBytes),
                )}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {/* FP24-X: zero-result filter still shows the bulk-add affordance
            with a confusing "Add all 0" label. Only render when there's
            something to add. */}
        {bulkAddTotal !== null && bulkAddTotal > 0 && (
          <Button
            variant="outline"
            onClick={bulkAdding ? undefined : onBulkAdd}
            aria-disabled={bulkAdding || undefined}
            className="aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
          >
            {strings.library.cart.bulkAdd(bulkAddTotal)}
          </Button>
        )}
        <Button
          // Where focus returns when the dry-run preview closes.
          id="cart-dry-run"
          variant="outline"
          onClick={onDryRun}
          disabled={empty || copyDisabled}
        >
          {strings.library.actions.dryRun}
        </Button>
        {onShowCopy ? (
          <Button onClick={onShowCopy}>
            {strings.library.actions.showCopy}
          </Button>
        ) : (
          <Button onClick={onCopy} disabled={empty || copyDisabled}>
            {strings.library.actions.copy}
          </Button>
        )}
        <Button
          size="icon"
          variant="ghost"
          onClick={onToggleExpand}
          aria-label={
            expanded
              ? strings.library.cart.collapse
              : strings.library.cart.expand
          }
          // FP24-W: WAI-ARIA disclosure pattern — aria-expanded reflects
          // panel state; aria-controls anchors to the panel's id.
          aria-expanded={expanded}
          aria-controls="cart-panel"
        >
          <ChevronIcon className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>
    </footer>
  );
}
