/**
 * What the Library says when a copy cannot start, or some of its games are gone.
 */
import { describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { strings } from "@/strings";
import { http, HttpResponse, server } from "@/test/handlers";
import { LibraryPage } from "../LibraryPage";
import { makeFakeCart, setupCheckFixture } from "./_libraryPageFixtures";
import { ERROR_TOAST } from "@/lib/apiErrorToast";
import {
  serve,
  renderTree,
  renderPage,
  copyButton,
  startCopy,
  configLoaded,
  setUpLibraryCopy,
} from "./_libraryCopyFixtures";

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() },
}));

setUpLibraryCopy();

describe("LibraryPage when a copy is refused", () => {
  function renderCart(items: { shortName: string; chosenVariant?: string }[]) {
    const remove = vi.fn();
    renderTree(
      <LibraryPage
        cart={{ ...makeFakeCart(), items, remove }}
        cartExpanded={false}
        onCartExpandedChange={() => {}}
      />,
    );
    return { remove };
  }

  it("says so when the server refuses the start", async () => {
    serve("on_success");
    server.use(
      http.post("/api/copy/start", () =>
        HttpResponse.json(
          {
            code: "copy_names_unknown",
            detail: "raw",
            fields: [
              { loc: "selected_names", msg: "gone", type: "unknown_game" },
            ],
          },
          { status: 422 },
        ),
      ),
    );
    const user = userEvent.setup();
    renderCart([{ shortName: "pacman" }]);
    await user.click(await copyButton());

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        `${strings.errors.byCode.copy_names_unknown} gone`,
        expect.objectContaining(ERROR_TOAST),
      ),
    );
  });

  it("checks the variant it would send, and drops one the library lost", async () => {
    const sent: string[][] = [];
    const checked: string[][] = [];
    serve("on_success");
    server.use(
      http.post("/api/games/validate", async ({ request }) => {
        const { short_names } = (await request.json()) as {
          short_names: string[];
        };
        checked.push(short_names);
        return HttpResponse.json({
          existing: short_names.filter((n) => n !== "gonevariant"),
          missing: short_names.filter((n) => n === "gonevariant"),
          total_bytes: 0,
        });
      }),
      http.post("/api/copy/start", async ({ request }) => {
        const body = (await request.json()) as { selected_names: string[] };
        sent.push(body.selected_names);
        return HttpResponse.json({ job_id: "job-1" });
      }),
    );
    const user = userEvent.setup();
    const { remove } = renderCart([
      { shortName: "pacman", chosenVariant: "pacmanf" },
      { shortName: "dkong", chosenVariant: "gonevariant" },
    ]);
    await user.click(await copyButton());

    await screen.findByRole("dialog");
    // The cart bar asks the same question for the cart's size
    // (mame-curator-1249), so every request is checked, not one.
    expect(checked.length).toBeGreaterThan(0);
    for (const names of checked)
      expect(names).toEqual(["pacmanf", "gonevariant"]);
    expect(sent).toEqual([["pacmanf"]]);
    expect(remove).toHaveBeenCalledExactlyOnceWith("dkong");
    expect(toast.warning).toHaveBeenCalledWith(
      strings.library.cart.validateDroppedToast(1),
    );
  });

  // mame-curator-1282 (RC30-08-3): the dry run checks its names as Copy
  // does, so one the library lost is dropped and said, not refused whole.
  it("checks the dry run's names too, and drops one the library lost", async () => {
    const dryRunNames: string[][] = [];
    serve("on_success");
    server.use(
      http.post("/api/games/validate", async ({ request }) => {
        const { short_names } = (await request.json()) as {
          short_names: string[];
        };
        return HttpResponse.json({
          existing: short_names.filter((n) => n !== "gonevariant"),
          missing: short_names.filter((n) => n === "gonevariant"),
          total_bytes: 0,
        });
      }),
      http.post("/api/copy/dry-run", async ({ request }) => {
        const body = (await request.json()) as { selected_names: string[] };
        dryRunNames.push(body.selected_names);
        return HttpResponse.json(
          { code: "boom", detail: "not under test", fields: [] },
          { status: 500 },
        );
      }),
    );
    const user = userEvent.setup();
    const { remove } = renderCart([
      { shortName: "pacman", chosenVariant: "pacmanf" },
      { shortName: "dkong", chosenVariant: "gonevariant" },
    ]);
    await user.click(
      await screen.findByRole("button", {
        name: strings.library.actions.dryRun,
      }),
    );
    await waitFor(() => expect(dryRunNames).toEqual([["pacmanf"]]));
    expect(remove).toHaveBeenCalledExactlyOnceWith("dkong");
    expect(toast.warning).toHaveBeenCalledWith(
      strings.library.cart.validateDroppedToast(1),
    );
  });

  // mame-curator-1183: with no game list loaded, every name comes back missing.
  describe("when the game list is not loaded", () => {
    function everyNameMissing() {
      const started = vi.fn();
      serve("on_success");
      server.use(
        http.post("/api/games/validate", async ({ request }) => {
          const { short_names } = (await request.json()) as {
            short_names: string[];
          };
          return HttpResponse.json({
            existing: [],
            missing: short_names,
            total_bytes: 0,
          });
        }),
        http.post("/api/copy/start", () => {
          started();
          return HttpResponse.json({ job_id: "job-1" });
        }),
      );
      return { started };
    }
    const inSetupMode = () =>
      HttpResponse.json({ ...setupCheckFixture, setup_required: true });

    it("keeps the cart and says why", async () => {
      const { started } = everyNameMissing();
      server.use(http.get("/api/setup/check", inSetupMode));
      const user = userEvent.setup();
      const { remove } = renderCart([
        { shortName: "pacman" },
        { shortName: "dkong" },
      ]);
      await user.click(await copyButton());

      await waitFor(() =>
        expect(toast.error).toHaveBeenCalledWith(
          strings.errors.byCode.copy_setup_required,
          expect.objectContaining(ERROR_TOAST),
        ),
      );
      expect(remove).not.toHaveBeenCalled();
      expect(toast.warning).not.toHaveBeenCalled();
      expect(started).not.toHaveBeenCalled();
    });

    it("asks afresh, for the app may have restarted since the page loaded", async () => {
      everyNameMissing();
      const user = userEvent.setup();
      const { remove } = renderCart([{ shortName: "pacman" }]);
      await configLoaded();
      server.use(http.get("/api/setup/check", inSetupMode));
      await user.click(await copyButton());

      await waitFor(() =>
        expect(toast.error).toHaveBeenCalledWith(
          strings.errors.byCode.copy_setup_required,
          expect.objectContaining(ERROR_TOAST),
        ),
      );
      expect(remove).not.toHaveBeenCalled();
    });

    it("keeps the cart when it cannot tell", async () => {
      everyNameMissing();
      const user = userEvent.setup();
      const { remove } = renderCart([{ shortName: "pacman" }]);
      await configLoaded();
      server.use(
        http.get("/api/setup/check", () =>
          HttpResponse.json(
            { code: "boom", detail: "setup check broke", fields: [] },
            { status: 500 },
          ),
        ),
      );
      await user.click(await copyButton());

      await waitFor(() => expect(toast.error).toHaveBeenCalled());
      expect(remove).not.toHaveBeenCalled();
      expect(toast.warning).not.toHaveBeenCalled();
    });
  });

  // mame-curator-1148: with CANCEL, the server refuses a start whenever a
  // playlist already exists, so a second copy from the Library could never run.
  // APPEND adds to the playlist, as the guide does.
  it("adds to an existing playlist, for the dry run and the copy", async () => {
    const strategies: Record<string, string> = {};
    serve("on_success");
    server.use(
      http.post("/api/copy/dry-run", async ({ request }) => {
        const body = (await request.json()) as { conflict_strategy: string };
        strategies.dryRun = body.conflict_strategy;
        return HttpResponse.json(
          { code: "boom", detail: "not under test", fields: [] },
          { status: 500 },
        );
      }),
      http.post("/api/copy/start", async ({ request }) => {
        const body = (await request.json()) as { conflict_strategy: string };
        strategies.start = body.conflict_strategy;
        return HttpResponse.json({ job_id: "job-1" });
      }),
    );
    const user = userEvent.setup();
    renderPage();
    await user.click(
      await screen.findByRole("button", {
        name: strings.library.actions.dryRun,
      }),
    );
    await waitFor(() => expect(strategies.dryRun).toBeDefined());
    // Copy stays off until the page has the dry run's answer.
    const copy = await copyButton();
    await waitFor(() => expect(copy).toBeEnabled());
    await startCopy(user);

    expect(strategies).toEqual({ dryRun: "APPEND", start: "APPEND" });
  });
});
