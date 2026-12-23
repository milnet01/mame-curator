/**
 * mame-curator-1145 INV-6, 7, 8, 9, 10, 11, 12 — the setup wizard. Real focus,
 * real picker and a real server are frontend/e2e/setup-wizard.spec.ts.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router";

import { GUIDE_SEEN_KEY } from "@/lib/guideState";
import { strings } from "@/strings";
import { http, HttpResponse, server } from "@/test/handlers";
import { GuidePage } from "../GuidePage";
import {
  libraryPageBaseHandlers,
  setupCheckFixture,
} from "./_libraryPageFixtures";
import { config as appConfig } from "./_settingsPageFixtures";

vi.mock("sonner", () => ({
  toast: { error: vi.fn(), success: vi.fn() },
  Toaster: () => null,
}));

import { toast } from "sonner";

const g = strings.guide;
const s = strings.guide.setup;
const HOME = "/home/me";
const entry = (name: string, is_dir: boolean) => ({
  name,
  path: `${HOME}/${name}`,
  is_dir,
  hidden: name.startsWith("."),
  size: null,
  mtime: "2026-05-01T00:00:00Z",
});

interface Seen {
  patches: { paths: Record<string, string> }[];
  gamesFetched: number;
  /** Every folder the picker asked to list, in order. */
  listed: string[];
}

type PatchReply = (body: { paths: Record<string, string> }) => Response;

/** A server in setup mode, until a PATCH reply says the games loaded. */
function useSetupServer(reply?: PatchReply): Seen {
  const seen: Seen = { patches: [], gamesFetched: 0, listed: [] };
  let setupRequired = true;
  server.use(
    http.get("/api/setup/check", () =>
      HttpResponse.json({
        ...setupCheckFixture,
        setup_required: setupRequired,
      }),
    ),
    http.get("/api/config", () => HttpResponse.json(appConfig)),
    http.patch("/api/config", async ({ request }) => {
      const body = (await request.json()) as {
        paths: Record<string, string>;
      };
      seen.patches.push(body);
      if (reply) return reply(body);
      setupRequired = false;
      return HttpResponse.json({ ...appConfig, setup_ended: true });
    }),
    http.get("/api/fs/home", () => HttpResponse.json({ path: HOME })),
    http.get("/api/fs/roots", () => HttpResponse.json({ roots: [] })),
    http.get("/api/fs/allowed-roots", () => HttpResponse.json({ roots: [] })),
    http.get("/api/fs/list", ({ request }) => {
      const path = new URL(request.url).searchParams.get("path");
      if (path) seen.listed.push(path);
      return HttpResponse.json({
        path,
        parent: path === HOME ? null : HOME,
        // The games folder holds the list too, as many users keep it.
        entries:
          path === HOME || path === `${HOME}/roms`
            ? [
                entry("roms", true),
                entry("copied", true),
                entry("mame.xml", false),
                entry("notes.xml", false),
              ]
            : [],
      });
    }),
    http.get("/api/setup/dat-check", ({ request }) => {
      const path = new URL(request.url).searchParams.get("path") ?? "";
      return HttpResponse.json({ path, parses: path.endsWith("mame.xml") });
    }),
    http.get("/api/library/facets", () =>
      HttpResponse.json({
        genres: [],
        publishers: [],
        developers: [],
        letters: [],
      }),
    ),
    ...libraryPageBaseHandlers(),
  );
  return seen;
}

function renderGuide() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/start"]}>
        <Routes>
          <Route path="/start" element={<GuidePage />} />
          <Route path="/" element={<p>the library</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return client;
}

const heading = (name: string) => screen.findByRole("heading", { name });
const press = async (user: UserEvent, name: string | RegExp) =>
  user.click(await screen.findByRole("button", { name }));

async function pickFolder(user: UserEvent, chooseLabel: string, name: string) {
  await press(user, chooseLabel);
  const dialog = await screen.findByRole("dialog");
  await user.click(
    await within(dialog).findByRole("button", {
      name: new RegExp(`^${name}`),
    }),
  );
  await user.click(
    within(dialog).getByRole("button", {
      name: strings.settings.fsBrowserUseDirectory,
    }),
  );
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
}

async function pickFile(user: UserEvent, chooseLabel: string, name: string) {
  await press(user, chooseLabel);
  const dialog = await screen.findByRole("dialog");
  await user.click(
    await within(dialog).findByRole("button", {
      name: new RegExp(`^${name}`),
    }),
  );
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
}

async function walkToLastStep(user: UserEvent) {
  await heading(s.games.heading);
  await pickFolder(user, s.games.choose, "roms");
  await press(user, s.games.yes);
  await heading(s.list.heading);
  await pickFile(user, s.list.choose, "mame.xml");
  await press(user, s.list.yes);
  await heading(s.dest.heading);
}

beforeEach(() => {
  localStorage.clear();
  vi.mocked(toast.success).mockClear();
  vi.mocked(toast.error).mockClear();
});

describe("the setup wizard", () => {
  it("INV-6: asks three questions in order, and nothing of the guide", async () => {
    useSetupServer();
    const user = userEvent.setup();
    renderGuide();

    await heading(s.games.heading);
    expect(screen.getByText(s.games.help)).toBeInTheDocument();
    expect(screen.getByText(g.stepOf(1, 3))).toBeInTheDocument();
    await pickFolder(user, s.games.choose, "roms");
    await heading(s.games.chosenHeading);
    expect(screen.getByText(`${HOME}/roms`)).toHaveAttribute("role", "status");

    await press(user, s.games.yes);
    await heading(s.list.heading);
    expect(screen.getByText(s.list.help)).toBeInTheDocument();
    expect(screen.getByText(g.stepOf(2, 3))).toBeInTheDocument();
    await pickFile(user, s.list.choose, "mame.xml");
    await heading(s.list.chosenHeading);

    await press(user, s.list.yes);
    await heading(s.dest.heading);
    expect(screen.getByText(s.dest.help)).toBeInTheDocument();
    expect(screen.getByText(g.stepOf(3, 3))).toBeInTheDocument();
    await pickFolder(user, s.dest.choose, "copied");
    await heading(s.dest.chosenHeading);

    expect(
      screen.queryByRole("button", { name: g.which.everything }),
    ).not.toBeInTheDocument();
    expect(localStorage.getItem(GUIDE_SEEN_KEY)).toBeNull();
  });

  it("INV-7: one save, sent last, holds all four answers", async () => {
    const seen = useSetupServer();
    const user = userEvent.setup();
    renderGuide();
    await walkToLastStep(user);
    await pickFolder(user, s.dest.choose, "copied");
    expect(seen.patches).toHaveLength(0);

    await press(user, s.dest.yes);
    await waitFor(() => expect(seen.patches).toHaveLength(1));
    expect(seen.patches[0]?.paths).toMatchObject({
      source_roms: `${HOME}/roms`,
      source_dat: `${HOME}/mame.xml`,
      dest_roms: `${HOME}/copied`,
      retroarch_playlist: `${HOME}/copied/mame.lpl`,
    });
    await heading(g.which.heading);
    expect(seen.patches).toHaveLength(1);
  });

  it("INV-7: leaving early saves nothing", async () => {
    const seen = useSetupServer();
    const user = userEvent.setup();
    const client = renderGuide();
    await walkToLastStep(user);
    await user.click(screen.getByRole("link", { name: g.exit }));
    await screen.findByText("the library");
    // No save is on its way, so any made has reached the server.
    await waitFor(() => expect(client.isMutating()).toBe(0));
    expect(seen.patches).toHaveLength(0);
  });

  it("INV-7: keeps a placed playlist when the destination has not changed", async () => {
    const seen = useSetupServer();
    server.use(
      http.get("/api/config", () =>
        HttpResponse.json({
          ...appConfig,
          paths: {
            ...appConfig.paths,
            dest_roms: `${HOME}/copied`,
            retroarch_playlist: "/placed/by/me.lpl",
          },
        }),
      ),
    );
    const user = userEvent.setup();
    renderGuide();
    await walkToLastStep(user);
    await pickFolder(user, s.dest.choose, "copied");
    await press(user, s.dest.yes);
    await waitFor(() => expect(seen.patches).toHaveLength(1));
    expect(seen.patches[0]?.paths.retroarch_playlist).toBe("/placed/by/me.lpl");
  });

  it("INV-8: a good save leads to the guide's first question, without a page load", async () => {
    useSetupServer();
    const user = userEvent.setup();
    renderGuide();
    await walkToLastStep(user);
    await pickFolder(user, s.dest.choose, "copied");
    await press(user, s.dest.yes);
    await heading(g.which.heading);
    await waitFor(() =>
      expect(localStorage.getItem(GUIDE_SEEN_KEY)).not.toBeNull(),
    );
  });

  it("§4.2: the chosen path's status element is on the page before the choice", async () => {
    useSetupServer();
    const user = userEvent.setup();
    renderGuide();
    await heading(s.games.heading);
    const regions = screen.getAllByRole("status");
    await pickFolder(user, s.games.choose, "roms");
    await heading(s.games.chosenHeading);
    expect(regions).toContain(screen.getByText(`${HOME}/roms`));
  });

  it("§4.3: a good save says nothing in a toast", async () => {
    useSetupServer();
    const user = userEvent.setup();
    renderGuide();
    await walkToLastStep(user);
    await pickFolder(user, s.dest.choose, "copied");
    await press(user, s.dest.yes);
    await heading(g.which.heading);
    expect(vi.mocked(toast.success)).not.toHaveBeenCalled();
  });

  it("§4.3: an unreadable list has no saved toast beside its alert", async () => {
    useSetupServer(() =>
      HttpResponse.json({ ...appConfig, restart_required: true }),
    );
    const user = userEvent.setup();
    renderGuide();
    await walkToLastStep(user);
    await pickFolder(user, s.dest.choose, "copied");
    await press(user, s.dest.yes);
    expect(await screen.findByRole("alert")).toHaveTextContent(s.notAGameList);
    expect(vi.mocked(toast.success)).not.toHaveBeenCalled();
  });

  it("§6: a setup check that fails after a good save says so, and pressing again carries on", async () => {
    let answers = 0;
    let saves = 0;
    useSetupServer(() => {
      saves += 1;
      // The second save changes nothing on the server, so it ended nothing.
      return HttpResponse.json({ ...appConfig, setup_ended: saves === 1 });
    });
    server.use(
      http.get("/api/setup/check", () => {
        if (saves === 0) {
          return HttpResponse.json({
            ...setupCheckFixture,
            setup_required: true,
          });
        }
        answers += 1;
        if (answers === 1) {
          return HttpResponse.json(
            { code: "something_else", detail: "it broke", fields: [] },
            { status: 500 },
          );
        }
        return HttpResponse.json({
          ...setupCheckFixture,
          setup_required: false,
        });
      }),
    );
    const user = userEvent.setup();
    renderGuide();
    await walkToLastStep(user);
    await pickFolder(user, s.dest.choose, "copied");
    await press(user, s.dest.yes);

    expect(await screen.findByRole("alert")).toHaveTextContent(g.loadFailed);
    await heading(s.dest.chosenHeading);

    await press(user, s.dest.yes);
    await heading(g.which.heading);
  });

  it("INV-8: the wizard shows no failure alert when the cached check already says setup is over", async () => {
    // The order a slow computer can produce: the save's callback runs after
    // the cache has the new answer, and before React has heard of it.
    const seen = useSetupServer();
    const alerts: string[] = [];
    const watcher = new MutationObserver(() => {
      document.querySelectorAll('[role="alert"]').forEach((el) => {
        alerts.push(el.textContent ?? "");
      });
    });
    watcher.observe(document.body, { childList: true, subtree: true });
    const user = userEvent.setup();
    renderGuide();
    await walkToLastStep(user);
    await pickFolder(user, s.dest.choose, "copied");
    await press(user, s.dest.yes);
    await heading(g.which.heading);
    watcher.disconnect();
    expect(seen.patches).toHaveLength(1);
    expect(alerts).not.toContain(g.loadFailed);
  });

  it("INV-9: an unreadable game list returns to its step and keeps the others", async () => {
    let bad = true;
    const seen = useSetupServer(() => {
      const restart_required = bad;
      bad = false;
      return HttpResponse.json({
        ...appConfig,
        restart_required,
        setup_ended: !restart_required,
      });
    });
    const user = userEvent.setup();
    renderGuide();
    await walkToLastStep(user);
    await pickFolder(user, s.dest.choose, "copied");
    await press(user, s.dest.yes);

    await heading(s.list.heading);
    expect(await screen.findByRole("alert")).toHaveTextContent(s.notAGameList);
    expect(screen.getByText(g.stepOf(2, 3))).toBeInTheDocument();

    await pickFile(user, s.list.choose, "mame.xml");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    await press(user, s.list.yes);
    await heading(s.dest.chosenHeading);
    await press(user, s.dest.yes);
    await waitFor(() => expect(seen.patches).toHaveLength(2));
    expect(seen.patches[1]?.paths).toMatchObject({
      source_roms: `${HOME}/roms`,
      dest_roms: `${HOME}/copied`,
    });
  });

  it("INV-9: the list step refuses a file that is not a game list at once (mame-curator-1208)", async () => {
    const seen = useSetupServer();
    const user = userEvent.setup();
    renderGuide();
    await heading(s.games.heading);
    await pickFolder(user, s.games.choose, "roms");
    await press(user, s.games.yes);
    await heading(s.list.heading);

    await pickFile(user, s.list.choose, "notes.xml");
    expect(await screen.findByRole("alert")).toHaveTextContent(s.notAGameList);
    expect(screen.getByRole("heading", { name: s.list.heading })).toBeVisible();
    expect(screen.queryByRole("button", { name: s.list.yes })).toBeNull();

    await pickFile(user, s.list.choose, "mame.xml");
    await heading(s.list.chosenHeading);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(seen.patches).toHaveLength(0);
  });

  it("the list step's picker opens in the games folder (mame-curator-1208)", async () => {
    const seen = useSetupServer();
    const user = userEvent.setup();
    renderGuide();
    await heading(s.games.heading);
    await pickFolder(user, s.games.choose, "roms");
    await press(user, s.games.yes);
    await heading(s.list.heading);
    seen.listed.length = 0;
    await press(user, s.list.choose);
    await screen.findByRole("dialog");
    await waitFor(() => expect(seen.listed[0]).toBe(`${HOME}/roms`));
  });

  it("INV-9: a refused save stays on the last step and says why", async () => {
    useSetupServer(() =>
      HttpResponse.json(
        {
          code: "config_invalid",
          detail: "config validation failed",
          fields: [
            {
              loc: "paths.source_roms",
              msg: "path does not exist",
              type: "path_not_found",
            },
          ],
        },
        { status: 422 },
      ),
    );
    const user = userEvent.setup();
    renderGuide();
    await walkToLastStep(user);
    await pickFolder(user, s.dest.choose, "copied");
    await press(user, s.dest.yes);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      strings.errors.rejectedPath["paths.source_roms"],
    );
    await heading(s.dest.chosenHeading);
    expect(screen.getByRole("button", { name: g.back })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: g.exit })).toBeInTheDocument();
  });

  it("INV-9: a failed save says so", async () => {
    useSetupServer(() =>
      HttpResponse.json(
        { code: "something_else", detail: "it broke", fields: [] },
        { status: 500 },
      ),
    );
    const user = userEvent.setup();
    renderGuide();
    await walkToLastStep(user);
    await pickFolder(user, s.dest.choose, "copied");
    await press(user, s.dest.yes);
    expect(await screen.findByRole("alert")).toHaveTextContent("it broke");
    expect(screen.getByRole("button", { name: s.dest.yes })).toBeEnabled();
  });

  it("INV-10: every step has the exit, later steps have Back, and neither shows during the save", async () => {
    let release = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    useSetupServer();
    server.use(
      http.patch("/api/config", async () => {
        await held;
        return HttpResponse.json({ ...appConfig, restart_required: true });
      }),
    );
    const user = userEvent.setup();
    const client = renderGuide();

    await heading(s.games.heading);
    expect(screen.getByRole("link", { name: g.exit })).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: g.back }),
    ).not.toBeInTheDocument();

    await pickFolder(user, s.games.choose, "roms");
    await press(user, s.games.yes);
    await heading(s.list.heading);
    expect(screen.getByRole("button", { name: g.back })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: g.exit })).toBeInTheDocument();

    await press(user, g.back);
    await heading(s.games.chosenHeading);
    await press(user, s.games.yes);
    await pickFile(user, s.list.choose, "mame.xml");
    await press(user, s.list.yes);
    await heading(s.dest.heading);
    expect(screen.getByRole("button", { name: g.back })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: g.exit })).toBeInTheDocument();

    await pickFolder(user, s.dest.choose, "copied");
    await press(user, s.dest.yes);
    await screen.findByText(s.reading);
    expect(
      screen.queryByRole("button", { name: g.back }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: g.exit }),
    ).not.toBeInTheDocument();
    // Pressing again during the save sends no second one.
    await press(user, s.dest.yes);
    expect(client.isMutating()).toBe(1);
    release();
    await heading(s.list.heading);
  });

  it("INV-10: Cancel gives focus back to the button that opened the picker (mame-curator-1206)", async () => {
    useSetupServer();
    const user = userEvent.setup();
    renderGuide();
    await heading(s.games.heading);
    const opener = await screen.findByRole("button", { name: s.games.choose });
    await user.click(opener);
    const dialog = await screen.findByRole("dialog");
    await within(dialog).findByRole("button", { name: /^roms/ });
    await user.click(
      within(dialog).getByRole("button", { name: strings.common.cancel }),
    );
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    // Past the frame on which the step would focus its heading.
    await new Promise((resolve) => requestAnimationFrame(resolve));
    await new Promise((resolve) => requestAnimationFrame(resolve));
    expect(screen.getByRole("button", { name: s.games.choose })).toHaveFocus();
  });

  it("INV-11: the games folder cannot also be the destination", async () => {
    const seen = useSetupServer();
    const user = userEvent.setup();
    renderGuide();
    await walkToLastStep(user);
    await pickFolder(user, s.dest.choose, "roms");
    await press(user, s.dest.yes);
    expect(await screen.findByRole("alert")).toHaveTextContent(s.sameFolder);
    expect(seen.patches).toHaveLength(0);
    await heading(s.dest.chosenHeading);
  });

  it("INV-12: the picker asks before looking somewhere new, and is large", async () => {
    useSetupServer();
    server.use(
      http.get("/api/fs/list", () =>
        HttpResponse.json(
          { code: "fs_sandboxed", detail: "outside", fields: [] },
          { status: 403 },
        ),
      ),
    );
    const user = userEvent.setup();
    renderGuide();
    await heading(s.games.heading);
    await press(user, s.games.choose);
    const allow = await screen.findByRole("button", {
      name: strings.settings.fsGrantActionLabel(HOME),
    });
    expect(allow).toHaveClass("text-xl");
    expect(screen.getByText(strings.settings.fsGrantTitle)).toBeInTheDocument();
  });

  it("INV-12: the list step shows files, and the picker is large", async () => {
    useSetupServer();
    const user = userEvent.setup();
    renderGuide();
    await heading(s.games.heading);
    await pickFolder(user, s.games.choose, "roms");
    await press(user, s.games.yes);
    await heading(s.list.heading);
    await press(user, s.list.choose);
    const dialog = await screen.findByRole("dialog", {
      name: strings.settings.fsBrowserTitleFile,
    });
    expect(
      await within(dialog).findByRole("button", { name: /^mame\.xml/ }),
    ).toHaveClass("text-xl");
  });

  it("INV-12: the picker is the simple one", async () => {
    useSetupServer();
    server.use(
      http.get("/api/fs/allowed-roots", () =>
        HttpResponse.json({
          roots: [{ id: "a", path: "/data/app-folder", source: "config" }],
        }),
      ),
    );
    const user = userEvent.setup();
    renderGuide();
    await heading(s.games.heading);
    await press(user, s.games.choose);
    await screen.findByRole("button", { name: /^roms/ });
    expect(
      screen.queryByRole("button", { name: "/data/app-folder" }),
    ).not.toBeInTheDocument();
  });
  it("INV-10: a repeat press keeps Back and the exit hidden while the page catches up (mame-curator-1284)", async () => {
    let release = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    let answers = 0;
    let saves = 0;
    useSetupServer(() => {
      saves += 1;
      return HttpResponse.json({ ...appConfig, setup_ended: saves === 1 });
    });
    server.use(
      http.get("/api/setup/check", async () => {
        if (saves === 0) {
          return HttpResponse.json({
            ...setupCheckFixture,
            setup_required: true,
          });
        }
        answers += 1;
        if (answers === 1) {
          return HttpResponse.json(
            { code: "something_else", detail: "it broke", fields: [] },
            { status: 500 },
          );
        }
        // The second save ended nothing, so the wizard refreshes the page
        // itself; hold that refresh open.
        await held;
        return HttpResponse.json({
          ...setupCheckFixture,
          setup_required: false,
        });
      }),
    );
    const user = userEvent.setup();
    renderGuide();
    await walkToLastStep(user);
    await pickFolder(user, s.dest.choose, "copied");
    await press(user, s.dest.yes);
    expect(await screen.findByRole("alert")).toHaveTextContent(g.loadFailed);

    await press(user, s.dest.yes);
    // The save has answered, and the refresh after it is the one held.
    await waitFor(() => expect(answers).toBe(2));
    await screen.findByText(s.reading);
    expect(
      screen.queryByRole("button", { name: g.back }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: g.exit }),
    ).not.toBeInTheDocument();
    release();
    await heading(g.which.heading);
  });

  it("INV-10: Back is hidden while the list step checks a file (mame-curator-1284)", async () => {
    let release = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    useSetupServer();
    server.use(
      http.get("/api/setup/dat-check", async ({ request }) => {
        await held;
        const path = new URL(request.url).searchParams.get("path") ?? "";
        return HttpResponse.json({ path, parses: true });
      }),
    );
    const user = userEvent.setup();
    renderGuide();
    await heading(s.games.heading);
    await pickFolder(user, s.games.choose, "roms");
    await press(user, s.games.yes);
    await heading(s.list.heading);

    await pickFile(user, s.list.choose, "mame.xml");
    await screen.findByText(s.checking);
    expect(
      screen.queryByRole("button", { name: g.back }),
    ).not.toBeInTheDocument();
    release();
    await heading(s.list.chosenHeading);
    expect(screen.getByRole("button", { name: g.back })).toBeInTheDocument();
  });
});
