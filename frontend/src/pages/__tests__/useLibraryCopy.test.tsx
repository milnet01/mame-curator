/** What the Library does as its copy ends (mame-curator-1291). */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { toast } from "sonner";

import type { CartItem } from "@/hooks/useCart";
import { type useConfig } from "@/hooks/useConfig";
import { http, HttpResponse, server } from "@/test/handlers";
import { makeClientWrapper } from "@/test/renderWithClient";
import { useLibraryCopy } from "../useLibraryCopy";
import { makeFakeCart } from "./_libraryPageFixtures";
import { config as appConfig } from "./_settingsPageFixtures";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

class MockEventSource {
  static CLOSED = 2;
  static instances: MockEventSource[] = [];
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
  lose() {
    this.readyState = MockEventSource.CLOSED;
    this.onerror?.(new Event("error"));
  }
  close() {
    this.readyState = MockEventSource.CLOSED;
  }
}

beforeEach(() => {
  sessionStorage.clear();
  MockEventSource.instances = [];
  vi.mocked(toast.error).mockClear();
  vi.stubGlobal("EventSource", MockEventSource);
});
afterEach(() => vi.unstubAllGlobals());

/** Copies pacman as job-1, under the given cart policy. */
async function startCopy(policy: "on_success" | "always") {
  server.use(
    http.post("/api/games/validate", () =>
      HttpResponse.json({ existing: ["pacman"], missing: [], total_bytes: 0 }),
    ),
    http.post("/api/copy/start", () => HttpResponse.json({ job_id: "job-1" })),
  );
  const removeAll = vi.fn();
  const cart = {
    ...makeFakeCart(),
    items: [{ shortName: "pacman" }] as CartItem[],
    removeAll,
  };
  const config = {
    data: {
      ...appConfig,
      ui: { ...appConfig.ui, cart_clear_on_copy: policy },
    },
  } as unknown as ReturnType<typeof useConfig>;
  /** The Library as it is when opened. */
  const open = () =>
    renderHook(() => useLibraryCopy(cart, config), {
      wrapper: makeClientWrapper(),
    });
  const { result, rerender, unmount } = open();
  act(() => result.current.handleCopy());
  await waitFor(() => expect(MockEventSource.instances).toHaveLength(1));
  return { result, removeAll, cart, rerender, unmount, open };
}

describe("taking up a copy again after its status stream was lost (13.1)", () => {
  function serveRunning(currentJob: string) {
    server.use(
      http.get("/api/copy/current", () =>
        HttpResponse.json({
          job_id: currentJob,
          state: "running",
          started_at: "2026-12-04T09:00:00Z",
          files_done: 0,
          files_total: 1,
          bytes_done: 0,
          bytes_total: 10,
        }),
      ),
    );
  }

  type Started = Awaited<ReturnType<typeof startCopy>>;

  async function retakeToTheEnd({ result }: Started) {
    act(() => result.current.copySession.retake());
    await waitFor(() => expect(MockEventSource.instances).toHaveLength(2));
    act(() =>
      MockEventSource.instances[1]?.emit("job_finished", { status: "OK" }),
    );
    await waitFor(() => expect(result.current.copySession.state).toBeNull());
  }

  async function loseAndRetake(currentJob: string) {
    const started = await startCopy("on_success");
    act(() => MockEventSource.instances[0]?.lose());
    act(() => started.result.current.copySession.reset());
    serveRunning(currentJob);
    await retakeToTheEnd(started);
    return started.removeAll;
  }

  it("takes the copied games out of the cart when its own copy succeeds", async () => {
    expect(await loseAndRetake("job-1")).toHaveBeenCalledExactlyOnceWith([
      "pacman",
    ]);
  });

  it("leaves the cart alone when the copy taken up is another's", async () => {
    expect(await loseAndRetake("job-2")).not.toHaveBeenCalled();
  });

  it("takes out what that copy was sent, not a later copy that was refused", async () => {
    const started = await startCopy("on_success");
    const { result, removeAll, cart, rerender } = started;
    act(() => MockEventSource.instances[0]?.lose());
    act(() => result.current.copySession.reset());

    cart.items = [{ shortName: "galaga" }];
    rerender();
    server.use(
      http.post("/api/games/validate", () =>
        HttpResponse.json({
          existing: ["galaga"],
          missing: [],
          total_bytes: 0,
        }),
      ),
      http.post("/api/copy/start", () =>
        HttpResponse.json(
          { code: "job_already_running", detail: "busy", fields: [] },
          { status: 409 },
        ),
      ),
    );
    act(() => result.current.handleCopy());
    await waitFor(() => expect(toast.error).toHaveBeenCalled());

    serveRunning("job-1");
    await retakeToTheEnd(started);
    expect(removeAll).toHaveBeenCalledExactlyOnceWith(["pacman"]);
  });
});

// mame-curator-1303: the copy holds the version sent. A version chosen while it
// ran was not copied, so its entry stays.
describe("a version chosen while its game was being copied", () => {
  it("stays in the cart", async () => {
    const { removeAll, cart, rerender } = await startCopy("on_success");
    cart.items = [{ shortName: "pacman", chosenVariant: "puckman" }];
    rerender();
    act(() =>
      MockEventSource.instances[0]?.emit("job_finished", { status: "OK" }),
    );
    expect(removeAll).toHaveBeenCalledExactlyOnceWith([]);
  });
});

// mame-curator-1304: another page was opened during the copy, so the Library
// that comes back is a new one.
describe("coming back to the Library after starting a copy", () => {
  it("still knows the copy as its own while it runs", async () => {
    const { removeAll, unmount, open } = await startCopy("on_success");
    unmount();
    server.use(
      http.get("/api/copy/current", () =>
        HttpResponse.json({
          job_id: "job-1",
          state: "running",
          started_at: "2026-12-24T09:00:00Z",
          files_done: 0,
          files_total: 1,
          bytes_done: 0,
          bytes_total: 10,
        }),
      ),
    );
    open();
    await waitFor(() => expect(MockEventSource.instances).toHaveLength(2));
    act(() =>
      MockEventSource.instances[1]?.emit("job_finished", { status: "OK" }),
    );
    expect(removeAll).toHaveBeenCalledExactlyOnceWith(["pacman"]);
  });

  async function comeBackAfterTheEnd(lastJob: string) {
    const started = await startCopy("on_success");
    started.unmount();
    // Nothing is running; the stream replays the last copy.
    server.use(http.get("/api/copy/current", () => HttpResponse.json(null)));
    const { result } = started.open();
    await waitFor(() => expect(MockEventSource.instances).toHaveLength(2));
    act(() => {
      MockEventSource.instances[1]?.emit("job_started", { job_id: lastJob });
      MockEventSource.instances[1]?.emit("job_finished", { status: "OK" });
    });
    return { ...started, result };
  }

  it("empties the cart of a copy that ended meanwhile, once", async () => {
    const { removeAll, open } = await comeBackAfterTheEnd("job-1");
    expect(removeAll).toHaveBeenCalledExactlyOnceWith(["pacman"]);
    const { result } = open();
    await act(() => new Promise((resolve) => setTimeout(resolve, 100)));
    expect(result.current.copySession.state).toBeNull();
    expect(MockEventSource.instances).toHaveLength(2);
  });

  it("says nothing when another copy has run since", async () => {
    const { removeAll, result } = await comeBackAfterTheEnd("job-2");
    expect(result.current.copySession.state).toBeNull();
    expect(removeAll).not.toHaveBeenCalled();
  });
});

// mame-curator-1303's leftover, fixed in mame-curator-1304: the cart is read
// again once the check answers.
describe("a game removed while the copy was being checked", () => {
  it("is not sent", async () => {
    let answer = () => {};
    const sentNames: unknown[] = [];
    server.use(
      http.post("/api/games/validate", async () => {
        await new Promise<void>((resolve) => (answer = resolve));
        return HttpResponse.json({
          existing: ["pacman", "galaga"],
          missing: [],
          total_bytes: 0,
        });
      }),
      http.post("/api/copy/start", async ({ request }) => {
        const body = (await request.json()) as { selected_names: unknown };
        sentNames.push(body.selected_names);
        return HttpResponse.json({ job_id: "job-1" });
      }),
    );
    const cart = {
      ...makeFakeCart(),
      items: [{ shortName: "pacman" }, { shortName: "galaga" }] as CartItem[],
    };
    const config = { data: appConfig } as unknown as ReturnType<
      typeof useConfig
    >;
    const { result, rerender } = renderHook(
      () => useLibraryCopy(cart, config),
      { wrapper: makeClientWrapper() },
    );
    act(() => result.current.handleCopy());
    await waitFor(() => expect(result.current.copyLocked).toBe(true));

    cart.items = [{ shortName: "galaga" }];
    rerender();
    await act(async () => answer());

    await waitFor(() => expect(sentNames).toEqual([["galaga"]]));
  });
});

describe("a copy that ends with warnings", () => {
  const warnings = { warnings: ["recycle failed"], warnings_total: 1 };

  it.each([
    ["job_finished", { status: "OK" }, "on_success"],
    ["job_aborted", { reason: "CANCELLED" }, "always"],
  ] as const)("%s keeps them on screen", async (event, payload, policy) => {
    const { result } = await startCopy(policy);
    act(() =>
      MockEventSource.instances[0]?.emit(event, { ...payload, ...warnings }),
    );
    expect(result.current.copySession.state?.endWarnings).toEqual(warnings);
  });

  it("closes as before when it reported none", async () => {
    const { result } = await startCopy("on_success");
    act(() =>
      MockEventSource.instances[0]?.emit("job_finished", {
        status: "OK",
        warnings: [],
        warnings_total: 0,
      }),
    );
    expect(result.current.copySession.state).toBeNull();
  });
});
