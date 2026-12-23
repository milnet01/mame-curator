import { ThemeColorSchema, type ThemeFile, type ThemeName } from "@/api/types";

/** What the page is drawn in: a built-in by name, or an imported theme. */
export type ShownTheme = ThemeName | ThemeFile;

const IMPORTED_PROPERTIES = [
  ...ThemeColorSchema.options.map((color) => `--${color}`),
  "--radius",
];

/** The built-in theme an imported one builds on; a built-in's own name. */
export function baseOf(theme: ShownTheme): ThemeName {
  return typeof theme === "string" ? theme : theme.base;
}

/**
 * Mutates `<html data-theme>` so the matching `[data-theme]` block in
 * `index.css` cascades to every shadcn primitive. An imported theme's colours
 * go on top of that, as properties of `<html>` itself.
 *
 * The properties are removed one by one: `applyTextSize` keeps the text size
 * in the same `style` attribute. Single writer: the only caller is
 * `ThemeProvider`.
 */
export function applyTheme(theme: ShownTheme) {
  const root = document.documentElement;
  root.setAttribute("data-theme", baseOf(theme));
  if (typeof theme === "string") {
    for (const name of IMPORTED_PROPERTIES) root.style.removeProperty(name);
    return;
  }
  for (const color of ThemeColorSchema.options) {
    root.style.setProperty(`--${color}`, theme.colors[color]);
  }
  root.style.setProperty("--radius", `${theme.corner_radius / 16}rem`);
}
