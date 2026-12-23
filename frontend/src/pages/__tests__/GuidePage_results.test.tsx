/**
 * mame-curator-1144 — the guide is honest and audible. Backing out sticks,
 * each result is in a live region, and a heading says how a step came out.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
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
import { config as appConfig } from "./_settingsPageFixtures";

vi.mock("sonner", () => ({
  toast: { error: vi.fn(), success: vi.fn() },
}));

import { toast } from "sonner";

const g = strings.guide;

const REPORT = {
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

const gamesPage = (names: string[]) => ({
  items: names.map((short_name) =>
    makeGameCard({ short_name, description: short_name }),
  ),
  page: 1,
  page_size: 500,
  total: names.length,
  total_bytes: 1024,
});

function useHandlers(report: Report = {}) {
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

function deferred() {
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { held, release };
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
  return client;
}

const heading = (name: string | RegExp) =>
  screen.findByRole("heading", { name });
const press = async (user: UserEvent, name: string | RegExp) =>
  user.click(await screen.findByRole("button", { name }));
/** mame-curator-1216: the button also says which answer is in use. */
const keepCompilations = new RegExp(`^${g.compilations.no}`);
/** mame-curator-1217: the fixture keeps every language, so this moves on. */
const keepLanguages = new RegExp(`^${g.languages.keepAll}`);
const button = (name: string) => screen.queryByRole("button", { name });

async function walkToCheck(user: UserEvent) {
  await press(user, g.which.everything);
  await press(user, keepCompilations);
  await press(user, keepLanguages);
  await press(user, g.finds.copyThese);
  await press(user, g.where.yes);
}

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal(
    "EventSource",
    class {
      close() {}
    },
  );
});

describe("INV-5: backing out of the name fetch sticks", () => {
  it("a stale fetch neither moves the guide nor changes the list", async () => {
    const starts = useHandlers();
    const { held, release } = deferred();
    let stale: AbortSignal | undefined;
    server.use(
      http.get("/api/games", async ({ request }) => {
        const url = new URL(request.url);
        if (url.searchParams.get("page_size") === "1") {
          return HttpResponse.json(gamesPage(["pacman"]));
        }
        if (!stale) {
          stale = request.signal;
          await held;
          return HttpResponse.json(gamesPage(["pacman"]));
        }
        return HttpResponse.json(gamesPage(["galaga"]));
      }),
    );
    const user = userEvent.setup();
    renderGuide();

    await press(user, g.which.everything);
    await press(user, keepCompilations);
    await press(user, keepLanguages);
    await press(user, g.finds.copyThese);
    await waitFor(() => expect(stale).toBeDefined());
    await press(user, g.back);
    // A cancelled fetch cannot answer, however late its reply is.
    await waitFor(() => expect(stale?.aborted).toBe(true));
    await press(user, g.back);
    await press(user, g.back);
    await press(user, g.which.group);
    await press(user, strings.library.featured.tiles[0].title);
    await press(user, keepCompilations);
    await press(user, keepLanguages);
    await heading(/This finds 1 game/);

    release();
    await press(user, g.finds.copyThese);
    await press(user, g.where.yes);
    await press(user, g.check.start);
    await waitFor(() => expect(starts).toHaveLength(1));
    expect(starts[0].selected_names).toEqual(["galaga"]);
  });
});

describe("a heading says how the step came out", () => {
  it("a failed count does not go on saying it is counting", async () => {
    useHandlers();
    server.use(
      http.get("/api/games", () =>
        HttpResponse.json(
          { code: "boom", detail: "it broke", fields: [] },
          { status: 500 },
        ),
      ),
    );
    const user = userEvent.setup();
    renderGuide();
    await press(user, g.which.everything);
    await press(user, keepCompilations);
    await press(user, keepLanguages);
    await heading(g.loadFailed);
    expect(screen.getByRole("alert")).toHaveTextContent("it broke");
  });

  it("a failed list of types says the server's reason", async () => {
    useHandlers();
    server.use(
      http.get("/api/library/facets", () =>
        HttpResponse.json(
          { code: "boom", detail: "it broke", fields: [] },
          { status: 500 },
        ),
      ),
    );
    const user = userEvent.setup();
    renderGuide();
    await press(user, g.which.type);
    await heading(g.chooseType.heading);
    expect(await screen.findByRole("alert")).toHaveTextContent("it broke");
  });

  it("a failed dry run is not ready to copy", async () => {
    useHandlers();
    server.use(
      http.post("/api/copy/dry-run", () =>
        HttpResponse.json(
          { code: "boom", detail: "it broke", fields: [] },
          { status: 500 },
        ),
      ),
    );
    const user = userEvent.setup();
    renderGuide();
    await walkToCheck(user);
    await heading(g.loadFailed);
    expect(screen.queryByRole("heading", { name: g.check.heading })).toBeNull();
  });

  it.each([
    ["nothing new", { counts: { new: 0 } }, g.check.nothingNewHeading],
    [
      "an unwritable folder",
      { summary: { dest_writable: false } },
      g.check.cannotStartHeading,
    ],
    [
      "too little space",
      { summary: { free_space_gap_bytes: -1 } },
      g.check.cannotStartHeading,
    ],
  ])("%s is not ready to copy", async (_name, report, expected) => {
    useHandlers(report);
    const user = userEvent.setup();
    renderGuide();
    await walkToCheck(user);
    await heading(expected);
    expect(button(g.check.start)).toBeNull();
  });

  it("is ready to copy only when Start is offered", async () => {
    useHandlers();
    const user = userEvent.setup();
    renderGuide();
    await walkToCheck(user);
    await heading(g.check.heading);
    expect(button(g.check.start)).toBeVisible();
  });
});

describe("the Check report", () => {
  it("is in a live region that is there before the report arrives", async () => {
    useHandlers();
    const { held, release } = deferred();
    server.use(
      http.post("/api/copy/dry-run", async () => {
        await held;
        return HttpResponse.json(REPORT);
      }),
    );
    const user = userEvent.setup();
    renderGuide();
    await walkToCheck(user);
    await heading(g.check.loadingHeading);
    const region = screen.getByRole("status");
    expect(region).toHaveTextContent("");

    release();

    await within(region).findByText(g.check.newGames(2));
    expect(region).toBeInTheDocument();
  });

  it.each([
    [3, 1, [g.check.bios(2), g.check.biosMissing(1)]],
    [2, 2, [g.check.biosMissing(2)]],
    [2, 0, [g.check.bios(2)]],
  ])(
    "with %i BIOS files and %i missing, promises only what will happen",
    async (bios, missing, lines) => {
      useHandlers({ counts: { bios, bios_missing_source: missing } });
      const user = userEvent.setup();
      renderGuide();
      await walkToCheck(user);
      await heading(g.check.heading);
      const shown = screen.getByRole("status").textContent;
      for (const line of lines) expect(shown).toContain(line);
      expect(shown?.match(/BIOS/g)).toHaveLength(lines.length);
    },
  );

  it("offers to add to the game list only when it can start", async () => {
    useHandlers({ counts: { new: 0 }, summary: { existing_playlist: true } });
    const user = userEvent.setup();
    renderGuide();
    await walkToCheck(user);
    await heading(g.check.nothingNewHeading);
    expect(screen.queryByText(g.check.existingPlaylist)).toBeNull();
  });

  it("still says it when Start is offered", async () => {
    useHandlers({ summary: { existing_playlist: true } });
    const user = userEvent.setup();
    renderGuide();
    await walkToCheck(user);
    await screen.findByText(g.check.existingPlaylist);
  });
});

describe("Start while it waits for its answer", () => {
  it("cannot be pressed twice, and leaves nowhere to lose its answer", async () => {
    const starts = useHandlers();
    const { held, release } = deferred();
    server.use(
      http.post("/api/copy/start", async () => {
        starts.push({ selected_names: [] });
        await held;
        return HttpResponse.json(
          { code: "boom", detail: "it broke", fields: [] },
          { status: 500 },
        );
      }),
    );
    const user = userEvent.setup();
    const client = renderGuide();
    await walkToCheck(user);
    await press(user, g.check.start);

    await screen.findByText(g.check.starting);
    expect(button(g.check.start)).toHaveAttribute("aria-disabled", "true");
    expect(button(g.back)).toBeNull();
    expect(screen.queryByRole("link", { name: g.exit })).toBeNull();
    await user.click(button(g.check.start)!);
    expect(client.isMutating()).toBe(1);

    release();

    expect(await screen.findByRole("alert")).toHaveTextContent("it broke");
    expect(button(g.check.start)).not.toHaveAttribute("aria-disabled");
    expect(button(g.back)).toBeVisible();
    expect(screen.getByRole("link", { name: g.exit })).toBeVisible();
    expect(screen.queryByText(g.check.starting)).toBeNull();
    expect(starts).toHaveLength(1);
  });
});

describe("a chosen folder", () => {
  function folderHandlers() {
    server.use(
      http.get("/api/fs/home", () => HttpResponse.json({ path: "/home/me" })),
      http.get("/api/fs/drive-roots", () => HttpResponse.json({ roots: [] })),
      http.get("/api/fs/allowed-roots", () => HttpResponse.json({ roots: [] })),
      http.get("/api/fs/list", () =>
        HttpResponse.json({ path: "/mnt/new", parent: null, entries: [] }),
      ),
    );
  }

  it("that is refused shows the actual reason on the step", async () => {
    useHandlers();
    folderHandlers();
    server.use(
      http.patch("/api/config", () =>
        HttpResponse.json(
          {
            code: "config_invalid",
            detail: "config validation failed",
            fields: [
              {
                loc: "paths.retroarch_playlist",
                msg: "parent directory does not exist",
                type: "path_not_found",
              },
            ],
          },
          { status: 422 },
        ),
      ),
    );
    const user = userEvent.setup();
    renderGuide();
    await press(user, g.which.everything);
    await press(user, keepCompilations);
    await press(user, keepLanguages);
    await press(user, g.finds.copyThese);
    await press(user, g.where.choose);
    await press(user, strings.settings.fsBrowserUseDirectory);

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(
      strings.errors.rejectedPath["paths.retroarch_playlist"],
    );
    expect(alert).not.toHaveTextContent(/below/);
  });

  it("INV-11: refuses the games folder as the destination, before any save", async () => {
    useHandlers();
    folderHandlers();
    let saves = 0;
    server.use(
      http.get("/api/config", () =>
        HttpResponse.json({
          ...appConfig,
          paths: {
            ...appConfig.paths,
            source_roms: appConfig.paths.dest_roms,
          },
        }),
      ),
      http.patch("/api/config", () => {
        saves += 1;
        return HttpResponse.json(appConfig);
      }),
    );
    const user = userEvent.setup();
    renderGuide();
    await press(user, g.which.everything);
    await press(user, keepCompilations);
    await press(user, keepLanguages);
    await press(user, g.finds.copyThese);
    await press(user, g.where.choose);
    await press(user, strings.settings.fsBrowserUseDirectory);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      g.setup.sameFolder,
    );
    expect(saves).toBe(0);
  });

  it("mame-curator-1165: a refused folder is said once, on the step", async () => {
    vi.mocked(toast.error).mockClear();
    useHandlers();
    folderHandlers();
    server.use(
      http.patch("/api/config", () =>
        HttpResponse.json(
          { code: "boom", detail: "it broke", fields: [] },
          { status: 500 },
        ),
      ),
    );
    const user = userEvent.setup();
    renderGuide();
    await press(user, g.which.everything);
    await press(user, keepCompilations);
    await press(user, keepLanguages);
    await press(user, g.finds.copyThese);
    await press(user, g.where.choose);
    await press(user, strings.settings.fsBrowserUseDirectory);

    await screen.findByRole("alert");
    expect(vi.mocked(toast.error)).not.toHaveBeenCalled();
  });

  it("mame-curator-1165: the save keeps the Yes button in the focus order", async () => {
    useHandlers();
    folderHandlers();
    server.use(http.patch("/api/config", () => new Promise(() => {})));
    const user = userEvent.setup();
    renderGuide();
    await press(user, g.which.everything);
    await press(user, keepCompilations);
    await press(user, keepLanguages);
    await press(user, g.finds.copyThese);
    await press(user, g.where.choose);
    await press(user, strings.settings.fsBrowserUseDirectory);

    const yes = await screen.findByRole("button", { name: g.where.yes });
    await waitFor(() => expect(yes).toHaveAttribute("aria-disabled", "true"));
    expect(yes).not.toBeDisabled();
  });

  it("mame-curator-1171: the picker is the large one", async () => {
    useHandlers();
    folderHandlers();
    const user = userEvent.setup();
    renderGuide();
    await press(user, g.which.everything);
    await press(user, keepCompilations);
    await press(user, keepLanguages);
    await press(user, g.finds.copyThese);
    await press(user, g.where.choose);

    expect(
      await screen.findByRole("button", {
        name: strings.settings.fsBrowserUseDirectory,
      }),
    ).toHaveClass("text-xl", "min-h-12");
  });

  it("mame-curator-1241: the picker is the simple one, like the other guides'", async () => {
    useHandlers();
    folderHandlers();
    const folder = (name: string) => ({
      name,
      path: `/mnt/new/${name}`,
      is_dir: true,
      hidden: name.startsWith("."),
      size: null,
      mtime: "2026-05-01T00:00:00Z",
    });
    server.use(
      http.get("/api/fs/allowed-roots", () =>
        HttpResponse.json({
          roots: [{ id: "a", path: "/data/app-folder", source: "config" }],
        }),
      ),
      http.get("/api/fs/roots", () => HttpResponse.json({ roots: [] })),
      http.get("/api/fs/list", () =>
        HttpResponse.json({
          path: "/mnt/new",
          parent: null,
          entries: [folder("games"), folder(".cache")],
        }),
      ),
    );
    const user = userEvent.setup();
    renderGuide();
    await press(user, g.which.everything);
    await press(user, keepCompilations);
    await press(user, keepLanguages);
    await press(user, g.finds.copyThese);
    await press(user, g.where.choose);

    await screen.findByRole("button", { name: /^games/ });
    expect(screen.queryByRole("button", { name: /^\.cache/ })).toBeNull();
    expect(
      screen.queryByRole("button", { name: "/data/app-folder" }),
    ).toBeNull();
  });

  it("that is saved is heard", async () => {
    useHandlers();
    folderHandlers();
    const saved = {
      ...appConfig,
      paths: { ...appConfig.paths, dest_roms: "/mnt/new" },
    };
    server.use(
      http.patch("/api/config", () => {
        server.use(http.get("/api/config", () => HttpResponse.json(saved)));
        return HttpResponse.json(saved);
      }),
    );
    const user = userEvent.setup();
    renderGuide();
    await press(user, g.which.everything);
    await press(user, keepCompilations);
    await press(user, keepLanguages);
    await press(user, g.finds.copyThese);
    await heading(g.where.heading);
    const region = await screen.findByRole("status");
    expect(region).toHaveTextContent(appConfig.paths.dest_roms);

    await press(user, g.where.choose);
    await press(user, strings.settings.fsBrowserUseDirectory);

    await waitFor(() => expect(region).toHaveTextContent("/mnt/new"));
  });
});

describe("the Where step's picker (mame-curator-1206)", () => {
  it("Cancel gives focus back to the button that opened it", async () => {
    useHandlers();
    const user = userEvent.setup();
    renderGuide();
    await press(user, g.which.everything);
    await press(user, keepCompilations);
    await press(user, keepLanguages);
    await press(user, g.finds.copyThese);
    await heading(g.where.heading);
    await press(user, g.where.choose);
    await press(user, strings.common.cancel);
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    // Past the frame on which the step would focus its heading.
    await new Promise((resolve) => requestAnimationFrame(resolve));
    await new Promise((resolve) => requestAnimationFrame(resolve));
    expect(screen.getByRole("button", { name: g.where.choose })).toHaveFocus();
  });
});

describe("Copy these while it fetches (mame-curator-1165)", () => {
  it("stays in the focus order, and ignores another press", async () => {
    useHandlers();
    const user = userEvent.setup();
    renderGuide();
    await press(user, g.which.everything);
    await press(user, keepCompilations);
    await press(user, keepLanguages);
    const copy = await screen.findByRole("button", { name: g.finds.copyThese });
    server.use(http.get("/api/games", () => new Promise(() => {})));
    const sent = vi.spyOn(globalThis, "fetch");
    await user.click(copy);
    await waitFor(() => expect(copy).toHaveAttribute("aria-disabled", "true"));
    expect(copy).not.toBeDisabled();
    await user.click(copy);
    const asked = sent.mock.calls.filter(([url]) =>
      String(url).startsWith("/api/games?"),
    );
    sent.mockRestore();
    expect(asked).toHaveLength(1);
  });
});

describe("words", () => {
  it("the BIOS warning has no jargon", () => {
    expect(strings.copy.biosWarning("sf2", "missing_from_listxml")).not.toMatch(
      /listxml/,
    );
  });

  it("the empty Library names no sidebar, which simple view lacks", () => {
    expect(strings.library.emptyHint).not.toMatch(/sidebar/);
  });
});
