/**
 * mame-curator-1280 (RC30-06-1): once the page has reloaded for a missing
 * page file, Try again cannot fetch it, so the panel offers a reload the
 * user starts. Its own file: React.lazy keeps a page's load for the whole
 * module, so App_page_file_lost's pending reload would hang this test.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router";

import { ShellWithPalette } from "@/App";
import { GUIDE_SEEN_KEY } from "@/lib/guideState";
import { PAGE_RELOAD_KEY } from "@/lib/lazyPage";
import { libraryPageBaseHandlers } from "@/pages/__tests__/_libraryPageFixtures";
import { strings } from "@/strings";
import { HttpResponse, http, server } from "@/test/handlers";

vi.mock("@/pages/StatsPage", () => {
  throw new TypeError("Failed to fetch dynamically imported module");
});

beforeEach(() => {
  // jsdom has no matchMedia, and the shell's Toaster reads it.
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
  localStorage.setItem(GUIDE_SEEN_KEY, "true");
  sessionStorage.setItem(PAGE_RELOAD_KEY, "1");
  server.use(
    ...libraryPageBaseHandlers(),
    // The server answers, so only the reload already made keeps the panel up.
    http.head("/", () => new HttpResponse(null)),
    http.get("/api/updates/check", () => HttpResponse.json({})),
    http.get("/api/stats", () =>
      HttpResponse.json({
        by_genre: {},
        by_decade: {},
        by_publisher: {},
        by_driver_status: {},
        total_bytes: 0,
      }),
    ),
  );
});

describe("a page whose file is still missing after the reload", () => {
  it("offers Reload the page", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={["/stats"]}>
          <ShellWithPalette />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(
      await screen.findByRole("button", { name: strings.common.reloadPage }),
    ).toBeInTheDocument();
  });
});
