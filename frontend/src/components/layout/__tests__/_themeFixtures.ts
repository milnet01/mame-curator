import { ThemeColorSchema, type SavedTheme, type ThemeFile } from "@/api/types";

/** An imported theme whose every colour is `color`. */
export function makeTheme(name: string, over: Partial<ThemeFile> = {}) {
  const colors = Object.fromEntries(
    ThemeColorSchema.options.map((c) => [c, "#123456"]),
  ) as ThemeFile["colors"];
  return {
    format: 1,
    name,
    base: "dark",
    corner_radius: 8,
    colors,
    ...over,
  } satisfies ThemeFile;
}

export function makeSavedTheme(
  id: string,
  name: string,
  over: Partial<ThemeFile> = {},
): SavedTheme {
  return { id, theme: makeTheme(name, over), warnings: [] };
}
