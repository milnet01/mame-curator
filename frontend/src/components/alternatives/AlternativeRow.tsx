import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { strings } from "@/strings";
import type { GameCard } from "@/api/types";
import { usePictureLook } from "@/lib/pictureLook";
import { pictureSrc } from "@/lib/pictureSrc";

/** One version in the alternatives side panel, with its Use button. */
export function AlternativeRow({
  alt,
  isWinner,
  onPick,
  highlighted = false,
}: {
  alt: GameCard;
  isWinner: boolean;
  onPick: () => void;
  highlighted?: boolean;
}) {
  const src = pictureSrc(alt, usePictureLook(alt.short_name));
  // Failed for this address only: a new address (a fresh look) tries again.
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const imgFailed = failedSrc === src;
  const buttonName = isWinner
    ? strings.alternatives.selectedAriaLabel(alt.description)
    : strings.alternatives.useAriaLabel(alt.description);
  return (
    <Card
      data-highlighted={highlighted || undefined}
      className={cn(
        isWinner && "border-primary",
        // Inset: the panel scrolls, and would clip a ring drawn outside the row.
        highlighted && "ring-[0.25rem] ring-inset ring-ring",
      )}
    >
      <CardContent className="flex items-center gap-3 p-3">
        {/* FP11 § B6: design §8 demands "side-by-side strip of parent +
            clones with media". 64×80 thumbnails per row keep the drawer
            compact while still surfacing the visual cue. */}
        <div className="h-20 w-16 flex-shrink-0 overflow-hidden rounded bg-muted">
          {imgFailed ? (
            <div className="flex h-full items-center justify-center px-1 text-center text-[0.625rem] text-muted-foreground">
              {strings.library.placeholderFlyer}
            </div>
          ) : (
            <img
              src={src}
              alt={strings.alternatives.flyerAlt(alt.description)}
              loading="lazy"
              onError={() => setFailedSrc(src)}
              className="h-full w-full object-cover"
            />
          )}
        </div>
        <div className="flex flex-1 flex-col">
          <span className="text-sm font-medium">{alt.description}</span>
          <span className="text-xs text-muted-foreground">
            {[alt.short_name, alt.year, alt.publisher]
              .filter(Boolean)
              .join(" · ")}
          </span>
        </div>
        {/* aria-disabled, not disabled, so the arrows can reach this row and
            R can mark it (mame-curator-1161). */}
        <Button
          size="sm"
          variant={isWinner ? "secondary" : "default"}
          aria-disabled={isWinner || undefined}
          aria-label={buttonName}
          onClick={isWinner ? undefined : onPick}
          className="aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
        >
          {isWinner
            ? strings.alternatives.pickedLabel
            : strings.alternatives.overrideButton}
        </Button>
      </CardContent>
    </Card>
  );
}
