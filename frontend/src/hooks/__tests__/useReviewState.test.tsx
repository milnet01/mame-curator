import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ERROR_TOAST } from "@/lib/apiErrorToast";
import { strings } from "@/strings";
import { server, http, HttpResponse } from "@/test/handlers";
import { renderWithClient as _renderWithClient } from "@/test/renderWithClient";
import { useReviewStateClear, useReviewStateSet } from "../useReviewState";

vi.mock("sonner", () => ({
  toast: { error: vi.fn() },
}));

import { toast } from "sonner";

afterEach(() => {
  vi.mocked(toast.error).mockClear();
});

const renderWithClient = () => {
  const { qc, wrapper } = _renderWithClient();
  // Seed the cache so onMutate can capture `prev`.
  qc.setQueryData(["reviewState"], { entries: {} });
  return { qc, wrapper };
};

describe("useReviewStateSet — optimistic update", () => {
  it("updates the cache synchronously in onMutate", async () => {
    server.use(
      http.post("/api/state", () =>
        HttpResponse.json({ entries: { pacman: "reviewed" } }, { status: 200 }),
      ),
    );
    const { qc, wrapper } = renderWithClient();
    const { result } = renderHook(() => useReviewStateSet(), { wrapper });

    result.current.mutate({ short_name: "pacman", state: "reviewed" });

    // onMutate updates the cache on the next microtask (before the network
    // round-trip resolves); waitFor settles that tick without waiting on the
    // server response.
    await waitFor(() =>
      expect(qc.getQueryData(["reviewState"])).toEqual({
        entries: { pacman: "reviewed" },
      }),
    );
  });

  it("rolls back the cache on error and toasts", async () => {
    server.use(
      http.post("/api/state", () =>
        HttpResponse.json(
          { code: "game_not_found", detail: "no", fields: [] },
          { status: 404 },
        ),
      ),
    );
    const { qc, wrapper } = renderWithClient();
    const { result } = renderHook(() => useReviewStateSet(), { wrapper });

    result.current.mutate({ short_name: "no_such_game", state: "reviewed" });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(qc.getQueryData(["reviewState"])).toEqual({ entries: {} });
    expect(vi.mocked(toast.error)).toHaveBeenCalledWith(
      strings.library.stateUpdateFailed,
      expect.objectContaining(ERROR_TOAST),
    );
  });
});

describe("useReviewStateSet — a failure beside another change", () => {
  // mame-curator-1248 (CR-08-6): a failed change undoes its own game only, so
  // a change to another game made meanwhile stays.
  it("undoes only its own game when it fails", async () => {
    let failNow!: () => void;
    const gate = new Promise<void>((resolve) => (failNow = resolve));
    server.use(
      http.post("/api/state", async ({ request }) => {
        const body = (await request.json()) as { short_name: string };
        if (body.short_name === "galaga") {
          await gate;
          return HttpResponse.json(
            { code: "game_not_found", detail: "no", fields: [] },
            { status: 404 },
          );
        }
        return HttpResponse.json({ entries: {} });
      }),
    );
    const { qc, wrapper } = renderWithClient();
    qc.setQueryData(["reviewState"], { entries: { galaga: "reviewed" } });
    const { result } = renderHook(
      () => ({ first: useReviewStateSet(), second: useReviewStateSet() }),
      { wrapper },
    );

    result.current.first.mutate({ short_name: "galaga", state: "skipped" });
    await waitFor(() =>
      expect(qc.getQueryData(["reviewState"])).toEqual({
        entries: { galaga: "skipped" },
      }),
    );
    result.current.second.mutate({ short_name: "pacman", state: "reviewed" });
    await waitFor(() => expect(result.current.second.isSuccess).toBe(true));
    failNow();
    await waitFor(() => expect(result.current.first.isError).toBe(true));

    expect(qc.getQueryData(["reviewState"])).toEqual({
      entries: { galaga: "reviewed", pacman: "reviewed" },
    });
  });
});

describe("useReviewStateClear — optimistic update", () => {
  it("removes the entry from the cache in onMutate", async () => {
    server.use(
      http.delete("/api/state/:shortName", () =>
        HttpResponse.json({ entries: {} }, { status: 200 }),
      ),
    );
    const { qc, wrapper } = renderWithClient();
    qc.setQueryData(["reviewState"], { entries: { pacman: "reviewed" } });

    const { result } = renderHook(() => useReviewStateClear(), { wrapper });
    result.current.mutate("pacman");

    await waitFor(() =>
      expect(qc.getQueryData(["reviewState"])).toEqual({ entries: {} }),
    );
  });
});
