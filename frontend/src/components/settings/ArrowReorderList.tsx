import { useState, type KeyboardEvent, type ReactNode } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";

import { cn } from "@/lib/utils";
import { strings } from "@/strings";

export interface ArrowReorderListProps {
  /** Accessible name for the list (e.g. "Region priority"). */
  ariaLabel: string;
  /** Current items, rendered top-to-bottom in priority order. */
  items: string[];
  /** Called with the next list whenever an item is reordered. */
  onChange: (next: string[]) => void;
  /**
   * P10 chunk 10: optionally render rich row content in place of the plain
   * item label (e.g. a media source's status dot + Configure button).
   * Replaces ONLY the label span — the arrow buttons and the row-level
   * ArrowUp/ArrowDown reorder handler are unchanged. Interactive controls
   * inside `renderItem` should `stopPropagation` on keydown so they don't
   * also trigger a reorder. Defaults to the plain item string.
   */
  renderItem?: (item: string) => ReactNode;
}

function swap(arr: string[], from: number, to: number): string[] {
  const next = arr.slice();
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}

// `role="list"`, not a listbox: rows are moved by per-row controls, and the
// aria-live region announces each move.
export function ArrowReorderList({
  ariaLabel,
  items,
  onChange,
  renderItem,
}: ArrowReorderListProps) {
  const [announcement, setAnnouncement] = useState("");

  const move = (from: number, to: number, row: HTMLElement | null) => {
    if (to < 0 || to >= items.length) return;
    // At an end the pressed button becomes disabled, which would drop focus
    // to the page (WCAG 2.4.3), so the row takes it first.
    if (to === 0 || to === items.length - 1) row?.focus();
    const moved = items[from];
    onChange(swap(items, from, to));
    // FP13 § D2: announce moves via an aria-live region so screen-reader
    // users hear that the action took effect. Without this the keyboard
    // reorder is silent to AT — failure mode flagged in FP12 closing review.
    setAnnouncement(
      strings.settings.reorder.moved(moved ?? "", to + 1, items.length),
    );
  };

  const onKeyDown = (event: KeyboardEvent<HTMLLIElement>, index: number) => {
    if (event.key === "ArrowUp") {
      event.preventDefault();
      move(index, index - 1, event.currentTarget);
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      move(index, index + 1, event.currentTarget);
    }
  };

  return (
    <>
      <ul role="list" aria-label={ariaLabel} className="flex flex-col gap-1">
        {/* `key={item}` keeps focus on a row as it moves, so items must be
            unique. The server checks neither caller's list: Settings →
            Media's source toggle adds a name only when it is absent, and
            Picker's region_priority is as config.yaml spells it. */}
        {items.map((item, i) => {
          const isFirst = i === 0;
          const isLast = i === items.length - 1;
          return (
            <li
              key={item}
              tabIndex={0}
              onKeyDown={(e) => onKeyDown(e, i)}
              className="flex items-center justify-between gap-2 rounded border border-input bg-muted/30 px-2 py-1 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {renderItem ? renderItem(item) : <span>{item}</span>}
              <div className="flex gap-1">
                <button
                  type="button"
                  aria-label={strings.settings.reorder.up(item)}
                  disabled={isFirst}
                  onClick={(e) => move(i, i - 1, e.currentTarget.closest("li"))}
                  className={cn(
                    "inline-flex size-6 items-center justify-center rounded hover:bg-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    isFirst && "opacity-40",
                  )}
                >
                  <ChevronUp size={14} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label={strings.settings.reorder.down(item)}
                  disabled={isLast}
                  onClick={(e) => move(i, i + 1, e.currentTarget.closest("li"))}
                  className={cn(
                    "inline-flex size-6 items-center justify-center rounded hover:bg-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    isLast && "opacity-40",
                  )}
                >
                  <ChevronDown size={14} aria-hidden="true" />
                </button>
              </div>
            </li>
          );
        })}
      </ul>
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      >
        {announcement}
      </div>
    </>
  );
}
