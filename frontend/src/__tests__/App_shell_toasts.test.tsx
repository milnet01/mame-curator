/**
 * mame-curator-1280 (RC30-06-2, RC30-06-3): the toasts sit inside an error
 * boundary of their own, and before the settings load they use the app's
 * dark theme, not the system's.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router";

import { ShellWithPalette } from "@/App";
import { GUIDE_SEEN_KEY } from "@/lib/guideState";
import { libraryPageBaseHandlers } from "@/pages/__tests__/_libraryPageFixtures";
import { strings } from "@/strings";
import { HttpResponse, http, server } from "@/test/handlers";

const toasterThemes: string[] = [];
let toastCrashes = true;

vi.mock("@/components/ui/sonner", () => ({
  Toaster: ({ theme }: { theme: string }) => {
    toasterThemes.push(theme);
    return null;
  },
}));

vi.mock("@/components/UpdateStartupToast", () => ({
  UpdateStartupToast: () => {
    if (toastCrashes) throw new Error("startup toast broke");
    return null;
  },
}));

beforeEach(() => {
  toasterThemes.length = 0;
  toastCrashes = true;
  localStorage.setItem(GUIDE_SEEN_KEY, "true");
  server.use(...libraryPageBaseHandlers());
  // A later call, so this answers ahead of the base handlers' /api/config.
  server.use(
    http.get("/api/config", () =>
      HttpResponse.json(
        { code: "boom", detail: "it broke", fields: [] },
        { status: 500 },
      ),
    ),
  );
});

function renderShell() {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/"]}>
        <ShellWithPalette />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return client;
}

describe("the shell's toasts", () => {
  it("a crashing startup toast leaves the rest of the app up", async () => {
    renderShell();
    await waitFor(() =>
      expect(screen.getByText("startup toast broke")).toBeInTheDocument(),
    );
    expect(screen.getByRole("main")).toBeInTheDocument();
    expect(
      screen.getAllByText(strings.errors.genericTitle).length,
    ).toBeGreaterThan(0);
  });

  it("use the dark theme while the settings have not loaded", async () => {
    // A crash would take the toasts down with it before the settings fail.
    toastCrashes = false;
    const client = renderShell();
    expect(toasterThemes[0]).toBe("dark");
    await waitFor(() =>
      expect(client.getQueryState(["config"])?.status).toBe("error"),
    );
    await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
    expect(toasterThemes.at(-1)).toBe("dark");
  });
});
