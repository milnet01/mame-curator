/**
 * The guide's copying step: Pause, Stop, and a copy already under way.
 */
import { describe, expect, it } from "vitest";
import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { strings } from "@/strings";
import { http, HttpResponse, server } from "@/test/handlers";
import {
  g,
  MockEventSource,
  useHandlers,
  renderGuide,
  heading,
  press,
  walkToCheck,
  setUpGuideSteps,
} from "./_guideStepsFixtures";

setUpGuideSteps();

describe("GuidePage while it copies", () => {
  it("Stop asks whether to keep or remove the files, and Pause says how to leave", async () => {
    useHandlers();
    const user = userEvent.setup();
    server.use(
      http.post("/api/copy/pause", () =>
        HttpResponse.json({
          job_id: "job-1",
          state: "paused",
          started_at: new Date().toISOString(),
          files_done: 0,
          files_total: 2,
          bytes_done: 0,
          bytes_total: 2,
        }),
      ),
    );
    renderGuide();
    await walkToCheck(user);
    await press(user, g.check.start);
    await heading(g.copying.heading);
    expect(screen.getByText(g.copying.closeHint)).toBeVisible();

    act(() => MockEventSource.instances[0].emit("paused"));
    expect(await screen.findByText(g.copying.pausedHint)).toBeVisible();
    expect(
      screen.getByRole("button", { name: strings.copy.resume }),
    ).toBeVisible();
    // mame-curator-1211, user decision 2026-11-10: the exit shows while
    // paused, as the guide now comes back to a paused copy.
    expect(screen.getByRole("link", { name: g.exit })).toBeVisible();

    act(() =>
      MockEventSource.instances[0].emit("file_finished", { files_done: 1 }),
    );
    await press(user, g.copying.stop);
    expect(
      await screen.findByRole("button", { name: strings.copy.abortKeepFiles }),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: strings.copy.abortRecycleFiles }),
    ).toBeVisible();
  });

  it("Copy more games returns to the first step after a finished copy", async () => {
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
    expect(
      screen.getByRole("link", { name: g.copying.goToLibrary }),
    ).toHaveAttribute("href", "/");

    await press(user, g.copying.copyMore);
    await heading(g.which.heading);
  });
});

// mame-curator-1158: the guide opened while a copy is paused shows that copy.
describe("GuidePage with a copy left in flight", () => {
  it("opens on the copying step, with Resume and Stop", async () => {
    useHandlers();
    server.use(
      http.get("/api/copy/current", () =>
        HttpResponse.json({
          job_id: "job-left",
          state: "paused",
          started_at: new Date().toISOString(),
          files_done: 1,
          files_total: 2,
          bytes_done: 1,
          bytes_total: 2,
        }),
      ),
    );
    renderGuide();
    await heading(g.copying.heading);
    expect(screen.getByText(g.copying.pausedHint)).toBeVisible();
    expect(
      screen.getByRole("button", { name: strings.copy.resume }),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: g.copying.stop })).toBeVisible();
  });
});
