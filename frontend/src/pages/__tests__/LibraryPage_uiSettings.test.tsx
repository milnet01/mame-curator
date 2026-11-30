/**
 * mame-curator-1249 (CR-07-2): Settings' "Show alternatives indicator" and
 * "Default sort order" take effect. User decision 2026-11-11: make both work.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderHook, screen, waitFor } from "@testing-library/react";

import { LIBRARY_VIEW_KEY } from "@/lib/libraryView";
import { strings } from "@/strings";
import { http, HttpResponse, server } from "@/test/handlers";
import { renderWithClient } from "@/test/renderWithClient";
import { useConfigPatch } from "@/hooks/useConfig";
import { LibraryPage } from "../LibraryPage";
import {
  libraryPageBaseHandlers,
  makeFakeCart,
  makeGameCard,
  makeGamesPage,
  renderLibraryPageTree,
} from "./_libraryPageFixtures";
import { config } from "./_settingsPageFixtures";

// The grid draws only the cards in view, so it needs a size.
beforeEach(() => {
  localStorage.setItem(LIBRARY_VIEW_KEY, "full");
  for (const [prop, px] of [
    ["offsetHeight", 2000],
    ["offsetWidth", 1200],
    ["clientHeight", 2000],
    ["clientWidth", 1200],
  ] as const) {
    vi.spyOn(HTMLElement.prototype, prop, "get").mockReturnValue(px);
  }
});
afterEach(() => {
  vi.restoreAllMocks();
});

const contested = makeGameCard({
  short_name: "pacman",
  description: "Pac-Man",
  badges: ["contested"],
});

function renderPage(showIndicator: boolean) {
  server.use(
    http.get("/api/config", () =>
      HttpResponse.json({
        ...config,
        ui: { ...config.ui, show_alternatives_indicator: showIndicator },
      }),
    ),
    http.get("/api/games", () => HttpResponse.json(makeGamesPage([contested]))),
    ...libraryPageBaseHandlers(),
  );
  renderLibraryPageTree(
    <LibraryPage
      cart={makeFakeCart()}
      cartExpanded={false}
      onCartExpandedChange={() => {}}
    />,
  );
}

const mark = () => screen.queryByLabelText(strings.library.badges.contested);

describe("Settings' Library choices", () => {
  it("shows the other-versions mark when the setting is on", async () => {
    renderPage(true);
    await screen.findByTestId("library-grid");
    await waitFor(() => expect(mark()).toBeInTheDocument());
  });

  // Until Settings load, a card shows the mark, as the setting's default
  // does; so this waits for it to go once the setting is read.
  it("hides the other-versions mark when the setting is off", async () => {
    renderPage(false);
    await screen.findByText("Pac-Man");
    await waitFor(() => expect(mark()).not.toBeInTheDocument());
  });

  it("reloads the games when the default sort changes", async () => {
    server.use(http.patch("/api/config", () => HttpResponse.json(config)));
    const { qc, wrapper } = renderWithClient();
    qc.setQueryData(["games", "list", "q"], {});
    const { result } = renderHook(() => useConfigPatch(), { wrapper });
    result.current.mutate({ ui: { default_sort: "year" } });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(qc.getQueryState(["games", "list", "q"])?.isInvalidated).toBe(true);
  });
});
