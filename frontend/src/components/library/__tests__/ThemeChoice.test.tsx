/** mame-curator-1292 §4.6 — imported themes in the theme menu. */
import { beforeEach, describe, expect, it } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { makeSavedTheme } from "@/components/layout/__tests__/_themeFixtures";
import { ThemeProvider } from "@/components/layout/ThemeProvider";
import { config } from "@/pages/__tests__/_settingsPageFixtures";
import { strings } from "@/strings";
import { HttpResponse, http, server } from "@/test/handlers";
import { renderWithClient } from "@/test/renderWithClient";
import { ThemeChoice } from "../ThemeChoice";

const words = strings.themeFiles;
const NEON = makeSavedTheme("a".repeat(16), "Neon");
let patches: unknown[];
let ui: typeof config.ui;

beforeEach(() => {
  patches = [];
  ui = { ...config.ui, theme: "dark", custom_theme: NEON.id };
  server.use(
    http.get("/api/config", () => HttpResponse.json({ ...config, ui })),
    http.get("/api/themes", () => HttpResponse.json({ themes: [NEON] })),
    http.patch("/api/config", async ({ request }) => {
      const body = (await request.json()) as { ui: Partial<typeof ui> };
      patches.push(body);
      ui = { ...ui, ...body.ui };
      return HttpResponse.json({ ...config, ui });
    }),
  );
});

async function openMenu() {
  const { wrapper } = renderWithClient();
  render(
    <ThemeProvider>
      <ThemeChoice />
    </ThemeProvider>,
    { wrapper },
  );
  const user = userEvent.setup();
  await user.click(await screen.findByRole("button", { name: "Theme: Neon" }));
  return user;
}

describe("ThemeChoice", () => {
  it("lists the imported themes and marks the one in use", async () => {
    await openMenu();
    expect(await screen.findByText(words.yourThemes)).toBeInTheDocument();
    expect(screen.getByRole("menuitemradio", { name: "Neon" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    expect(screen.getByRole("menuitemradio", { name: "Dark" })).toHaveAttribute(
      "aria-checked",
      "false",
    );
  });

  it("tries an imported theme on, and hands the focus back after", async () => {
    const user = await openMenu();
    await user.click(
      await screen.findByRole("menuitemradio", { name: "Neon" }),
    );
    const goBack = await screen.findByRole("button", {
      name: words.preview.goBack,
    });
    await waitFor(() => expect(goBack).toHaveFocus());
    expect(patches).toEqual([]);
    await user.click(goBack);
    expect(screen.getByRole("button", { name: "Theme: Neon" })).toHaveFocus();
  });

  it("applies a built-in at once and drops the imported theme", async () => {
    const user = await openMenu();
    await user.click(
      await screen.findByRole("menuitemradio", { name: "Light" }),
    );
    await waitFor(() =>
      expect(patches).toEqual([{ ui: { custom_theme: null, theme: "light" } }]),
    );
    expect(
      await screen.findByRole("button", { name: "Theme: Light" }),
    ).toBeVisible();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
