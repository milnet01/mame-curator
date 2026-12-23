import type { Ref } from "react";
import { Link } from "react-router";
import { Button } from "@/components/ui/button";
import { strings } from "@/strings";

/** What the Library says when it has no games to show, and the way on. */
export function LibraryEmpty({
  titleRef,
  setupRequired = false,
  onResetFilters,
}: {
  titleRef: Ref<HTMLParagraphElement>;
  /** mame-curator-1294: no game list has loaded, so no filter is to blame. */
  setupRequired?: boolean;
  onResetFilters?: () => void;
}) {
  return (
    <>
      <p ref={titleRef} tabIndex={-1} className="text-lg font-medium">
        {setupRequired
          ? strings.library.setupTitle
          : strings.library.emptyTitle}
      </p>
      <p className="max-w-md text-sm text-muted-foreground">
        {setupRequired ? strings.library.setupHint : strings.library.emptyHint}
      </p>
      {setupRequired ? (
        <Button asChild>
          <Link to="/start">{strings.library.finishSetup}</Link>
        </Button>
      ) : (
        onResetFilters && (
          <Button variant="outline" onClick={onResetFilters}>
            {strings.library.resetFilters}
          </Button>
        )
      )}
    </>
  );
}
