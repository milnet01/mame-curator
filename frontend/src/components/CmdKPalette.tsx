import { useMemo } from "react";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { useReturnFocus } from "@/hooks/useReturnFocus";
import { strings } from "@/strings";

// FP27 A5: dropped 'games' and 'settings'. Zero production producers
// ever populated those sections; only test fixtures did. Re-adding
// them is a one-line per call-site change. See docs/specs/FP27-zombie-features-data-integrity.md § A5.
// eslint-disable-next-line react-refresh/only-export-components -- SECTION_ORDER is the post-FP27 contract surface; A5 test imports it
export const SECTION_ORDER = ["actions", "help"] as const;
/** mame-curator-1251 (RR-08-5): the sections, from `SECTION_ORDER` alone. */
export type CmdKSection = (typeof SECTION_ORDER)[number];

export interface CmdKItem {
  id: string;
  section: CmdKSection;
  label: string;
  value: string;
  /** Optional secondary text shown after the label. */
  hint?: string;
}

interface CmdKPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  items: CmdKItem[];
  onSelect: (value: string, item: CmdKItem) => void;
}

export function CmdKPalette({
  open,
  onOpenChange,
  items,
  onSelect,
}: CmdKPaletteProps) {
  // FP11 § B7: pre-bucket once per items-prop change so the palette
  // doesn't pay an O(items × sections) cost per keystroke. Memoised
  // off `items` identity — caller is expected to keep the array
  // stable across renders.
  const grouped = useMemo(() => {
    const out = Object.fromEntries(
      SECTION_ORDER.map((section) => [section, [] as CmdKItem[]]),
    ) as Record<CmdKSection, CmdKItem[]>;
    for (const item of items) out[item.section].push(item);
    return out;
  }, [items]);

  // mame-curator-1160: the palette opens from a hotkey or a button, never a
  // Radix trigger, so Radix had nowhere to send focus back to. Remember what
  // had focus when it opened. If that control has gone (a chosen page
  // replaced it), the page's main area takes focus instead.
  const focusOpener = useReturnFocus(open);
  const returnFocus = (e: Event) => {
    e.preventDefault();
    focusOpener(document.getElementById("main"));
  };

  const handleSelect = (id: string) => {
    const picked = items.find((i) => i.id === id);
    if (!picked) return;
    onSelect(picked.value, picked);
    onOpenChange(false);
  };

  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      title={strings.app.name}
      onCloseAutoFocus={returnFocus}
    >
      <CommandInput placeholder={strings.cmdK.placeholder} />
      <CommandList>
        <CommandEmpty>{strings.cmdK.emptyHint}</CommandEmpty>
        {SECTION_ORDER.map((section) =>
          grouped[section].length === 0 ? null : (
            <CommandGroup
              key={section}
              heading={strings.cmdK.sections[section]}
            >
              {grouped[section].map((item) => (
                // cmdk's fuzzy matcher scores `value`, so it is the opaque
                // id: a route-shaped value (`/settings/paths`) would leak
                // into the search. Free text matches on `keywords`.
                <CommandItem
                  key={item.id}
                  value={item.id}
                  keywords={[
                    item.label,
                    ...(item.hint ? [item.hint] : []),
                    strings.cmdK.sections[item.section],
                  ]}
                  onSelect={handleSelect}
                >
                  <span>{item.label}</span>
                  {item.hint && (
                    <span className="ml-auto text-xs text-muted-foreground">
                      {item.hint}
                    </span>
                  )}
                </CommandItem>
              ))}
            </CommandGroup>
          ),
        )}
      </CommandList>
    </CommandDialog>
  );
}
