import { Link } from "react-router";
import { LayoutSwitcher } from "@/components/library/LayoutSwitcher";
import { ProgressChip } from "@/components/library/ProgressChip";
import { ThemeChoice } from "@/components/library/ThemeChoice";
import { Switch } from "@/components/ui/switch";
import { type GamesQuery } from "@/hooks/useGames";
import { strings } from "@/strings";
import type { LayoutName } from "@/api/types";

interface LibraryFullHeaderProps {
  activeSession: string | null;
  /** The filters in use, for the progress chip. */
  query: Omit<GamesQuery, "page">;
  /** Games the filters match; null until known. */
  total: number | null;
  walkthrough: boolean;
  onWalkthroughChange: (next: boolean) => void;
  layout: LayoutName;
  onLayoutChange: (next: LayoutName) => void;
  onFewerOptions: () => void;
  /** Takes focus when the page switches to this view. */
  viewButtonRef?: React.Ref<HTMLButtonElement>;
}

/** The full Library's top bar; the simple view has SimpleLibraryBar instead. */
export function LibraryFullHeader({
  activeSession,
  query,
  total,
  walkthrough,
  onWalkthroughChange,
  layout,
  onLayoutChange,
  onFewerOptions,
  viewButtonRef,
}: LibraryFullHeaderProps) {
  return (
    <header className="flex flex-wrap items-center justify-end gap-2 border-b px-4 py-2">
      <button
        ref={viewButtonRef}
        type="button"
        onClick={onFewerOptions}
        className="rounded border bg-muted/50 px-2 py-1 text-xs hover:bg-muted"
      >
        {strings.guide.simpleLibrary.fewerOptions}
      </button>
      <Link
        to="/sessions"
        className="rounded border bg-muted/50 px-2 py-1 text-xs text-muted-foreground hover:bg-muted"
        title={
          activeSession
            ? strings.library.activeSessionTitle(activeSession)
            : strings.library.noActiveSessionTitle
        }
      >
        {activeSession
          ? strings.library.activeSessionPill(activeSession)
          : strings.library.noActiveSessionPill}
      </Link>
      <ProgressChip query={query} total={total} />
      <label className="flex items-center gap-1 rounded border bg-muted/50 px-2 py-1 text-xs text-muted-foreground">
        <Switch
          data-testid="library-walkthrough-toggle"
          checked={walkthrough}
          onCheckedChange={onWalkthroughChange}
        />
        {strings.library.walkthroughToggle}
      </label>
      <LayoutSwitcher value={layout} onChange={onLayoutChange} />
      <ThemeChoice />
    </header>
  );
}
