import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { strings } from "@/strings";

export const DEBOUNCE_MS = 200;

interface LibrarySearchBoxProps {
  search: string;
  /** Called DEBOUNCE_MS after typing stops, with what the box holds. */
  onSearch: (search: string) => void;
  /** Classes for the label-and-box wrapper. */
  className?: string;
  /** How many times Clear filters was pressed: each press empties the box,
   *  text not yet sent included (mame-curator-1283). */
  clears?: number;
}

/**
 * The Library's search box, in the full view's sidebar and the simple view's
 * bar. Its id, `filters-search`, is what the `/` shortcut in App.tsx focuses.
 */
export function LibrarySearchBox({
  search,
  onSearch,
  className,
  clears = 0,
}: LibrarySearchBoxProps) {
  const [draft, setDraft] = useState(search);
  // The box follows `search`, so Clear filters empties it.
  const [lastSearch, setLastSearch] = useState(search);
  // Except for a search this box sent itself: more may be typed by the time
  // it comes back. Once back it is forgotten, so a later search equal to it
  // is followed (mame-curator-1283).
  const [sent, setSent] = useState<string | null>(null);
  if (search !== lastSearch) {
    setLastSearch(search);
    if (search === sent) setSent(null);
    else setDraft(search);
  }
  const [lastClears, setLastClears] = useState(clears);
  if (clears !== lastClears) {
    setLastClears(clears);
    setDraft(search);
    setSent(null);
  }

  useEffect(() => {
    if (draft === search) return;
    const id = setTimeout(() => {
      setSent(draft);
      onSearch(draft);
    }, DEBOUNCE_MS);
    return () => clearTimeout(id);
    // Only a new draft re-arms the timer: the parent's callback is a new
    // function on every render and would restart it in a loop.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft]);

  return (
    <div className={cn("flex flex-col", className)}>
      <Label htmlFor="filters-search">
        {strings.library.filters.searchLabel}
      </Label>
      <div className="relative">
        <Search
          className="pointer-events-none absolute left-2 top-2.5 h-4 w-4 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          id="filters-search"
          type="search"
          placeholder={strings.library.filters.searchPlaceholder}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          className="pl-8"
        />
      </div>
    </div>
  );
}
