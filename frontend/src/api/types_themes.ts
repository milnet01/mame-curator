/**
 * API types for the built-in and the imported themes.
 * `types.ts` says how they are kept true.
 */

export type ThemeName =
  "dark" | "light" | "double_dragon" | "pacman" | "sf2" | "neogeo";

export type ThemeBase = "dark" | "light";

/** Every colour of a theme, named as in `index.css`. */
export type ThemeColor =
  | "background"
  | "foreground"
  | "card"
  | "card-foreground"
  | "popover"
  | "popover-foreground"
  | "primary"
  | "primary-foreground"
  | "secondary"
  | "secondary-foreground"
  | "muted"
  | "muted-foreground"
  | "accent"
  | "accent-foreground"
  | "destructive"
  | "destructive-foreground"
  | "border"
  | "input"
  | "ring";

export interface ThemeFile {
  format: 1;
  name: string;
  base: ThemeBase;
  corner_radius: number;
  colors: Record<ThemeColor, string>;
}

export interface ThemeImport {
  text: string;
}

export interface ThemeWarning {
  text: ThemeColor;
  on: ThemeColor;
  ratio: number;
}

export interface ThemeCheck {
  theme: ThemeFile;
  warnings: ThemeWarning[];
  replaces: boolean;
}

export interface SavedTheme {
  id: string;
  theme: ThemeFile;
  warnings: ThemeWarning[];
}

export interface ThemesListing {
  themes: SavedTheme[];
}
