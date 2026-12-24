/**
 * mame-curator-1216, 1217 — the guide saves whether to hide compilations and
 * which languages to keep.
 */
import { describe, expect, it } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { strings } from "@/strings";
import { http, HttpResponse, server } from "@/test/handlers";
import { makeGameCard } from "./_libraryPageFixtures";
import { config as appConfig } from "./_settingsPageFixtures";
import {
  g,
  useHandlers,
  renderGuide,
  heading,
  press,
  keepCompilations,
  keepLanguages,
  expectExit,
  expectBack,
  setUpGuideSteps,
} from "./_guideStepsFixtures";

setUpGuideSteps();

describe("GuidePage's saved answers", () => {
  it("mame-curator-1216: hiding compilations saves the answer before counting", async () => {
    const seen = useHandlers();
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    server.use(
      http.patch("/api/config", async ({ request }) => {
        seen.patches.push(await request.json());
        await held;
        return HttpResponse.json(appConfig);
      }),
    );
    const user = userEvent.setup();
    renderGuide();
    await press(user, g.which.everything);
    await heading(g.compilations.heading);
    expectExit();
    expectBack();

    await press(user, new RegExp(`^${g.compilations.yes}`));
    await waitFor(() => expect(seen.patches).toHaveLength(1));
    await heading(g.compilations.heading);
    release();
    await press(user, keepLanguages);
    await heading(/This finds/);
    expect(seen.patches).toEqual([{ filters: { drop_multigame: true } }]);
  });

  it("mame-curator-1216: a saved answer counts the games again", async () => {
    useHandlers();
    const user = userEvent.setup();
    renderGuide();
    await press(user, g.which.everything);
    await press(user, keepCompilations);
    await press(user, keepLanguages);
    await heading(/This finds 2 games/);
    await press(user, g.back);
    await press(user, g.back);
    server.use(
      http.get("/api/games", () =>
        HttpResponse.json({
          items: [
            makeGameCard({ short_name: "pacman", description: "Pac-Man" }),
          ],
          page: 1,
          page_size: 500,
          total: 1,
          total_bytes: 1024 ** 3,
        }),
      ),
    );
    await press(user, new RegExp(`^${g.compilations.yes}`));
    await press(user, keepLanguages);
    expect(await heading(/This finds 1 game,/)).toBeVisible();
  });

  it("mame-curator-1217: ticked languages are saved, in the list's order, before counting", async () => {
    const seen = useHandlers();
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    server.use(
      http.patch("/api/config", async ({ request }) => {
        seen.patches.push(await request.json());
        await held;
        return HttpResponse.json(appConfig);
      }),
    );
    const user = userEvent.setup();
    renderGuide();
    await press(user, g.which.everything);
    await press(user, keepCompilations);
    await heading(g.languages.heading);
    expect(screen.getByText("Step 3 of 7")).toBeInTheDocument();
    expect(
      await screen.findByRole("button", { name: keepLanguages }),
    ).toHaveTextContent(strings.guide.settings.inUse);

    await press(user, /^Japanese/);
    await press(user, /^English/);
    expect(screen.getByRole("button", { name: /^English/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("button", { name: /^English/ })).toHaveTextContent(
      g.languages.chosen,
    );
    await press(user, g.languages.done);
    await waitFor(() => expect(seen.patches).toHaveLength(1));
    await heading(g.languages.heading);
    release();
    await heading(/This finds/);
    expect(seen.patches).toEqual([
      {
        filters: {
          keep_languages: ["English", "Japanese"],
        },
      },
    ]);
  });

  it("mame-curator-1217: Keep every language saves an empty list", async () => {
    const seen = useHandlers();
    const kept = { ...appConfig.filters, keep_languages: ["English"] };
    server.use(
      http.get("/api/config", () =>
        HttpResponse.json({ ...appConfig, filters: kept }),
      ),
    );
    const user = userEvent.setup();
    renderGuide();
    await press(user, g.which.everything);
    await press(user, keepCompilations);
    await heading(g.languages.heading);
    expect(
      await screen.findByRole("button", { name: /^English/ }),
    ).toHaveAttribute("aria-pressed", "true");

    await press(user, keepLanguages);
    await heading(/This finds/);
    expect(seen.patches).toEqual([{ filters: { keep_languages: [] } }]);
  });

  it("mame-curator-1217: languages already in use move on without saving", async () => {
    const seen = useHandlers();
    const user = userEvent.setup();
    renderGuide();
    await press(user, g.which.everything);
    await press(user, keepCompilations);
    await screen.findByRole("button", { name: /^English/ });
    await press(user, g.languages.done);
    await heading(/This finds/);
    expect(seen.patches).toEqual([]);
  });

  it("mame-curator-1217: saved languages count the games again", async () => {
    useHandlers();
    const user = userEvent.setup();
    renderGuide();
    await press(user, g.which.everything);
    await press(user, keepCompilations);
    await press(user, keepLanguages);
    await heading(/This finds 2 games/);
    await press(user, g.back);
    server.use(
      http.get("/api/games", () =>
        HttpResponse.json({
          items: [
            makeGameCard({ short_name: "pacman", description: "Pac-Man" }),
          ],
          page: 1,
          page_size: 500,
          total: 1,
          total_bytes: 1024 ** 3,
        }),
      ),
    );
    await press(user, /^English/);
    await press(user, g.languages.done);
    expect(await heading(/This finds 1 game,/)).toBeVisible();
  });

  it("mame-curator-1217: a failed language save stays on the step and says so", async () => {
    useHandlers();
    server.use(
      http.patch("/api/config", () =>
        HttpResponse.json(
          { detail: "disk full", code: "boom", fields: [] },
          { status: 500 },
        ),
      ),
    );
    const user = userEvent.setup();
    renderGuide();
    await press(user, g.which.everything);
    await press(user, keepCompilations);
    await press(user, /^English/);
    await press(user, g.languages.done);
    expect(await screen.findByRole("alert")).toHaveTextContent("disk full");
    expect(
      screen.getByRole("heading", { name: g.languages.heading }),
    ).toBeInTheDocument();
  });

  it("mame-curator-1216: an answer already in use moves on without saving", async () => {
    const seen = useHandlers();
    const user = userEvent.setup();
    renderGuide();
    await press(user, g.which.everything);
    await press(user, keepCompilations);
    await press(user, keepLanguages);
    await heading(/This finds/);
    expect(seen.patches).toEqual([]);
  });

  it("mame-curator-1216: a failed save stays on the step and says so", async () => {
    useHandlers();
    server.use(
      http.patch("/api/config", () =>
        HttpResponse.json(
          { detail: "disk full", code: "boom", fields: [] },
          { status: 500 },
        ),
      ),
    );
    const user = userEvent.setup();
    renderGuide();
    await press(user, g.which.everything);
    await press(user, new RegExp(`^${g.compilations.yes}`));
    expect(await screen.findByRole("alert")).toHaveTextContent("disk full");
    expect(
      screen.getByRole("heading", { name: g.compilations.heading }),
    ).toBeInTheDocument();
  });
});
