/**
 * The guide on a server whose dry run can be told what to report.
 */
import { beforeEach, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router";
import { strings } from "@/strings";
import { http, HttpResponse, server } from "@/test/handlers";
import { GuidePage } from "../GuidePage";
import {
  libraryPageBaseHandlers,
  makeGameCard,
  setupCheckFixture,
} from "./_libraryPageFixtures";

export const g = strings.guide;

export const REPORT = {
  counts: {
    selected: 2,
    bios: 0,
    bios_missing_source: 0,
    missing_source: 0,
    already_copied: 0,
    new: 2,
  },
  summary: {
    dest_writable: true,
    free_space_gap_bytes: 1000,
    existing_playlist: false,
  },
};

type Report = {
  counts?: Partial<typeof REPORT.counts>;
  summary?: Partial<typeof REPORT.summary>;
};

export const gamesPage = (names: string[]) => ({
  items: names.map((short_name) =>
    makeGameCard({ short_name, description: short_name }),
  ),
  page: 1,
  page_size: 500,
  total: names.length,
  total_bytes: 1024,
});

export function useHandlers(report: Report = {}) {
  const starts: { selected_names: string[] }[] = [];
  server.use(
    // A listxml in place, or the guide would add its own BIOS warning.
    http.get("/api/setup/check", () =>
      HttpResponse.json({
        ...setupCheckFixture,
        reference_files: {
          ...setupCheckFixture.reference_files,
          listxml: { path: "/ref/mame.xml", exists: true, loaded: true },
        },
        cloneof_map_size: 1,
      }),
    ),
    http.get("/api/games", ({ request }) => {
      const year = new URL(request.url).searchParams.get("year_min");
      return HttpResponse.json(gamesPage(year ? ["galaga"] : ["pacman"]));
    }),
    http.post("/api/copy/dry-run", () =>
      HttpResponse.json({
        counts: { ...REPORT.counts, ...report.counts },
        summary: { ...REPORT.summary, ...report.summary },
      }),
    ),
    http.post("/api/copy/start", async ({ request }) => {
      starts.push((await request.json()) as { selected_names: string[] });
      return HttpResponse.json({ job_id: "job-1" });
    }),
    ...libraryPageBaseHandlers(),
  );
  return starts;
}

export function deferred() {
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { held, release };
}

export function renderGuide() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/start"]}>
        <GuidePage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return client;
}

export const heading = (name: string | RegExp) =>
  screen.findByRole("heading", { name });
export const press = async (user: UserEvent, name: string | RegExp) =>
  user.click(await screen.findByRole("button", { name }));
/** mame-curator-1216: the button also says which answer is in use. */
export const keepCompilations = new RegExp(`^${g.compilations.no}`);
/** mame-curator-1217: the fixture keeps every language, so this moves on. */
export const keepLanguages = new RegExp(`^${g.languages.keepAll}`);
export const button = (name: string) => screen.queryByRole("button", { name });

export async function walkToCheck(user: UserEvent) {
  await press(user, g.which.everything);
  await press(user, keepCompilations);
  await press(user, keepLanguages);
  await press(user, g.finds.copyThese);
  await press(user, g.where.yes);
}

export function setUpGuideResults() {
  beforeEach(() => {
    localStorage.clear();
    vi.stubGlobal(
      "EventSource",
      class {
        close() {}
      },
    );
  });
}
