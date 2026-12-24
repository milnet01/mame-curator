/**
 * mame-curator-1144 INV-7, 8 — what the guide says when a step cannot go on.
 */
import { describe, expect, it } from "vitest";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { strings } from "@/strings";
import { http, HttpResponse, server } from "@/test/handlers";
import {
  g,
  MockEventSource,
  REPORT,
  useHandlers,
  renderGuide,
  heading,
  press,
  keepCompilations,
  keepLanguages,
  walkToCheck,
  expectBack,
  setUpGuideSteps,
} from "./_guideStepsFixtures";

setUpGuideSteps();

describe("GuidePage when something fails", () => {
  describe("INV-7: a failure shows its reason on the step, and Back works", () => {
    it.each([
      [409, "job_already_running", strings.errors.byCode.job_already_running],
      [409, "playlist_unreadable", strings.errors.byCode.playlist_unreadable],
      [500, "boom", "it broke"],
    ])("a %i %s on the start", async (status, code, reason) => {
      useHandlers();
      server.use(
        http.post("/api/copy/start", () =>
          HttpResponse.json(
            { code, detail: "it broke", fields: [] },
            { status },
          ),
        ),
      );
      const user = userEvent.setup();
      renderGuide();
      await walkToCheck(user);
      await press(user, g.check.start);

      const alert = await screen.findByRole("alert");
      expect(alert).toHaveTextContent(reason);
      expect(
        screen.getByRole("heading", { name: g.check.heading }),
      ).toBeVisible();
      await press(user, g.back);
      await heading(g.where.heading);
    });

    it.each([
      [409, "job_already_running", strings.errors.byCode.job_already_running],
      [500, "boom", "it broke"],
    ])("a %i %s on the dry run", async (status, code, reason) => {
      useHandlers();
      server.use(
        http.post("/api/copy/dry-run", () =>
          HttpResponse.json(
            { code, detail: "it broke", fields: [] },
            { status },
          ),
        ),
      );
      const user = userEvent.setup();
      renderGuide();
      await press(user, g.which.everything);
      await press(user, keepCompilations);
      await press(user, keepLanguages);
      await press(user, g.finds.copyThese);
      await press(user, g.where.yes);

      const alert = await screen.findByRole("alert");
      expect(alert).toHaveTextContent(reason);
      expect(screen.queryByRole("button", { name: g.check.start })).toBeNull();
      await press(user, g.back);
      await heading(g.where.heading);
    });

    it.each([
      [409, "job_already_running", strings.errors.byCode.job_already_running],
      [500, "boom", "it broke"],
    ])("a %i %s while fetching the names", async (status, code, reason) => {
      useHandlers();
      const user = userEvent.setup();
      renderGuide();
      await press(user, g.which.everything);
      await press(user, keepCompilations);
      await press(user, keepLanguages);
      await heading(/This finds 2 games/);
      server.use(
        http.get("/api/games", () =>
          HttpResponse.json(
            { code, detail: "it broke", fields: [] },
            { status },
          ),
        ),
      );
      await press(user, g.finds.copyThese);

      const alert = await screen.findByRole("alert");
      expect(alert).toHaveTextContent(reason);
      await press(user, g.back);
      await heading(g.languages.heading);
    });

    it.each([
      [409, "job_already_running", strings.errors.byCode.job_already_running],
      [500, "boom", "it broke"],
    ])("a %i %s on the folder save", async (status, code, reason) => {
      useHandlers();
      server.use(
        http.get("/api/fs/home", () => HttpResponse.json({ path: "/home" })),
        http.get("/api/fs/drive-roots", () => HttpResponse.json({ roots: [] })),
        http.get("/api/fs/allowed-roots", () =>
          HttpResponse.json({ roots: [] }),
        ),
        http.get("/api/fs/list", () =>
          HttpResponse.json({ path: "/mnt/dest", parent: null, entries: [] }),
        ),
        http.patch("/api/config", () =>
          HttpResponse.json(
            { code, detail: "it broke", fields: [] },
            { status },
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
      expect(alert).toHaveTextContent(reason);
      expect(
        screen.getByRole("heading", { name: g.where.heading }),
      ).toBeVisible();
      await press(user, g.back);
      await heading(/This finds/);
    });

    it("a copy finishing with PARTIAL_FAILURE never shows as complete", async () => {
      useHandlers();
      const user = userEvent.setup();
      renderGuide();
      await walkToCheck(user);
      await press(user, g.check.start);
      await heading(g.copying.heading);
      act(() =>
        MockEventSource.instances[0].emit("job_finished", {
          status: "PARTIAL_FAILURE",
        }),
      );

      const alert = await screen.findByRole("alert");
      expect(alert).toHaveTextContent(g.copying.partial);
      expect(within(alert).getByRole("link")).toHaveAttribute(
        "href",
        "/activity",
      );
      expect(
        screen.queryByRole("heading", { name: g.copying.finishedHeading }),
      ).toBeNull();
    });
  });

  describe("INV-8: Start is not offered when the copy cannot work", () => {
    const report = (
      counts: Partial<typeof REPORT.counts>,
      summary: Partial<typeof REPORT.summary>,
    ) => ({
      counts: { ...REPORT.counts, ...counts },
      summary: { ...REPORT.summary, ...summary },
    });

    it.each([
      [
        "an unwritable folder",
        report({}, { dest_writable: false }),
        g.check.notWritable,
      ],
      [
        "too little free space",
        report({}, { free_space_gap_bytes: -(2 * 1024 ** 3) }),
        g.check.needsSpace("2.0 GB"),
      ],
      [
        "nothing new",
        report({ new: 0, already_copied: 2 }, {}),
        g.check.allCopied,
      ],
    ])("%s", async (_name, fixture, message) => {
      useHandlers(fixture);
      const user = userEvent.setup();
      renderGuide();
      await press(user, g.which.everything);
      await press(user, keepCompilations);
      await press(user, keepLanguages);
      await press(user, g.finds.copyThese);
      await press(user, g.where.yes);

      expect(await screen.findByText(message)).toBeVisible();
      expect(screen.queryByRole("button", { name: g.check.start })).toBeNull();
      expectBack();
    });

    it("offers Start for games on the drive but not in the playlist (mame-curator-1154)", async () => {
      // A stopped copy keeps its files and writes no playlist; Start adds them.
      const seen = useHandlers(
        report({ new: 0, already_copied: 2, not_in_playlist: 2 }, {}),
      );
      const user = userEvent.setup();
      renderGuide();
      await walkToCheck(user);

      expect(screen.getByText(g.check.notInPlaylist(2))).toBeVisible();
      expect(screen.queryByText(g.check.allCopied)).toBeNull();
      await press(user, g.check.start);
      await waitFor(() => expect(seen.starts).toHaveLength(1));
      expect(seen.starts[0]).toMatchObject({ conflict_strategy: "APPEND" });
    });

    it("says when free space could not be checked, and still offers Start (mame-curator-1275)", async () => {
      // null: the server could not measure it, which is not "enough space".
      useHandlers({
        ...REPORT,
        summary: { ...REPORT.summary, free_space_gap_bytes: null },
      } as unknown as typeof REPORT);
      const user = userEvent.setup();
      renderGuide();
      await walkToCheck(user);

      expect(screen.getByText(g.check.spaceUnknown)).toBeVisible();
      expect(screen.getByRole("button", { name: g.check.start })).toBeVisible();
    });

    it("offers Start when all is well, and says what will happen", async () => {
      useHandlers({
        ...REPORT,
        counts: { ...REPORT.counts, already_copied: 1, missing_source: 1 },
        summary: { ...REPORT.summary, existing_playlist: true },
      });
      const user = userEvent.setup();
      renderGuide();
      await walkToCheck(user);

      expect(screen.getByText(g.check.newGames(2))).toBeVisible();
      expect(screen.getByText(g.check.alreadyCopied(1))).toBeVisible();
      expect(screen.getByText(g.check.missingSource(1))).toBeVisible();
      expect(screen.getByText(g.check.bios(1))).toBeVisible();
      expect(screen.getByText(g.check.existingPlaylist)).toBeVisible();
      expect(screen.getByRole("button", { name: g.check.start })).toBeVisible();
    });
  });
});
