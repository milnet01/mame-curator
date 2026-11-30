/**
 * mame-curator-1248 (CR-08-1): a save that changes which games pass the
 * filters reloads what shows them, wherever the save was made.
 */
import { describe, expect, it, vi } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";

import { server, http, HttpResponse } from "@/test/handlers";
import { renderWithClient } from "@/test/renderWithClient";
import { config } from "@/pages/__tests__/_settingsPageFixtures";
import { useConfigPatch } from "../useConfig";
import {
  useSessionActivate,
  useSessionDeactivate,
  useSessionDelete,
  useSessionUpsert,
} from "../useSessions";

vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

const SHOWN = [
  ["games", "list", "q"],
  ["library", "facets"],
  ["stats"],
  ["alternatives", "pacman"],
] as const;

function seeded() {
  const { qc, wrapper } = renderWithClient();
  for (const key of SHOWN) qc.setQueryData(key, {});
  const stale = () =>
    SHOWN.map((key) => qc.getQueryState(key)?.isInvalidated ?? false);
  return { wrapper, stale };
}

describe("a save that changes the filtered games", () => {
  it("reloads the games, facets, stats and versions after a filters save", async () => {
    server.use(http.patch("/api/config", () => HttpResponse.json(config)));
    const { wrapper, stale } = seeded();
    const { result } = renderHook(() => useConfigPatch(), { wrapper });
    result.current.mutate({ filters: { drop_mature: false } });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(stale()).toEqual([true, true, true, true]);
  });

  it("reloads none of them after a save outside the filters", async () => {
    server.use(http.patch("/api/config", () => HttpResponse.json(config)));
    const { wrapper, stale } = seeded();
    const { result } = renderHook(() => useConfigPatch(), { wrapper });
    result.current.mutate({ ui: { theme: "light" } });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(stale()).toEqual([false, false, false, false]);
  });

  const listing = { active: null, sessions: {} };
  type SessionHook = () => {
    mutate: (arg: never) => void;
    isSuccess: boolean;
  };
  it.each<[string, SessionHook, unknown]>([
    ["saving", useSessionUpsert, { name: "a", session: {} }],
    ["deleting", useSessionDelete, "a"],
    ["turning on", useSessionActivate, "a"],
    ["turning off", useSessionDeactivate, undefined],
  ])("reloads them after %s a session", async (_name, useHook, arg) => {
    server.use(
      http.post("/api/sessions", () => HttpResponse.json(listing)),
      http.post("/api/sessions/:name/activate", () =>
        HttpResponse.json(listing),
      ),
      http.post("/api/sessions/_deactivate", () => HttpResponse.json(listing)),
      http.delete("/api/sessions/:name", () => HttpResponse.json(listing)),
    );
    const { wrapper, stale } = seeded();
    const { result } = renderHook(useHook, { wrapper });
    (result.current.mutate as (a: unknown) => void)(arg);
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(stale()).toEqual([true, true, true, true]);
  });
});
