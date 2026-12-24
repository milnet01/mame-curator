import { useLayoutEffect, useState, type RefObject } from "react";
import type { CardsPerRowHint, LayoutName } from "@/api/types";

/** Per-layout default column count and row height. */
export const LAYOUT_DEFAULTS: Record<
  LayoutName,
  { columns: number; rowHeightPx: number }
> = {
  masonry: { columns: 5, rowHeightPx: 340 },
  covers: { columns: 3, rowHeightPx: 360 },
  list: { columns: 1, rowHeightPx: 96 },
};

/** The narrowest card that leaves a title readable, in rem of the text size. */
const MIN_CARD_REM = 8;

/**
 * How many cards a row holds. `auto` takes the layout's count, or fewer where
 * the cards would be too narrow for the text size; a number set in Settings
 * stands. The grid draws exactly this many, so rows and cards stay in step.
 */
export function useGridColumns(
  scrollRef: RefObject<HTMLDivElement | null>,
  layout: LayoutName,
  hint: CardsPerRowHint | undefined,
  fontScale: number,
  /** The empty grid has no box to measure, so measure again after it. */
  empty: boolean,
): number {
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const read = () => setWidth(el.clientWidth);
    read();
    const observer = new ResizeObserver(read);
    observer.observe(el);
    return () => observer.disconnect();
  }, [scrollRef, empty]);

  // `list` is always 1; the hint doesn't apply.
  if (layout === "list") return 1;
  if (hint !== undefined && hint !== "auto") return hint;
  const most = LAYOUT_DEFAULTS[layout].columns;
  // Not measured yet.
  if (width === 0) return most;
  const fit = Math.floor(width / (MIN_CARD_REM * 16 * fontScale));
  return Math.min(most, Math.max(1, fit));
}
