/**
 * mame-curator-1144 INV-3, 4, 5, 6, 13 — walking the guide's steps.
 */
import { describe, expect, it, vi } from "vitest";
import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CART_STORAGE_KEY } from "@/hooks/useCart";
import { strings } from "@/strings";
import { http, HttpResponse, server } from "@/test/handlers";
import { config as appConfig } from "./_settingsPageFixtures";
import {
  g,
  MockEventSource,
  useHandlers,
  renderGuide,
  heading,
  press,
  keepCompilations,
  keepLanguages,
  walkToCheck,
  expectExit,
  expectBack,
  setUpGuideSteps,
} from "./_guideStepsFixtures";

setUpGuideSteps();

describe("GuidePage steps", () => {
  it("INV-3: every step has an exit, and every step but the first and Copying has Back", async () => {
    useHandlers();
    const user = userEvent.setup();
    renderGuide();

    await heading(g.which.heading);
    expectExit();
    expect(screen.queryByRole("button", { name: g.back })).toBeNull();

    await press(user, g.which.group);
    await heading(g.chooseGroup.heading);
    expectExit();
    expectBack();

    await press(user, g.back);
    await press(user, g.which.type);
    await heading(g.chooseType.heading);
    expectExit();
    expectBack();

    await press(user, "Maze");
    await heading(g.compilations.heading);
    expectExit();
    expectBack();

    await press(user, keepCompilations);
    await heading(g.languages.heading);
    expectExit();
    expectBack();

    await press(user, keepLanguages);
    await heading(/This finds 2 games/);
    expectExit();
    expectBack();

    await press(user, g.finds.copyThese);
    await heading(g.where.heading);
    expectExit();
    expectBack();

    await press(user, g.where.yes);
    await heading(g.check.heading);
    expectExit();
    expectBack();

    await press(user, g.check.start);
    await heading(g.copying.heading);
    expectExit();
    expect(screen.queryByRole("button", { name: g.back })).toBeNull();
  });

  it("numbers the steps out of 7 for every game and out of 8 for a group", async () => {
    useHandlers();
    const user = userEvent.setup();
    renderGuide();
    await heading(g.which.heading);
    expect(screen.getByText("Step 1")).toBeInTheDocument();

    await press(user, g.which.everything);
    await heading(g.compilations.heading);
    expect(screen.getByText("Step 2 of 7")).toBeInTheDocument();
    await press(user, keepCompilations);
    await heading(g.languages.heading);
    expect(screen.getByText("Step 3 of 7")).toBeInTheDocument();
    await press(user, keepLanguages);
    await heading(/This finds/);
    expect(screen.getByText("Step 4 of 7")).toBeInTheDocument();

    // Back to languages, then compilations, then past "every game", which
    // unchooses it, so a group counts its own step.
    await press(user, g.back);
    await heading(g.languages.heading);
    await press(user, g.back);
    await heading(g.compilations.heading);
    await press(user, g.back);
    await press(user, g.which.group);
    await heading(g.chooseGroup.heading);
    expect(screen.getByText("Step 2 of 8")).toBeInTheDocument();
    await press(user, /Best of 1992/);
    await heading(g.compilations.heading);
    expect(screen.getByText("Step 3 of 8")).toBeInTheDocument();
    await press(user, keepCompilations);
    await heading(g.languages.heading);
    expect(screen.getByText("Step 4 of 8")).toBeInTheDocument();
  });

  it("states the number of games and their size", async () => {
    useHandlers();
    const user = userEvent.setup();
    renderGuide();
    await press(user, g.which.everything);
    await press(user, keepCompilations);
    await press(user, keepLanguages);
    expect(await heading("This finds 2 games, about 3.0 GB.")).toBeVisible();
  });

  it("INV-4: a full run leaves the cart exactly as it was", async () => {
    const cart = JSON.stringify([{ shortName: "dkong" }]);
    localStorage.setItem(CART_STORAGE_KEY, cart);
    useHandlers();
    const user = userEvent.setup();
    renderGuide();

    await walkToCheck(user);
    await press(user, g.check.start);
    await heading(g.copying.heading);
    act(() =>
      MockEventSource.instances[0].emit("job_finished", { status: "OK" }),
    );
    await heading(g.copying.finishedHeading);

    expect(localStorage.getItem(CART_STORAGE_KEY)).toBe(cart);
  });

  it("INV-5: every game sends no year filter, and the names reach the start", async () => {
    const seen = useHandlers();
    const user = userEvent.setup();
    renderGuide();
    await walkToCheck(user);
    await press(user, g.check.start);
    await heading(g.copying.heading);

    expect(seen.games.length).toBeGreaterThan(0);
    for (const url of seen.games) {
      expect(url.searchParams.has("year_min")).toBe(false);
      expect(url.searchParams.has("year_max")).toBe(false);
    }
    expect(seen.starts).toEqual([
      {
        selected_names: ["pacman", "galaga"],
        conflict_strategy: "APPEND",
        append_decisions: {},
      },
    ]);
  });

  it("INV-5: a tile sends its own year bounds and no others", async () => {
    const seen = useHandlers();
    const user = userEvent.setup();
    renderGuide();
    await press(user, g.which.group);
    await press(user, /Best of 1992/);
    await press(user, keepCompilations);
    await press(user, keepLanguages);
    await press(user, g.finds.copyThese);
    await heading(g.where.heading);

    expect(seen.games.length).toBeGreaterThan(0);
    for (const url of seen.games) {
      expect(url.searchParams.get("year_min")).toBe("1992");
      expect(url.searchParams.get("year_max")).toBe("1992");
    }
  });

  it("INV-6: the dry run and the start both send APPEND", async () => {
    const seen = useHandlers();
    const user = userEvent.setup();
    renderGuide();
    await walkToCheck(user);
    await press(user, g.check.start);
    await heading(g.copying.heading);

    expect(seen.dryRuns).toHaveLength(1);
    expect(seen.dryRuns[0]).toMatchObject({ conflict_strategy: "APPEND" });
    expect(seen.starts[0]).toMatchObject({ conflict_strategy: "APPEND" });
  });

  it("offers a look through the games, carrying the selection to the Library", async () => {
    useHandlers();
    const user = userEvent.setup();
    renderGuide();
    await press(user, g.which.type);
    await press(user, "Maze");
    await press(user, keepCompilations);
    await press(user, keepLanguages);
    await press(user, g.finds.lookThrough);
    const where = await screen.findByTestId("where");
    expect(where.textContent).toBe("/");
    expect(JSON.parse(where.dataset.state ?? "null")).toEqual({
      guideSelection: { kind: "genre", genre: "Maze" },
    });
  });

  it("a group with no games says so and offers only Back", async () => {
    useHandlers();
    server.use(
      http.get("/api/games", () =>
        HttpResponse.json({
          items: [],
          page: 1,
          page_size: 1,
          total: 0,
          total_bytes: 0,
        }),
      ),
    );
    const user = userEvent.setup();
    renderGuide();
    await press(user, g.which.type);
    await press(user, "Maze");
    await press(user, keepCompilations);
    await press(user, keepLanguages);
    await heading(g.finds.heading(0, ""));
    expect(
      screen.queryByRole("button", { name: g.finds.copyThese }),
    ).toBeNull();
    expect(
      screen.queryByRole("button", { name: g.finds.lookThrough }),
    ).toBeNull();
    expectBack();
  });

  it("mame-curator-1288: a new folder takes the playlist that sat in the old one", async () => {
    const seen = useHandlers();
    server.use(
      http.get("/api/config", () =>
        HttpResponse.json({
          ...appConfig,
          paths: {
            ...appConfig.paths,
            dest_roms: "/mnt/old",
            retroarch_playlist: "/mnt/old/mame.lpl",
          },
        }),
      ),
      http.get("/api/fs/home", () => HttpResponse.json({ path: "/home/me" })),
      http.get("/api/fs/drive-roots", () => HttpResponse.json({ roots: [] })),
      http.get("/api/fs/allowed-roots", () => HttpResponse.json({ roots: [] })),
      http.get("/api/fs/roots", () => HttpResponse.json({ roots: [] })),
      http.get("/api/fs/list", ({ request }) =>
        HttpResponse.json({
          path: new URL(request.url).searchParams.get("path"),
          parent: null,
          entries: [
            {
              name: "dest",
              path: "/mnt/dest",
              is_dir: true,
              hidden: false,
              size: null,
              mtime: "2026-05-01T00:00:00Z",
            },
          ],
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
    const dialog = await screen.findByRole("dialog");
    await user.click(
      await within(dialog).findByRole("button", { name: /^dest/ }),
    );
    await user.click(
      within(dialog).getByRole("button", {
        name: strings.settings.fsBrowserUseDirectory,
      }),
    );
    await vi.waitFor(() => expect(seen.patches).toHaveLength(1));
    expect(seen.patches[0]).toEqual({
      paths: {
        dest_roms: "/mnt/dest",
        retroarch_playlist: "/mnt/dest/mame.lpl",
      },
    });
  });

  it("INV-13: a chosen folder saves through PATCH /api/config, and a sandboxed folder asks first", async () => {
    const seen = useHandlers();
    server.use(
      http.get("/api/fs/home", () => HttpResponse.json({ path: "/home/me" })),
      http.get("/api/fs/drive-roots", () => HttpResponse.json({ roots: [] })),
      http.get("/api/fs/allowed-roots", () => HttpResponse.json({ roots: [] })),
      http.get("/api/fs/roots", () => HttpResponse.json({ roots: [] })),
      http.get("/api/fs/list", ({ request }) => {
        const path = new URL(request.url).searchParams.get("path");
        if (path === "/mnt/dest") {
          return HttpResponse.json(
            { code: "fs_sandboxed", detail: "outside", fields: [] },
            { status: 403 },
          );
        }
        return HttpResponse.json({ path, parent: null, entries: [] });
      }),
    );
    const user = userEvent.setup();
    renderGuide();
    await press(user, g.which.everything);
    await press(user, keepCompilations);
    await press(user, keepLanguages);
    await press(user, g.finds.copyThese);
    await press(user, g.where.choose);

    // The folder is outside the allowlist, so FsBrowser's own grant shows.
    expect(
      await screen.findByText(strings.settings.fsGrantTitle),
    ).toBeVisible();
    await user.click(
      screen.getByRole("button", { name: strings.common.cancel }),
    );

    // Past the grant, a save goes through the same route as Settings.
    server.use(
      http.get("/api/fs/list", () =>
        HttpResponse.json({ path: "/mnt/dest", parent: null, entries: [] }),
      ),
    );
    await press(user, g.where.choose);
    await press(user, strings.settings.fsBrowserUseDirectory);
    await vi.waitFor(() => expect(seen.patches).toHaveLength(1));
    // mame-curator-1248 (CR-10-1): only the folder that changed.
    expect(seen.patches[0]).toEqual({ paths: { dest_roms: "/mnt/dest" } });
  });
});
