/**
 * Shared fixtures for LibraryPage integration tests (mame-curator-1100 /
 * -1102 loading-state regressions).
 *
 * Leading-underscore filename = not a test file; Vitest discovery skips
 * this module. `LibraryPage_loading_state.test.tsx` imports the `render`
 * wrapper + fixed-shape API payloads from here.
 *
 * `LibraryPage` fans out to five queries on mount (config, sessions,
 * facets, setup-check, review-state) that every render needs satisfied —
 * `msw`'s `onUnhandledRequest: 'error'` (src/test/setup.ts) throws on
 * anything left unmocked, which would abort the render before either
 * regression's assertion. This file supplies minimal-but-schema-valid
 * responses for all five so a test file only has to `server.use(...)`
 * the one endpoint its scenario cares about (`/api/games` or
 * `/api/games/:name/alternatives`).
 */
import type { ReactElement } from "react";
import { render as rtlRender } from "@testing-library/react";
import type { RenderOptions } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router";

import { http, HttpResponse } from "@/test/handlers";
import type { GameCard } from "@/api/types";
import type { UseCartResult } from "@/hooks/useCart";
import { LIBRARY_VIEW_KEY } from "@/lib/libraryView";
import { config as appConfig } from "./_settingsPageFixtures";

/** A cart with nothing in it and every mutator a stable no-op. */
export function makeFakeCart(): UseCartResult {
  return {
    items: [],
    // A method, so a copy of this cart with other `items` reads those.
    read() {
      return this.items;
    },
    has: () => false,
    add: () => "added",
    remove: () => {},
    removeAll: () => {},
    toggle: () => "added",
    addAll: () => ({ added: 0, truncated: 0 }),
    setVariant: () => {},
    clear: () => {},
    isStorageBroken: false,
  };
}

/** Schema-valid `GET /api/setup/check` body — RetroArch left unconfigured;
 *  irrelevant to both regressions, just needs to parse. */
export const setupCheckFixture = {
  config_present: true,
  paths: {
    source_roms: {
      path: "/mnt/roms",
      exists: true,
      readable: true,
      writable: true,
      dat_parses: null,
    },
    source_dat: {
      path: "/mnt/dat.xml",
      exists: true,
      readable: true,
      writable: false,
      dat_parses: true,
    },
    dest_roms: {
      path: "/mnt/dest",
      exists: true,
      readable: true,
      writable: true,
      dat_parses: null,
    },
  },
  reference_files: {
    catver: { path: "", exists: false, loaded: false },
    languages: { path: "", exists: false, loaded: false },
    bestgames: { path: "", exists: false, loaded: false },
    mature: { path: "", exists: false, loaded: false },
    series: { path: "", exists: false, loaded: false },
    listxml: { path: "", exists: false, loaded: false },
  },
  cloneof_map_size: 0,
  listxml_build: null,
  retroarch_configured: false,
  setup_required: false,
  app_version: "1.3.0",
};

/**
 * Register the five always-needed handlers `LibraryPage` fires on
 * mount (everything except `/api/games` and the per-game alternatives
 * endpoint, which each test scenario owns). Call once per test via
 * `server.use(...libraryPageBaseHandlers())`.
 */
export function libraryPageBaseHandlers() {
  return [
    http.get("/api/config", () => HttpResponse.json(appConfig)),
    http.get("/api/sessions", () =>
      HttpResponse.json({ active: null, sessions: {} }),
    ),
    http.get("/api/library/facets", () =>
      HttpResponse.json({
        genres: [],
        publishers: [],
        developers: [],
        letters: [],
      }),
    ),
    http.get("/api/setup/check", () => HttpResponse.json(setupCheckFixture)),
    http.get("/api/state", () => HttpResponse.json({ entries: {} })),
  ];
}

/** A `GamesPage` envelope wrapping the given items. */
export function makeGamesPage(items: GameCard[]) {
  return {
    items,
    page: 1,
    page_size: 200,
    total: items.length,
    total_bytes: 0,
  };
}

export function makeGameCard(
  overrides: Pick<GameCard, "short_name" | "description"> & Partial<GameCard>,
): GameCard {
  return {
    year: 1980,
    manufacturer: "Namco",
    publisher: "Midway",
    developer: "Namco",
    badges: [],
    picture: null,
    ...overrides,
  };
}

/** A handler whose promise never settles — the query stays `isPending`
 *  for the lifetime of the test, same as a slow backend the user is
 *  still waiting on. */
export function hangingGet(url: string) {
  return http.get(url, () => new Promise(() => {}));
}

export function renderLibraryPageTree(
  ui: ReactElement,
  options?: RenderOptions & { initialPath?: string; initialState?: unknown },
) {
  const { initialPath = "/", initialState, ...rtlOptions } = options ?? {};
  // mame-curator-1144: simple is the default view; these tests are of today's
  // full page unless a test has chosen a view itself.
  if (localStorage.getItem(LIBRARY_VIEW_KEY) === null) {
    localStorage.setItem(LIBRARY_VIEW_KEY, "full");
  }
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const view = rtlRender(
    <QueryClientProvider client={qc}>
      <MemoryRouter
        initialEntries={[{ pathname: initialPath, state: initialState }]}
      >
        {ui}
      </MemoryRouter>
    </QueryClientProvider>,
    rtlOptions,
  );
  return { ...view, qc };
}
