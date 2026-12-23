import { createContext, useContext } from "react";
import type { ThemeFile, ThemeWarning } from "@/api/types";
import type { ShownTheme } from "@/lib/theme";

/** A theme to try on before choosing it (mame-curator-1292 §4.6). */
export interface ThemePreview {
  theme: ThemeFile;
  warnings: ThemeWarning[];
  /** Keeping it replaces a saved theme of the same name. */
  replaces: boolean;
  /** A file's text, saved only when the theme is kept, or a saved theme's id. */
  source: { text: string } | { id: string };
}

export interface ThemePreviewControls {
  /** What the page is drawn in now, previewed or saved. */
  shown: ShownTheme;
  /** `opener` gets the focus back when the preview ends. */
  start: (preview: ThemePreview, opener: HTMLElement | null) => void;
  /** Ends a preview, if there is one, and shows the saved theme. */
  stop: () => void;
}

/** Provided by `ThemeProvider`, which the whole app sits in. A component test
 *  without one gets the default: the dark theme, and no preview. */
export const ThemePreviewContext = createContext<ThemePreviewControls>({
  shown: "dark",
  start: () => {},
  stop: () => {},
});

export function useThemePreview(): ThemePreviewControls {
  return useContext(ThemePreviewContext);
}
