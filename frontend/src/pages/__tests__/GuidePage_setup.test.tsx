/**
 * mame-curator-1145 INV-6, 7, 8, 10, 11, 12 — the setup wizard. Real focus,
 * real picker and a real server are frontend/e2e/setup-wizard.spec.ts.
 */
import { describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { GUIDE_SEEN_KEY } from "@/lib/guideState";
import { strings } from "@/strings";
import { http, HttpResponse, server } from "@/test/handlers";
import { setupCheckFixture } from "./_libraryPageFixtures";
import { config as appConfig } from "./_settingsPageFixtures";
import { toast } from "sonner";
import {
  g,
  s,
  HOME,
  useSetupServer,
  renderGuide,
  heading,
  press,
  pickFolder,
  pickFile,
  walkToLastStep,
  setUpWizard,
} from "./_guideSetupFixtures";

vi.mock("sonner", () => ({
  toast: { error: vi.fn(), success: vi.fn() },
  Toaster: () => null,
}));

setUpWizard();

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
