import { useState } from "react";
import {
  AlertTriangle,
  Ban,
  CheckCircle,
  Disc,
  GitBranch,
  HelpCircle,
  Pencil,
  StickyNote,
  type LucideIcon,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { strings } from "@/strings";
import type {
  Badge,
  GameCard as GameCardType,
  ReviewBadgeKind,
  ReviewStateValue,
} from "@/api/types";
import { usePictureLook } from "@/lib/pictureLook";
import { pictureSrc } from "@/lib/pictureSrc";

interface GameCardProps {
  card: GameCardType;
  inCart: boolean;
  onOpen: () => void;
  /** The Add button: adds the game, or removes it once it is in the cart. */
  onToggleCart: (shortName: string) => void;
  /** P14 — per-card review state, rendered as a frontend-only badge in
   *  the same top-right slot as the existing backend-emitted badges. */
  reviewState?: ReviewStateValue;
  /** False takes the card and its Add button out of the Tab order, for a
   *  grid that gives one card at a time a Tab stop. */
  tabStop?: boolean;
  /** List layout: flyer beside the text rather than above it, so a
   *  short fixed-height row does not squeeze the flyer to a sliver. */
  row?: boolean;
  /** Settings' "Show alternatives indicator": false hides the mark for a
   *  game with other versions (mame-curator-1249). */
  showAlternatives?: boolean;
}

const BADGE_LABELS: Record<Badge, string> = {
  contested: strings.library.badges.contested,
  overridden: strings.library.badges.overridden,
  chd_missing: strings.library.badges.chd_missing,
  bios_missing: strings.library.badges.bios_missing,
  has_notes: strings.library.badges.has_notes,
};

// FP11 § D5: emoji-as-functional-UI replaced by Lucide icons per
// coding-standards § 4 ("No emojis as functional UI; use proper
// icons (lucide-react)"). Each icon's accessible name lives on the
// wrapping `<li aria-label>`; the icon itself is `aria-hidden`.
const BADGE_ICONS: Record<Badge, LucideIcon> = {
  contested: GitBranch,
  overridden: Pencil,
  chd_missing: Disc,
  bios_missing: AlertTriangle,
  has_notes: StickyNote,
};

// P14 — parallel maps for the frontend-only review-state badges. NOT
// merged into BADGE_LABELS / BADGE_ICONS because those are typed
// `Record<Badge, ...>` and the TS exhaustiveness check across the five
// backend-emitted values is load-bearing for the type-sync gate.
const REVIEW_BADGE_LABELS: Record<ReviewBadgeKind, string> = {
  reviewed: strings.library.badges.reviewed,
  skipped: strings.library.badges.skipped,
  "needs-decision": strings.library.badges.needsDecision,
};

const REVIEW_BADGE_ICONS: Record<ReviewBadgeKind, LucideIcon> = {
  reviewed: CheckCircle,
  skipped: Ban,
  "needs-decision": HelpCircle,
};

const REVIEW_BADGE_TINT: Record<ReviewBadgeKind, string> = {
  reviewed: "text-emerald-500",
  skipped: "text-rose-500",
  "needs-decision": "text-amber-500",
};

export function GameCard({
  card,
  inCart,
  onOpen,
  onToggleCart,
  reviewState,
  tabStop = true,
  row = false,
  showAlternatives = true,
}: GameCardProps) {
  const badges = showAlternatives
    ? card.badges
    : card.badges.filter((b) => b !== "contested");
  const flyerSrc = pictureSrc(card, usePictureLook(card.short_name));
  // Failed for this address only: a new address (a fresh look) tries again.
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const imgFailed = failedSrc === flyerSrc;
  // FP20-H: stable id wires aria-labelledby on the outer card to the
  // inner heading, so the button's accessible name is exactly the
  // game description — not the screen-reader-clobbering aria-label
  // that used to live on the wrapper.
  // The id holds only while one page shows each game's card once (today
  // only LibraryGrid renders GameCard). A second surface showing the same
  // game must prefix it, or the two headings share an id.
  const titleId = `gamecard-title-${card.short_name}`;

  // What a role="button" holds is not read out, so the marks describe it.
  const marksId = `gamecard-marks-${card.short_name}`;
  const marks = [
    ...badges.map((b) => BADGE_LABELS[b]),
    ...(reviewState === undefined ? [] : [REVIEW_BADGE_LABELS[reviewState]]),
  ].join(", ");

  // The card is a role="button" div, not a native <button>, because it holds
  // a heading and a list, which a <button> may not. So it answers Enter and
  // Space itself.
  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onOpen();
    }
  };

  // Add is laid over the card as its sibling: a screen reader may hide a
  // button inside a button.
  return (
    <div className="group relative h-full">
      <div
        role="button"
        tabIndex={tabStop ? 0 : -1}
        onClick={onOpen}
        onKeyDown={handleKeyDown}
        aria-labelledby={titleId}
        aria-describedby={marks ? marksId : undefined}
        // The ring is in rem to grow with the text, and the row leaves it room.
        className="h-full rounded-xl text-left focus-visible:outline-none focus-visible:ring-[0.25rem] focus-visible:ring-ring"
      >
        <Card
          className={cn(
            // gap-0 py-0: the base Card's text-card spacing would take ~70px
            // of the fixed row height away from the flyer.
            "flex h-full cursor-pointer gap-0 overflow-hidden py-0 transition-shadow group-hover:shadow-lg",
            row ? "flex-row" : "flex-col",
          )}
        >
          {/* FP14: image area uses flex-1 + object-contain instead of
            aspect-[3/4] + object-cover. Old layout pushed total card
            height above the virtualizer rowHeight (clipping the title
            via overflow-hidden); flex-1 makes the image fill the row
            after CardContent claims its natural size. object-contain
            preserves both portrait boxart and landscape marquee art. */}
          <div
            className={cn(
              "relative bg-muted",
              row ? "w-32 shrink-0" : "min-h-0 flex-1",
            )}
          >
            {imgFailed ? (
              <div className="flex h-full items-center justify-center px-3 text-center text-sm font-semibold leading-tight text-muted-foreground">
                {card.description}
              </div>
            ) : (
              <img
                src={flyerSrc}
                // FP20-H: decorative — the <h3> already names the card
                // via aria-labelledby. A duplicate alt would re-announce
                // the description to AT users on hover/focus.
                alt=""
                data-testid={`gamecard-img-${card.short_name}`}
                loading="lazy"
                onError={() => setFailedSrc(flyerSrc)}
                className="h-full w-full object-contain"
              />
            )}
            {(badges.length > 0 || reviewState !== undefined) && (
              <ul className="absolute right-1 top-1 flex flex-col gap-1">
                {badges.map((b) => {
                  const Icon = BADGE_ICONS[b];
                  return (
                    <li
                      key={b}
                      aria-label={BADGE_LABELS[b]}
                      title={BADGE_LABELS[b]}
                      className="flex h-6 w-6 items-center justify-center rounded-full bg-background/90 shadow-sm"
                    >
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    </li>
                  );
                })}
                {reviewState !== undefined && (
                  <li
                    key={`review-${reviewState}`}
                    data-testid={`review-badge-${reviewState}`}
                    aria-label={REVIEW_BADGE_LABELS[reviewState]}
                    title={REVIEW_BADGE_LABELS[reviewState]}
                    className="flex h-6 w-6 items-center justify-center rounded-full bg-background/90 shadow-sm"
                  >
                    {(() => {
                      const ReviewIcon = REVIEW_BADGE_ICONS[reviewState];
                      return (
                        <ReviewIcon
                          className={cn(
                            "h-3.5 w-3.5",
                            REVIEW_BADGE_TINT[reviewState],
                          )}
                          aria-hidden="true"
                        />
                      );
                    })()}
                  </li>
                )}
              </ul>
            )}
          </div>
          <CardContent
            className={cn(
              "flex flex-shrink-0 flex-col gap-0.5 px-3 py-2",
              row && "min-w-0 flex-1 justify-center",
            )}
          >
            <h3
              id={titleId}
              className="line-clamp-2 text-sm font-semibold leading-tight"
            >
              {card.description}
            </h3>
            <p className="font-mono text-xs text-muted-foreground">
              {card.short_name}
            </p>
            <p className="text-xs text-muted-foreground">
              {[card.year, card.publisher].filter(Boolean).join(" · ") || "—"}
            </p>
          </CardContent>
        </Card>
      </div>
      {marks && (
        <span id={marksId} hidden>
          {marks}
        </span>
      )}
      <button
        type="button"
        tabIndex={tabStop ? 0 : -1}
        onClick={() => onToggleCart(card.short_name)}
        aria-label={
          inCart
            ? strings.library.cart.removeFromCart(card.description)
            : strings.library.cart.addToCart(card.description)
        }
        // m-px clears the card's border.
        className="absolute left-1 top-1 z-10 m-px rounded bg-background/90 px-2 py-1 text-xs font-medium shadow-sm hover:bg-background focus-visible:outline-none focus-visible:ring-[0.25rem] focus-visible:ring-ring"
      >
        {inCart ? strings.library.cart.added : strings.library.cart.add}
      </button>
    </div>
  );
}
