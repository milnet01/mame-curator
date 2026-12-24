/**
 * mame-curator-1145 INV-8, 9 — what the setup wizard says when a file is wrong
 * or a save fails.
 */
import { describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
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

describe("the setup wizard when something fails", () => {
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
});
