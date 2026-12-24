/**
 * The Library with one game in the cart, and a stand-in for the copy's event
 * stream.
 */
import { beforeEach, expect, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import type { QueryClient } from "@tanstack/react-query";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { LIBRARY_VIEW_KEY } from "@/lib/libraryView";
import { strings } from "@/strings";
import { http, HttpResponse, server } from "@/test/handlers";
import type { ReactElement } from "react";
import { LibraryPage } from "../LibraryPage";
import {
  libraryPageBaseHandlers,
  makeFakeCart,
  makeGamesPage,
  renderLibraryPageTree,
} from "./_libraryPageFixtures";
import { config as appConfig } from "./_settingsPageFixtures";

export class MockEventSource {
  static instances: MockEventSource[] = [];
  static CLOSED = 2;
  onmessage: ((ev: MessageEvent) => void) | null = null;
  onerror: ((ev: Event) => void) | null = null;
  onopen: ((ev: Event) => void) | null = null;
  readyState = 1;
  constructor() {
    MockEventSource.instances.push(this);
  }
  emit(event: string, payload: Record<string, unknown> = {}) {
    this.onmessage?.(
      new MessageEvent("message", {
        data: JSON.stringify({ event, payload, ts: new Date().toISOString() }),
      }),
    );
  }
  close() {
    this.readyState = MockEventSource.CLOSED;
  }
}

type Policy = "always" | "on_success" | "never";

export function serve(policy: Policy | "config-pending") {
  server.use(
    http.get("/api/config", () =>
      policy === "config-pending"
        ? new Promise<never>(() => {})
        : HttpResponse.json({
            ...appConfig,
            ui: { ...appConfig.ui, cart_clear_on_copy: policy },
          }),
    ),
    http.get("/api/games", () => HttpResponse.json(makeGamesPage([]))),
    http.post("/api/games/validate", () =>
      HttpResponse.json({ existing: ["pacman"], missing: [], total_bytes: 0 }),
    ),
    http.post("/api/copy/start", () => HttpResponse.json({ job_id: "job-1" })),
    ...libraryPageBaseHandlers(),
  );
}

let queries: QueryClient;
export function renderTree(ui: ReactElement) {
  queries = renderLibraryPageTree(ui).qc;
}

export function renderPage() {
  // mame-curator-1282 (RC30-08-1): a copy's end takes out the entries it
  // sent, so games added during the copy stay.
  const takeOut = vi.fn();
  const cart = {
    ...makeFakeCart(),
    items: [{ shortName: "pacman" }],
    removeAll: takeOut,
  };
  renderTree(
    <LibraryPage
      cart={cart}
      cartExpanded={false}
      onCartExpandedChange={() => {}}
    />,
  );
  return { takeOut };
}

export const copyButton = () =>
  screen.findByRole("button", { name: strings.library.actions.copy });

export async function startCopy(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await copyButton());
  await screen.findByRole("dialog");
  return MockEventSource.instances[0];
}

/** Waits for the config, and for all else the page asks for as it opens. */
export async function configLoaded() {
  await waitFor(() => {
    expect(queries.getQueryData(["config"])).toBeDefined();
    expect(queries.isFetching()).toBe(0);
  });
}

export function setUpLibraryCopy() {
  beforeEach(() => {
    MockEventSource.instances = [];
    vi.stubGlobal("EventSource", MockEventSource);
    localStorage.setItem(LIBRARY_VIEW_KEY, "full");
    vi.mocked(toast.success).mockClear();
    vi.mocked(toast.error).mockClear();
    vi.mocked(toast.warning).mockClear();
  });
}
