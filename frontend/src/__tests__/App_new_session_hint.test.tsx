/**
 * mame-curator-1291: "New session" opens the Library with a message saying
 * what to do there. Four seconds is too short to read it at large text.
 */
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router";
import { toast } from "sonner";

import { ShellWithPalette } from "@/App";
import { GUIDE_SEEN_KEY } from "@/lib/guideState";
import { libraryPageBaseHandlers } from "@/pages/__tests__/_libraryPageFixtures";
import { strings } from "@/strings";
import { http, HttpResponse, server } from "@/test/handlers";
import { preloadPages } from "@/test/preloadPages";

preloadPages();

beforeEach(() => {
  // jsdom has no matchMedia, and the shell's Toaster reads it.
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
  localStorage.setItem(GUIDE_SEEN_KEY, "true");
  server.use(
    ...libraryPageBaseHandlers(),
    http.get("/api/sessions", () =>
      HttpResponse.json({ active: null, sessions: {} }),
    ),
    http.get("/api/help/index", () => HttpResponse.json({ topics: [] })),
    http.get("/api/updates/check", () => HttpResponse.json({})),
  );
});

afterEach(() => vi.restoreAllMocks());

it("the new session message stays until the user closes it", async () => {
  const message = vi.spyOn(toast, "message");
  const user = userEvent.setup();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={["/sessions"]}>
        <ShellWithPalette />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  await user.click(
    await screen.findByRole("button", {
      name: strings.sessions.actions.newSession,
    }),
  );
  expect(message).toHaveBeenCalledWith(
    strings.sessions.newSessionHint,
    expect.objectContaining({ duration: Infinity, closeButton: true }),
  );
});
