/**
 * The guide on a server with two games, and the walk through its steps.
 */
import { afterEach, beforeEach, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, useLocation } from "react-router";
import { strings } from "@/strings";
import { http, HttpResponse, server } from "@/test/handlers";
import { GuidePage } from "../GuidePage";
import {
  libraryPageBaseHandlers,
  makeGameCard,
  setupCheckFixture,
} from "./_libraryPageFixtures";
import { config as appConfig } from "./_settingsPageFixtures";

export const g = strings.guide;

export class MockEventSource {
  static instances: MockEventSource[] = [];
  static CLOSED = 2;
  onmessage: ((ev: MessageEvent) => void) | null = null;
  onerror: ((ev: Event) => void) | null = null;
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

export const REPORT = {
  counts: {
    selected: 2,
    bios: 1,
    missing_source: 0,
    already_copied: 0,
    new: 2,
    not_in_playlist: 0,
  },
  summary: {
    dest_writable: true,
    free_space_gap_bytes: 1000,
    existing_playlist: false,
  },
};

interface Recorded {
  games: URL[];
  dryRuns: unknown[];
  starts: unknown[];
  patches: unknown[];
}

export function useHandlers(report: typeof REPORT = REPORT): Recorded {
  const seen: Recorded = { games: [], dryRuns: [], starts: [], patches: [] };
  server.use(
    http.get("/api/setup/check", () => HttpResponse.json(setupCheckFixture)),
    http.get("/api/library/facets", () =>
      HttpResponse.json({
        genres: ["Maze"],
        publishers: [],
        developers: [],
        letters: [],
      }),
    ),
    http.get("/api/games", ({ request }) => {
      seen.games.push(new URL(request.url));
      return HttpResponse.json({
        items: [
          makeGameCard({ short_name: "pacman", description: "Pac-Man" }),
          makeGameCard({ short_name: "galaga", description: "Galaga" }),
        ],
        page: 1,
        page_size: 500,
        total: 2,
        total_bytes: 3 * 1024 ** 3,
      });
    }),
    http.post("/api/copy/dry-run", async ({ request }) => {
      seen.dryRuns.push(await request.json());
      return HttpResponse.json(report);
    }),
    http.post("/api/copy/start", async ({ request }) => {
      seen.starts.push(await request.json());
      return HttpResponse.json({ job_id: "job-1" });
    }),
    http.post("/api/copy/abort", () =>
      HttpResponse.json({
        job_id: "job-1",
        state: "terminating",
        started_at: new Date().toISOString(),
        files_done: 0,
        files_total: 2,
        bytes_done: 0,
        bytes_total: 2,
      }),
    ),
    http.patch("/api/config", async ({ request }) => {
      seen.patches.push(await request.json());
      return HttpResponse.json(appConfig);
    }),
    // Last: MSW uses the first match, so the overrides above win.
    ...libraryPageBaseHandlers(),
  );
  return seen;
}

// eslint-disable-next-line react-refresh/only-export-components -- a test helper: fast refresh never loads it
function Where() {
  const location = useLocation();
  return (
    <div data-testid="where" data-state={JSON.stringify(location.state)}>
      {location.pathname}
    </div>
  );
}

export function renderGuide() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/start"]}>
        <GuidePage />
        <Where />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

export const heading = (name: string | RegExp) =>
  screen.findByRole("heading", { name });
export const press = async (user: UserEvent, name: string | RegExp) =>
  user.click(await screen.findByRole("button", { name }));
/** mame-curator-1216: the button also says which answer is in use. */
export const keepCompilations = new RegExp(`^${g.compilations.no}`);
/** mame-curator-1217: the fixture keeps every language, so this moves on. */
export const keepLanguages = new RegExp(`^${g.languages.keepAll}`);

export async function walkToCheck(user: UserEvent) {
  await press(user, g.which.everything);
  await press(user, keepCompilations);
  await press(user, keepLanguages);
  await press(user, g.finds.copyThese);
  await press(user, g.where.yes);
  await heading(g.check.heading);
}

export const expectExit = () =>
  expect(screen.getByRole("link", { name: g.exit })).toHaveAttribute(
    "href",
    "/",
  );
export const expectBack = () =>
  expect(screen.getByRole("button", { name: g.back })).toBeInTheDocument();

export function setUpGuideSteps() {
  beforeEach(() => {
    localStorage.clear();
    MockEventSource.instances = [];
    vi.stubGlobal("EventSource", MockEventSource);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });
}
