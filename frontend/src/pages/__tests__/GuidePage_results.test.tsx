/**
 * mame-curator-1144 — the guide is honest and audible. Backing out sticks,
 * each result is in a live region, and a heading says how a step came out.
 */
import { describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { strings } from "@/strings";
import { http, HttpResponse, server } from "@/test/handlers";
import {
  g,
  REPORT,
  gamesPage,
  useHandlers,
  deferred,
  renderGuide,
  heading,
  press,
  keepCompilations,
  keepLanguages,
  button,
  walkToCheck,
  setUpGuideResults,
} from "./_guideResultsFixtures";

vi.mock("sonner", () => ({
  toast: { error: vi.fn(), success: vi.fn() },
}));

setUpGuideResults();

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
