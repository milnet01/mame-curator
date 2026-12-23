/**
 * mame-curator-1292 §4.5 — the page's theme: a built-in, or an imported one on
 * top of its base. INV-10 and INV-11.
 */
import { beforeEach, describe, expect, it } from "vitest";
import { render, waitFor } from "@testing-library/react";

import { ThemeColorSchema, type SavedTheme } from "@/api/types";
import { ThemeProvider } from "@/components/layout/ThemeProvider";
import { applyTextSize } from "@/lib/textSize";
import { applyTheme } from "@/lib/theme";
import { config } from "@/pages/__tests__/_settingsPageFixtures";
import { HttpResponse, http, server } from "@/test/handlers";
import { renderWithClient } from "@/test/renderWithClient";
import { makeSavedTheme, makeTheme } from "./_themeFixtures";

const root = document.documentElement;
const NEON = makeSavedTheme("a".repeat(16), "Neon", {
  base: "light",
  corner_radius: 12,
});

beforeEach(() => {
  root.removeAttribute("style");
  root.removeAttribute("data-theme");
});

function importedProperties(): string[] {
  return [...root.style].filter((name) => name.startsWith("--"));
}

function serve(ui: Partial<typeof config.ui>, themes: SavedTheme[] | "fails") {
  server.use(
    http.get("/api/config", () =>
      HttpResponse.json({ ...config, ui: { ...config.ui, ...ui } }),
    ),
    http.get("/api/themes", () =>
      themes === "fails"
        ? HttpResponse.json(
            { code: "internal", detail: "broke", fields: [] },
            { status: 500 },
          )
        : HttpResponse.json({ themes }),
    ),
  );
  const { qc, wrapper } = renderWithClient();
  render(<ThemeProvider>page</ThemeProvider>, { wrapper });
  return qc;
}

describe("applyTheme", () => {
  it("sets every colour and the corners of an imported theme (INV-10)", () => {
    applyTheme(makeTheme("Neon", { base: "light", corner_radius: 12 }));
    expect(root).toHaveAttribute("data-theme", "light");
    for (const color of ThemeColorSchema.options) {
      expect(root.style.getPropertyValue(`--${color}`)).toBe("#123456");
    }
    expect(root.style.getPropertyValue("--radius")).toBe("0.75rem");
  });

  it("leaves no imported colour behind, and keeps the text size (INV-10)", () => {
    applyTextSize("largest");
    applyTheme(makeTheme("Neon"));
    applyTheme("pacman");
    expect(root).toHaveAttribute("data-theme", "pacman");
    expect(importedProperties()).toEqual([]);
    expect(root.style.fontSize).toBe("200%");
  });
});

describe("ThemeProvider", () => {
  it("draws the page in the imported theme that is chosen", async () => {
    serve({ theme: "light", custom_theme: NEON.id }, [NEON]);
    await waitFor(() =>
      expect(root.style.getPropertyValue("--card")).toBe("#123456"),
    );
    expect(root).toHaveAttribute("data-theme", "light");
  });

  it.each([
    ["no theme for the chosen id", []],
    ["a list that fails to load", "fails"],
  ] as const)("shows the base with %s (INV-11)", async (_, themes) => {
    const qc = serve(
      { theme: "light", custom_theme: NEON.id },
      themes === "fails" ? "fails" : [...themes],
    );
    await waitFor(() =>
      expect(qc.getQueryState(["themes"])?.status).toMatch(/success|error/),
    );
    await waitFor(() => expect(root).toHaveAttribute("data-theme", "light"));
    expect(importedProperties()).toEqual([]);
  });
});
