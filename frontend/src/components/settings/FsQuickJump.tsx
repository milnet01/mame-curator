import { Fragment } from "react";

import { quickJumpButtonProps } from "@/components/settings/quickJumpButtonProps";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { strings } from "@/strings";
import type { FsAllowedRoot } from "@/api/types";

/** A path with a line break allowed after each separator, so it wraps at a
    folder's end rather than in the middle of a name. Chrome reads each break
    as a space, so the button carries the path as its `aria-label`. */
function breakableAtFolders(path: string) {
  return path.split(/(?<=[\\/])/).map((part, i) => (
    <Fragment key={i}>
      {part}
      {/[\\/]$/.test(part) && <wbr />}
    </Fragment>
  ));
}

interface FsQuickJumpProps {
  /** The home folder; undefined until it is known. */
  home: string | undefined;
  allowedRoots: FsAllowedRoot[];
  driveRoots: string[];
  onJump: (path: string) => void;
  large?: boolean;
}

/** The picker's buttons that go straight to home, a root or a drive. */
export function FsQuickJump({
  home,
  allowedRoots,
  driveRoots,
  onJump,
  large,
}: FsQuickJumpProps) {
  const quickJumpProps = quickJumpButtonProps(large);
  // A long path wraps, because nowrap would push the buttons off the window.
  const pathButtonClass = cn(
    large ? quickJumpProps.className : undefined,
    "h-auto max-w-full whitespace-normal break-words text-left",
  );
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs">
      <Button
        {...quickJumpProps}
        variant="outline"
        onClick={() => home && onJump(home)}
        disabled={!home}
      >
        {strings.settings.fsBrowserHome}
      </Button>
      {allowedRoots.map((r) => (
        <Button
          key={r.id}
          {...quickJumpProps}
          className={pathButtonClass}
          variant="outline"
          onClick={() => onJump(r.path)}
          aria-label={r.path}
        >
          {breakableAtFolders(r.path)}
        </Button>
      ))}
      {/* FP13 § C4: drive roots that are already covered by an allowed
          root would otherwise render as a visual duplicate. */}
      {driveRoots
        .filter((r) => !allowedRoots.some((a) => a.path === r))
        .map((r) => (
          <Button
            key={r}
            {...quickJumpProps}
            className={pathButtonClass}
            variant="outline"
            onClick={() => onJump(r)}
            aria-label={r}
          >
            {breakableAtFolders(r)}
          </Button>
        ))}
    </div>
  );
}
