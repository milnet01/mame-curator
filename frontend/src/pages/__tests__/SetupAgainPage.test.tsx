/**
 * mame-curator-1261 (spec mame-curator-1145 §4.6, INV-17 to INV-19) — the
 * setup questions run again from Settings. The first run is
 * GuidePage_setup.test.tsx; a real server is frontend/e2e/setup-again.spec.ts.
 */
import { describe, expect, it } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router";

import type { AppConfigResponse } from "@/api/types";
import { strings } from "@/strings";
import { http, HttpResponse, server } from "@/test/handlers";
import { SetupAgainPage } from "../SetupAgainPage";
import { setupCheckFixture } from "./_libraryPageFixtures";
import { config as baseConfig } from "./_settingsPageFixtures";

const s = strings.guide.setup;
const again = strings.guide.setupAgain;
const toSettings = strings.guide.settings.toSettings;
const HOME = "/home/me";
const inUse = {
  source_roms: `${HOME}/roms`,
  source_dat: `${HOME}/mame.xml`,
  dest_roms: `${HOME}/copied`,
  retroarch_playlist: `${HOME}/copied/mame.lpl`,
};
const entry = (name: string, is_dir: boolean) => ({
  name,
  path: `${HOME}/${name}`,
  is_dir,
  hidden: false,
  size: null,
  mtime: "2026-05-01T00:00:00Z",
});

/** Serves `paths` as the answers in use; a PATCH merges, or `reply` answers. */
function serve({
  paths = {},
  setupRequired = false,
  reply,
}: {
  paths?: Partial<AppConfigResponse["paths"]>;
  setupRequired?: boolean;
  reply?: () => Response | Promise<Response>;
} = {}) {
  let config: AppConfigResponse = {
    ...baseConfig,
    paths: { ...baseConfig.paths, ...inUse, ...paths },
  };
  const patches: unknown[] = [];
  server.use(
    http.get("/api/setup/check", () =>
      HttpResponse.json({
        ...setupCheckFixture,
        setup_required: setupRequired,
      }),
    ),
    http.get("/api/config", () => HttpResponse.json(config)),
    http.patch("/api/config", async ({ request }) => {
      const body = (await request.json()) as {
        paths: Partial<AppConfigResponse["paths"]>;
      };
      patches.push(body);
      if (reply) return reply();
      config = { ...config, paths: { ...config.paths, ...body.paths } };
      return HttpResponse.json(config);
    }),
    http.get("/api/fs/list", ({ request }) =>
      HttpResponse.json({
        path: new URL(request.url).searchParams.get("path"),
        parent: null,
        entries: [entry("new-place", true), entry("other.xml", false)],
      }),
    ),
    http.get("/api/setup/dat-check", ({ request }) =>
      HttpResponse.json({
        path: new URL(request.url).searchParams.get("path"),
        parses: true,
      }),
    ),
  );
  return patches;
}

function renderPage() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/settings/setup"]}>
        <Routes>
          <Route path="/settings/setup" element={<SetupAgainPage />} />
          <Route path="/settings" element={<p>all settings</p>} />
          <Route path="/start" element={<p>first setup</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return client;
}

const heading = (name: string) => screen.findByRole("heading", { name });
const press = async (user: UserEvent, name: string) =>
  user.click(await screen.findByRole("button", { name }));

async function pick(user: UserEvent, opener: string, row: RegExp) {
  await press(user, opener);
  const dialog = await screen.findByRole("dialog");
  await user.click(await within(dialog).findByRole("button", { name: row }));
  const use = within(dialog).queryByRole("button", {
    name: strings.settings.fsBrowserUseDirectory,
  });
  if (use) await user.click(use);
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
}

/** Keep the first two answers and stop on the last question. */
async function keepToLastStep(user: UserEvent) {
  await heading(s.games.chosenHeading);
  await press(user, s.games.yes);
  await heading(s.list.chosenHeading);
  await press(user, s.list.yes);
  await heading(s.dest.chosenHeading);
}

describe("the setup questions again (mame-curator-1261)", () => {
  it("INV-17: fills in every answer in use, and keeping them all saves nothing", async () => {
    const patches = serve();
    const user = userEvent.setup();
    renderPage();

    await heading(s.games.chosenHeading);
    expect(screen.getByText(again.intro)).toBeInTheDocument();
    for (const [words, answer] of [
      [s.games, inUse.source_roms],
      [s.list, inUse.source_dat],
      [s.dest, inUse.dest_roms],
    ] as const) {
      await heading(words.chosenHeading);
      expect(screen.getByText(answer)).toBeInTheDocument();
      expect(screen.getByText(strings.guide.settings.inUse)).toBeVisible();
      await press(user, words.yes);
    }
    await heading(strings.guide.settings.nothingChanged);
    expect(patches).toEqual([]);
  });

  it("INV-18: leaving on any question saves nothing", async () => {
    const patches = serve();
    const user = userEvent.setup();
    const client = renderPage();
    await heading(s.games.chosenHeading);
    expect(screen.getByRole("link", { name: toSettings })).toBeVisible();
    await pick(user, s.games.chooseAnother, /^new-place/);
    await press(user, s.games.yes);
    await heading(s.list.chosenHeading);
    expect(screen.getByRole("link", { name: toSettings })).toBeVisible();
    await press(user, s.list.yes);
    await heading(s.dest.chosenHeading);
    await user.click(screen.getByRole("link", { name: toSettings }));
    await screen.findByText("all settings");
    await waitFor(() => expect(client.isMutating()).toBe(0));
    expect(patches).toEqual([]);
  });

  it("INV-19: saves only what changed, and the playlist follows its folder", async () => {
    const patches = serve();
    const user = userEvent.setup();
    renderPage();
    await keepToLastStep(user);
    await pick(user, s.dest.chooseAnother, /^new-place/);
    expect(
      screen.queryByText(strings.guide.settings.inUse),
    ).not.toBeInTheDocument();
    await press(user, s.dest.yes);
    await heading(again.saved);
    expect(patches).toEqual([
      {
        paths: {
          dest_roms: `${HOME}/new-place`,
          retroarch_playlist: `${HOME}/new-place/mame.lpl`,
        },
      },
    ]);
    expect(screen.getByRole("link", { name: toSettings })).toBeVisible();
  });

  it("INV-19: a playlist kept somewhere else stays there", async () => {
    const patches = serve({
      paths: { retroarch_playlist: "/retroarch/playlists/mine.lpl" },
    });
    const user = userEvent.setup();
    renderPage();
    await keepToLastStep(user);
    await pick(user, s.dest.chooseAnother, /^new-place/);
    await press(user, s.dest.yes);
    await heading(again.saved);
    expect(patches).toEqual([{ paths: { dest_roms: `${HOME}/new-place` } }]);
  });

  it("goes back to the question a refused answer belongs to, and says why", async () => {
    serve({
      reply: () =>
        HttpResponse.json(
          {
            code: "config_invalid",
            detail: "config validation failed",
            fields: [
              {
                loc: "paths.source_dat",
                msg: s.notAGameList,
                type: "game_list_unreadable",
              },
            ],
          },
          { status: 422 },
        ),
    });
    const user = userEvent.setup();
    renderPage();
    await heading(s.games.chosenHeading);
    await press(user, s.games.yes);
    await pick(user, s.list.chooseAnother, /^other\.xml/);
    await press(user, s.list.yes);
    await press(user, s.dest.yes);
    await heading(s.list.chosenHeading);
    expect(screen.getByRole("alert")).toHaveTextContent(s.notAGameList);
    expect(screen.getByText(`${HOME}/other.xml`)).toBeInTheDocument();
  });

  it("keeps the way back to Settings while a save runs", async () => {
    let release = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    serve({
      reply: async () => {
        await held;
        return HttpResponse.json(baseConfig);
      },
    });
    const user = userEvent.setup();
    renderPage();
    await keepToLastStep(user);
    await pick(user, s.dest.chooseAnother, /^new-place/);
    await press(user, s.dest.yes);
    // No game list is being read, so the page does not say one is.
    await screen.findByText(strings.guide.settings.savingHeading);
    expect(screen.getByRole("link", { name: toSettings })).toBeVisible();
    release();
    await heading(again.saved);
  });

  it("sends a user whose games never loaded to the first setup", async () => {
    serve({ setupRequired: true });
    renderPage();
    await screen.findByText("first setup");
  });
});
