import { ThemeSwitcher } from "@/components/library/ThemeSwitcher";
import { useConfig, useConfigPatch } from "@/hooks/useConfig";
import { useThemePreview } from "@/hooks/useThemePreview";
import { useThemes } from "@/hooks/useThemes";

/** The theme menu, wired up: a built-in applies at once, an imported theme is
 *  tried on first (mame-curator-1292 §4.6). */
export function ThemeChoice() {
  const ui = useConfig().data?.ui;
  const themes = useThemes().data?.themes;
  const patch = useConfigPatch();
  const preview = useThemePreview();

  return (
    <ThemeSwitcher
      value={ui?.theme ?? "dark"}
      imported={themes?.find((t) => t.id === ui?.custom_theme)}
      themes={themes}
      onChange={(theme) => {
        preview.stop();
        patch.mutate({ ui: { custom_theme: null, theme } });
      }}
      onPickImported={({ id, theme, warnings }, opener) =>
        preview.start(
          { theme, warnings, replaces: false, source: { id } },
          opener,
        )
      }
    />
  );
}
