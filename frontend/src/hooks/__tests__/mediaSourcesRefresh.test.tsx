/**
 * mame-curator-1273 (RC30-10-1): the Media tab reads each source's in_chain
 * from the readiness query, so a save that changes the picture settings must
 * reload it. Otherwise a source switched off vanishes from the page.
 */
import { describe, expect, it, vi } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";

import { server, http, HttpResponse } from "@/test/handlers";
import { renderWithClient } from "@/test/renderWithClient";
import { config } from "@/pages/__tests__/_settingsPageFixtures";
import { useConfigPatch } from "../useConfig";

vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

const READINESS = ["media", "sources"] as const;

async function staleAfter(
  patch: Parameters<ReturnType<typeof useConfigPatch>["mutate"]>[0],
) {
  server.use(http.patch("/api/config", () => HttpResponse.json(config)));
  const { qc, wrapper } = renderWithClient();
  qc.setQueryData(READINESS, {});
  const { result } = renderHook(() => useConfigPatch(), { wrapper });
  result.current.mutate(patch);
  await waitFor(() => expect(result.current.isSuccess).toBe(true));
  return qc.getQueryState(READINESS)?.isInvalidated ?? false;
}

describe("source readiness after a settings save", () => {
  it("reloads after a picture-settings save", async () => {
    expect(await staleAfter({ media: { sources: ["libretro"] } })).toBe(true);
  });

  it("stays as it is after a save outside the picture settings", async () => {
    expect(await staleAfter({ ui: { theme: "light" } })).toBe(false);
  });
});
