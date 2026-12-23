import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/api/client";
import {
  SavedThemeSchema,
  ThemeCheckSchema,
  ThemesListingSchema,
  type SavedTheme,
  type ThemeCheck,
  type ThemesListing,
} from "@/api/types";
import { useApiQuery } from "@/hooks/useApi";

const THEMES_KEY = ["themes"] as const;
const THEMES_URL = "/api/themes";

/** The themes the user imported, by name (mame-curator-1292 §4.4). */
export function useThemes({ enabled = true }: { enabled?: boolean } = {}) {
  return useApiQuery<ThemesListing>(
    THEMES_KEY,
    THEMES_URL,
    ThemesListingSchema,
    { enabled },
  );
}

/** Asks whether a theme file's text may be imported; saves nothing. */
export function useThemeCheck() {
  return useMutation({
    mutationFn: (text: string) =>
      apiRequest<ThemeCheck>(`${THEMES_URL}/check`, ThemeCheckSchema, {
        method: "POST",
        body: { text },
      }),
  });
}

export function useThemeSave() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (text: string) =>
      apiRequest<SavedTheme>(THEMES_URL, SavedThemeSchema, {
        method: "POST",
        body: { text },
      }),
    onSuccess: async (saved) => {
      // Stored at once, so the page never shows its base for a moment while
      // the list is read again.
      await qc.cancelQueries({ queryKey: THEMES_KEY });
      qc.setQueryData<ThemesListing>(THEMES_KEY, (old) => ({
        themes: [
          ...(old?.themes ?? []).filter((t) => t.id !== saved.id),
          saved,
        ],
      }));
    },
    // After a failure too: the server may have saved it and lost the reply.
    onSettled: () => void qc.invalidateQueries({ queryKey: THEMES_KEY }),
  });
}

export function useThemeDelete() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiRequest<ThemesListing>(
        `${THEMES_URL}/${encodeURIComponent(id)}`,
        ThemesListingSchema,
        { method: "DELETE" },
      ),
    onSuccess: async (listing) => {
      await qc.cancelQueries({ queryKey: THEMES_KEY });
      qc.setQueryData(THEMES_KEY, listing);
    },
    // Another tab may have deleted it first.
    onError: () => void qc.invalidateQueries({ queryKey: THEMES_KEY }),
  });
}
