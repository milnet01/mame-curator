/**
 * mame-curator-1144 — what the Library does when a copy ends, against P15 D9:
 * clear on success, retain on partial or failed.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, screen, waitFor } from "@testing-library/react";
import type { QueryClient } from "@tanstack/react-query";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";

import { LIBRARY_VIEW_KEY } from "@/lib/libraryView";
import { strings } from "@/strings";
import { http, HttpResponse, server } from "@/test/handlers";
import { useEffect, type ReactElement } from "react";
import { CART_STORAGE_KEY, useCart, type UseCartResult } from "@/hooks/useCart";
import { LibraryPage } from "../LibraryPage";
import {
  libraryPageBaseHandlers,
  makeFakeCart,
  makeGamesPage,
  renderLibraryPageTree,
  setupCheckFixture,
} from "./_libraryPageFixtures";
import { config as appConfig } from "./_settingsPageFixtures";
import { ERROR_TOAST } from "@/lib/apiErrorToast";

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() },
}));

class MockEventSource {
  static instances: MockEventSource[] = [];
  static CLOSED = 2;
  onmessage: ((ev: MessageEvent) => void) | null = null;
  onerror: ((ev: Event) => void) | null = null;
  onopen: ((ev: Event) => void) | null = null;
  readyState = 1;
  constructor() {
    MockEventSource.instances.push(this);
  }
  emit(event: string, payload: Record<string, unknown> = {}) {
    this.onmessage?.(
      new MessageEvent("message", {
        data: JSON.stringify({ event, payload, ts: new Date().toISOString() }),
      }),
    );
  }
  close() {
    this.readyState = MockEventSource.CLOSED;
  }
}

type Policy = "always" | "on_success" | "never";

function serve(policy: Policy | "config-pending") {
  server.use(
    http.get("/api/config", () =>
      policy === "config-pending"
        ? new Promise<never>(() => {})
        : HttpResponse.json({
            ...appConfig,
            ui: { ...appConfig.ui, cart_clear_on_copy: policy },
          }),
    ),
    http.get("/api/games", () => HttpResponse.json(makeGamesPage([]))),
    http.post("/api/games/validate", () =>
      HttpResponse.json({ existing: ["pacman"], missing: [], total_bytes: 0 }),
    ),
    http.post("/api/copy/start", () => HttpResponse.json({ job_id: "job-1" })),
    ...libraryPageBaseHandlers(),
  );
}

let queries: QueryClient;
function renderTree(ui: ReactElement) {
  queries = renderLibraryPageTree(ui).qc;
}

function renderPage() {
  // mame-curator-1282 (RC30-08-1): a copy's end takes out the entries it
  // sent, so games added during the copy stay.
  const takeOut = vi.fn();
  const cart = {
    ...makeFakeCart(),
    items: [{ shortName: "pacman" }],
    removeAll: takeOut,
  };
  renderTree(
    <LibraryPage
      cart={cart}
      cartExpanded={false}
      onCartExpandedChange={() => {}}
    />,
  );
  return { takeOut };
}

const copyButton = () =>
  screen.findByRole("button", { name: strings.library.actions.copy });

async function startCopy(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await copyButton());
  await screen.findByRole("dialog");
  return MockEventSource.instances[0];
}

/** Waits for the config, and for all else the page asks for as it opens. */
async function configLoaded() {
  await waitFor(() => {
    expect(queries.getQueryData(["config"])).toBeDefined();
    expect(queries.isFetching()).toBe(0);
  });
}

beforeEach(() => {
  MockEventSource.instances = [];
  vi.stubGlobal("EventSource", MockEventSource);
  localStorage.setItem(LIBRARY_VIEW_KEY, "full");
  vi.mocked(toast.success).mockClear();
  vi.mocked(toast.error).mockClear();
  vi.mocked(toast.warning).mockClear();
});

describe("LibraryPage when a copy ends", () => {
  it("on_success, OK: clears the cart, closes the modal, says it worked", async () => {
    serve("on_success");
    const user = userEvent.setup();
    const { takeOut } = renderPage();
    await configLoaded();
    const es = await startCopy(user);
    act(() => es.emit("job_finished", { status: "OK" }));
    await waitFor(() =>
      expect(takeOut).toHaveBeenCalledExactlyOnceWith(["pacman"]),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(toast.success).toHaveBeenCalledWith(
      strings.guide.copying.finishedHeading,
    );
  });

  it("on_success, partial failure: keeps the cart and stays open with the alert (P15 D9)", async () => {
    serve("on_success");
    const user = userEvent.setup();
    const { takeOut } = renderPage();
    await configLoaded();
    const es = await startCopy(user);
    act(() => es.emit("job_finished", { status: "PARTIAL_FAILURE" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      strings.guide.copying.partial,
    );
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(takeOut).not.toHaveBeenCalled();
    expect(toast.success).not.toHaveBeenCalled();
  });

  it("on_success, OK with skipped games: keeps the cart and stays open saying how many", async () => {
    // mame-curator-1164: the job ends OK, but not every game was copied.
    serve("on_success");
    const user = userEvent.setup();
    const { takeOut } = renderPage();
    await configLoaded();
    const es = await startCopy(user);
    act(() => es.emit("job_finished", { status: "OK", games_missing: 1 }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      strings.copy.gamesMissing(1),
    );
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(takeOut).not.toHaveBeenCalled();
    expect(toast.success).not.toHaveBeenCalled();
  });

  it("on_success, OK with a missing BIOS file: stays open with the alert", async () => {
    serve("on_success");
    const user = userEvent.setup();
    renderPage();
    await configLoaded();
    const es = await startCopy(user);
    act(() => es.emit("job_finished", { status: "OK", bios_missing: 1 }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      strings.copy.biosMissing(1),
    );
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(toast.success).not.toHaveBeenCalled();
  });

  it("on_success, OK with BIOS warnings: clears the cart, but stays open to show them", async () => {
    serve("on_success");
    const user = userEvent.setup();
    const { takeOut } = renderPage();
    await configLoaded();
    const es = await startCopy(user);
    act(() =>
      es.emit("bios_warning", { name: "sf2", kind: "missing_from_listxml" }),
    );
    act(() => es.emit("job_finished", { status: "OK" }));
    await waitFor(() => expect(takeOut).toHaveBeenCalledOnce());
    expect(screen.getByRole("dialog")).toHaveTextContent(
      strings.copy.biosWarning("sf2", "missing_from_listxml"),
    );
  });

  it("on_success, crash: keeps the cart and stays open with the alert", async () => {
    serve("on_success");
    const user = userEvent.setup();
    const { takeOut } = renderPage();
    await configLoaded();
    const es = await startCopy(user);
    act(() => es.emit("job_aborted", { reason: "boom" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      strings.copy.failed,
    );
    expect(takeOut).not.toHaveBeenCalled();
  });

  it("never, OK: keeps the cart and stays open saying it worked", async () => {
    serve("never");
    const user = userEvent.setup();
    const { takeOut } = renderPage();
    await configLoaded();
    const es = await startCopy(user);
    act(() => es.emit("job_finished", { status: "OK" }));
    expect(await screen.findByRole("status")).toHaveTextContent(
      strings.guide.copying.finishedHeading,
    );
    expect(takeOut).not.toHaveBeenCalled();
  });

  it("always, partial failure: clears as asked, but stays open with the alert", async () => {
    serve("always");
    const user = userEvent.setup();
    const { takeOut } = renderPage();
    await configLoaded();
    const es = await startCopy(user);
    act(() => es.emit("job_finished", { status: "PARTIAL_FAILURE" }));
    await waitFor(() => expect(takeOut).toHaveBeenCalledOnce());
    expect(screen.getByRole("alert")).toHaveTextContent(
      strings.guide.copying.partial,
    );
  });

  it("always, the user's own Cancel: clears and closes", async () => {
    serve("always");
    const user = userEvent.setup();
    const { takeOut } = renderPage();
    await configLoaded();
    const es = await startCopy(user);
    act(() => es.emit("job_aborted", { reason: "CANCELLED" }));
    await waitFor(() => expect(takeOut).toHaveBeenCalledOnce());
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("always, crash: clears as asked, but stays open with the alert", async () => {
    serve("always");
    const user = userEvent.setup();
    const { takeOut } = renderPage();
    await configLoaded();
    const es = await startCopy(user);
    act(() => es.emit("job_aborted", { reason: "boom" }));
    await waitFor(() => expect(takeOut).toHaveBeenCalledOnce());
    expect(screen.getByRole("alert")).toHaveTextContent(strings.copy.failed);
  });

  it("always, lost stream: the outcome is unknown, so the cart stays", async () => {
    serve("always");
    const user = userEvent.setup();
    const { takeOut } = renderPage();
    await configLoaded();
    const es = await startCopy(user);
    act(() => {
      es.readyState = MockEventSource.CLOSED;
      es.onerror?.(new Event("error"));
    });
    expect(await screen.findByRole("alert")).toHaveTextContent(
      strings.copy.lost,
    );
    expect(takeOut).not.toHaveBeenCalled();
  });

  it("config not loaded yet: a finish clears nothing, for it may be a never user's", async () => {
    serve("config-pending");
    const user = userEvent.setup();
    const { takeOut } = renderPage();
    const es = await startCopy(user);
    act(() => es.emit("job_finished", { status: "OK" }));
    expect(takeOut).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(toast.success).not.toHaveBeenCalled();
  });
  it("keeps a game added during the copy when its end empties the cart", async () => {
    // mame-curator-1282 (RC30-08-1): only what the copy sent is taken out.
    serve("on_success");
    localStorage.setItem(
      CART_STORAGE_KEY,
      JSON.stringify([{ shortName: "pacman" }]),
    );
    const live: { cart?: UseCartResult } = {};
    function WithRealCart() {
      const cart = useCart();
      useEffect(() => {
        live.cart = cart;
      });
      return (
        <LibraryPage
          cart={cart}
          cartExpanded={false}
          onCartExpandedChange={() => {}}
        />
      );
    }
    const user = userEvent.setup();
    renderTree(<WithRealCart />);
    await configLoaded();
    const es = await startCopy(user);
    act(() => {
      live.cart?.add("galaga");
    });
    act(() => es.emit("job_finished", { status: "OK" }));
    await waitFor(() =>
      expect(live.cart?.items).toEqual([{ shortName: "galaga" }]),
    );
  });
});

describe("LibraryPage during a copy", () => {
  // mame-curator-1233 (CR-09-11): the user decided 2026-11-16 that closing
  // the window during a copy hides it; the copy goes on, and the cart bar
  // brings it back.
  it("Esc hides a running copy, and Show copy brings it back", async () => {
    serve("on_success");
    const user = userEvent.setup();
    renderPage();
    await configLoaded();
    const es = await startCopy(user);
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(es.readyState).not.toBe(MockEventSource.CLOSED);
    await user.click(
      screen.getByRole("button", { name: strings.library.actions.showCopy }),
    );
    await screen.findByRole("dialog");
    expect(
      screen.getByRole("button", { name: strings.copy.pause }),
    ).toBeInTheDocument();
  });

  it("Copy stays off from validate success until start has answered", async () => {
    const asked = vi.fn();
    let answerStart!: () => void;
    const held = new Promise<void>((resolve) => (answerStart = resolve));
    serve("on_success");
    server.use(
      http.post("/api/copy/start", async () => {
        asked();
        await held;
        return HttpResponse.json({ job_id: "job-1" });
      }),
    );
    const user = userEvent.setup();
    renderPage();
    await configLoaded();
    await user.click(await copyButton());
    await waitFor(() => expect(asked).toHaveBeenCalled());
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(await copyButton()).toBeDisabled();
    answerStart();
    await screen.findByRole("dialog");
  });

  // mame-curator-1234 (CR-09-6): a copy started while a dry run is out would
  // leave the dry run's window offering a second copy when it answers.
  it("Copy and Dry run stay off while a dry run is out", async () => {
    const asked = vi.fn();
    let answerDryRun!: () => void;
    const held = new Promise<void>((resolve) => (answerDryRun = resolve));
    serve("on_success");
    server.use(
      http.post("/api/copy/dry-run", async () => {
        asked();
        await held;
        return HttpResponse.json({}, { status: 500 });
      }),
    );
    const user = userEvent.setup();
    renderPage();
    await configLoaded();
    const dryRun = await screen.findByRole("button", {
      name: strings.library.actions.dryRun,
    });
    await user.click(dryRun);
    await waitFor(() => expect(asked).toHaveBeenCalled());
    expect(dryRun).toBeDisabled();
    expect(await copyButton()).toBeDisabled();
    answerDryRun();
    await waitFor(() => expect(dryRun).toBeEnabled());
    expect(await copyButton()).toBeEnabled();
  });
  // mame-curator-1282 (RC30-08-2): a copy that ends badly while its window
  // is hidden shows the window again, so the user hears how it ended.
  it("shows a hidden copy again when it ends badly", async () => {
    serve("on_success");
    const user = userEvent.setup();
    renderPage();
    await configLoaded();
    const es = await startCopy(user);
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    act(() => es.emit("job_finished", { status: "PARTIAL_FAILURE" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      strings.guide.copying.partial,
    );
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  // mame-curator-1282 (RC30-08-5): a lost copy may still be running, so
  // closing its window asks the server again and takes it up if it is.
  it("closing a lost copy asks again, and takes up one still running", async () => {
    serve("on_success");
    const user = userEvent.setup();
    renderPage();
    await configLoaded();
    const es = await startCopy(user);
    act(() => {
      es.readyState = MockEventSource.CLOSED;
      es.onerror?.(new Event("error"));
    });
    expect(await screen.findByRole("alert")).toHaveTextContent(
      strings.copy.lost,
    );
    server.use(
      http.get("/api/copy/current", () =>
        HttpResponse.json({
          job_id: "job-1",
          state: "running",
          started_at: "2026-12-04T09:00:00Z",
          files_done: 1,
          files_total: 4,
          bytes_done: 10,
          bytes_total: 40,
        }),
      ),
    );
    await user.keyboard("{Escape}");
    expect(
      await screen.findByRole("button", { name: strings.copy.pause }),
    ).toBeInTheDocument();
    expect(MockEventSource.instances).toHaveLength(2);
    expect(screen.queryByText(strings.copy.lost)).toBeNull();
  });
});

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

// mame-curator-1158: leaving by the top menu or Back used to lose the copy.
describe("LibraryPage with a copy left in flight", () => {
  const leftPaused = {
    job_id: "job-left",
    state: "paused",
    started_at: "2026-11-05T05:00:00Z",
    files_done: 1,
    files_total: 4,
    bytes_done: 10,
    bytes_total: 40,
  };

  it("reopens the copy window with Resume and Stop", async () => {
    serve("on_success");
    server.use(
      http.get("/api/copy/current", () => HttpResponse.json(leftPaused)),
    );
    renderPage();
    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveTextContent(strings.copy.sessionState.paused);
    expect(
      screen.getByRole("button", { name: strings.copy.resume }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: strings.copy.abort }),
    ).toBeInTheDocument();
  });

  it("leaves the cart alone when that copy ends, for it may not be the cart's", async () => {
    serve("always");
    server.use(
      http.get("/api/copy/current", () =>
        HttpResponse.json({ ...leftPaused, state: "running" }),
      ),
    );
    const { takeOut } = renderPage();
    await configLoaded();
    await screen.findByRole("dialog");
    act(() =>
      MockEventSource.instances[0].emit("job_finished", { status: "OK" }),
    );
    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith(
        strings.guide.copying.finishedHeading,
      ),
    );
    expect(takeOut).not.toHaveBeenCalled();
  });
});
