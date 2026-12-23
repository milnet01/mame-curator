import { useRef } from "react";
import { Palette } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { strings } from "@/strings";
import { ThemeNameSchema, type SavedTheme, type ThemeName } from "@/api/types";

interface ThemeSwitcherProps {
  value: ThemeName;
  /** The imported theme in use; `value` is then its base. */
  imported?: SavedTheme;
  /** The user's imported themes. */
  themes?: readonly SavedTheme[];
  onChange: (theme: ThemeName) => void;
  /** Called once the menu has closed, with the button that opened it. */
  onPickImported?: (
    theme: SavedTheme,
    opener: HTMLButtonElement | null,
  ) => void;
}

// mame-curator-1251 (RR-07-3): the schema's own list, in its order.
const THEME_ORDER = ThemeNameSchema.options;

export function ThemeSwitcher({
  value,
  imported,
  themes = [],
  onChange,
  onPickImported,
}: ThemeSwitcherProps) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const picked = useRef<SavedTheme | null>(null);

  const themeName = imported ? imported.theme.name : strings.themes[value];

  const pick = (next: string) => {
    const theme = themes.find((t) => t.id === next);
    if (theme) picked.current = theme;
    else onChange(next as ThemeName);
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          ref={triggerRef}
          variant="outline"
          size="sm"
          aria-label={strings.a11y.themeSwitcher(themeName)}
        >
          <Palette className="mr-2 h-4 w-4" aria-hidden="true" />
          {themeName}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        onCloseAutoFocus={(event) => {
          // The preview takes the focus, so it starts only when the closing
          // menu can no longer take it back.
          const theme = picked.current;
          if (!theme) return;
          picked.current = null;
          event.preventDefault();
          onPickImported?.(theme, triggerRef.current);
        }}
      >
        <DropdownMenuRadioGroup
          value={imported?.id ?? value}
          onValueChange={pick}
        >
          {THEME_ORDER.map((theme) => (
            <DropdownMenuRadioItem key={theme} value={theme}>
              {strings.themes[theme]}
            </DropdownMenuRadioItem>
          ))}
          {themes.length > 0 && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuLabel>
                {strings.themeFiles.yourThemes}
              </DropdownMenuLabel>
              {themes.map(({ id, theme }) => (
                <DropdownMenuRadioItem key={id} value={id}>
                  {theme.name}
                </DropdownMenuRadioItem>
              ))}
            </>
          )}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
