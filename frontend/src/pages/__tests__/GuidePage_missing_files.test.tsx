/**
 * mame-curator-1144 §4.4 — the guide says which helper files are missing, what
 * that changes, and links to the Settings tab that adds each one.
 */
import { beforeEach, describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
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

const g = strings.guide;
const m = g.missing;
const present = { path: "/ref/file", exists: true, loaded: true };
const absent = { path: "", exists: false, loaded: false };
const unreadable = { path: "/ref/file", exists: true, loaded: false };
type Files = typeof setupCheckFixture.reference_files;

const ALL_PRESENT: Files = {
  catver: present,
  languages: present,
  bestgames: present,
  mature: present,
  series: present,
  listxml: present,
};

function useHandlers({
  missing = {},
  cloneofMapSize = 100,
  // The one card below; a larger total would never finish fetching.
  total = 1,
  dryRunCounts = {},
}: {
  missing?: Partial<Files>;
  cloneofMapSize?: number;
  total?: number;
  dryRunCounts?: Record<string, number>;
} = {}) {
  server.use(
    http.get("/api/setup/check", () =>
      HttpResponse.json({
        ...setupCheckFixture,
        reference_files: { ...ALL_PRESENT, ...missing },
        cloneof_map_size: cloneofMapSize,
      }),
    ),
    http.get("/api/games", () =>
      HttpResponse.json({
        items:
          total > 0
            ? [makeGameCard({ short_name: "pacman", description: "Pac-Man" })]
            : [],
        page: 1,
        page_size: 500,
        total,
        total_bytes: 1024 ** 3,
      }),
    ),
    http.post("/api/copy/dry-run", () =>
      HttpResponse.json({
        counts: {
          selected: 1,
          bios: 0,
          missing_source: 0,
          already_copied: 0,
          new: 1,
          not_in_playlist: 0,
          ...dryRunCounts,
        },
        summary: {
          dest_writable: true,
          free_space_gap_bytes: 1000,
          existing_playlist: false,
        },
      }),
    ),
    ...libraryPageBaseHandlers(),
  );
}

function renderGuide() {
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
  return userEvent.setup();
}

const heading = (name: string | RegExp) =>
  screen.findByRole("heading", { name });
const press = async (user: UserEvent, name: string | RegExp) =>
  user.click(await screen.findByRole("button", { name }));
const keepCompilations = new RegExp(`^${g.compilations.no}`);
const keepLanguages = new RegExp(`^${g.languages.keepAll}`);
const expectLink = (name: string, tab: string) =>
  expect(screen.getByRole("link", { name })).toHaveAttribute(
    "href",
    `/settings?tab=${tab}`,
  );

async function walkToFinds(user: UserEvent) {
  await press(user, g.which.everything);
  await press(user, keepCompilations);
  await press(user, keepLanguages);
  await heading(/^This finds/);
}

beforeEach(() => localStorage.clear());

describe("the guide with helper files missing", () => {
  it("says nothing when every file is there", async () => {
    useHandlers();
    const user = renderGuide();
    await heading(g.which.heading);
    expect(screen.queryByText(m.listxml)).toBeNull();
    expect(screen.queryByText(m.lists)).toBeNull();

    await walkToFinds(user);
    expect(screen.queryByText(m.listxml)).toBeNull();
    await press(user, g.finds.copyThese);
    await press(user, g.where.yes);
    await heading(g.check.heading);
    expect(screen.queryByText(m.biosUnknown)).toBeNull();
  });

  it("names both on the first step, each with a way to add it", async () => {
    useHandlers({
      missing: { listxml: absent, catver: absent },
      cloneofMapSize: 0,
    });
    renderGuide();
    await heading(g.which.heading);
    expect(screen.getByText(m.listxml)).toBeInTheDocument();
    expect(screen.getByText(m.lists)).toBeInTheDocument();
    expectLink(m.addListxml, "paths");
    expectLink(m.getLists, "updates");
  });

  it.each(["catver", "languages", "bestgames", "mature"] as const)(
    "names the reference files when only %s is missing",
    async (file) => {
      useHandlers({ missing: { [file]: absent } });
      renderGuide();
      await heading(g.which.heading);
      expect(screen.getByText(m.lists)).toBeInTheDocument();
      expect(screen.queryByText(m.listxml)).toBeNull();
    },
  );

  it("counts a file that is there but could not be read as missing", async () => {
    useHandlers({ missing: { catver: unreadable } });
    renderGuide();
    await heading(g.which.heading);
    expect(screen.getByText(m.lists)).toBeInTheDocument();
  });

  it("says nothing about a listxml moved after its data was read", async () => {
    useHandlers({ missing: { listxml: absent }, cloneofMapSize: 100 });
    renderGuide();
    await heading(g.which.heading);
    expect(screen.queryByText(m.listxml)).toBeNull();
  });

  it("counts a listxml that gave no clone data as missing", async () => {
    useHandlers({ cloneofMapSize: 0 });
    renderGuide();
    await heading(g.which.heading);
    expect(screen.getByText(m.listxml)).toBeInTheDocument();
  });

  it("repeats the listxml note beside the count, and warns about BIOS before Start", async () => {
    useHandlers({ missing: { listxml: absent }, cloneofMapSize: 0 });
    const user = renderGuide();
    await walkToFinds(user);
    expect(screen.getByText(m.listxml)).toBeInTheDocument();
    expectLink(m.addListxml, "paths");

    await press(user, g.finds.copyThese);
    await press(user, g.where.yes);
    await heading(g.check.heading);
    expect(screen.getByText(m.biosUnknown)).toBeInTheDocument();
  });

  it("does not warn about BIOS when nothing would be copied", async () => {
    useHandlers({
      missing: { listxml: absent },
      cloneofMapSize: 0,
      dryRunCounts: { new: 0, already_copied: 1 },
    });
    const user = renderGuide();
    await walkToFinds(user);
    await press(user, g.finds.copyThese);
    await press(user, g.where.yes);
    await heading(g.check.nothingNewHeading);
    expect(screen.queryByText(m.biosUnknown)).toBeNull();
  });

  it("explains empty types, groups and languages", async () => {
    useHandlers({ missing: { catver: absent, languages: absent }, total: 0 });
    const user = renderGuide();
    await press(user, g.which.type);
    await heading(g.chooseType.heading);
    expect(screen.getByText(m.lists)).toBeInTheDocument();
    expect(screen.getByText(m.startsOver)).toBeInTheDocument();
    expectLink(m.getLists, "updates");

    await press(user, g.back);
    await press(user, g.which.group);
    await heading(g.chooseGroup.heading);
    expect(screen.getByText(m.lists)).toBeInTheDocument();

    await press(user, /^Beat 'em Ups/);
    await press(user, keepCompilations);
    await heading(g.languages.heading);
    expect(screen.getByText(m.languages)).toBeInTheDocument();
    expect(screen.queryByText(m.lists)).toBeNull();
  });
});
