/**
 * mame-curator-1304 — a review mark takes games out of a filtered list, and the
 * next page must not pass over the games that moved up into their place.
 */
import { describe, expect, it } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";

import { http, HttpResponse, server } from "@/test/handlers";
import { makeClientWrapper } from "@/test/renderWithClient";
import { makeGameCard } from "@/pages/__tests__/_libraryPageFixtures";
import { useGamesList } from "../useGames";

const SIZE = 4;
const NAMES = Array.from({ length: 12 }, (_, i) => `g${i}`);

/** GET /api/games as the server pages it: by number, or behind `after`. */
function serveMarked(marked: Set<string>) {
  server.use(
    http.get("/api/games", ({ request }) => {
      const asked = new URL(request.url).searchParams;
      const left = NAMES.filter((name) => !marked.has(name));
      const after = asked.get("after");
      const start =
        after === null
          ? (Number(asked.get("page")) - 1) * SIZE
          : left.filter((n) => NAMES.indexOf(n) <= NAMES.indexOf(after)).length;
      return HttpResponse.json({
        items: left
          .slice(start, start + SIZE)
          .map((name) => makeGameCard({ short_name: name, description: name })),
        page: Number(asked.get("page")),
        page_size: SIZE,
        total: left.length,
        total_bytes: 0,
      });
    }),
  );
}

describe("useGamesList under the Pending filter", () => {
  it("lists every game when those on screen are marked between pages", async () => {
    const marked = new Set<string>();
    serveMarked(marked);
    const { result } = renderHook(
      () => useGamesList({ pageSize: SIZE, reviewState: "pending" }),
      { wrapper: makeClientWrapper() },
    );
    await waitFor(() =>
      expect(result.current.error ?? result.current.data).toBeTruthy(),
    );
    expect(result.current.error).toBeNull();
    NAMES.slice(0, SIZE).forEach((name) => marked.add(name));

    for (
      let page = 2;
      result.current.hasNextPage && page <= NAMES.length;
      page++
    ) {
      await act(() => result.current.fetchNextPage());
    }

    expect(
      result.current.data?.pages.flatMap((p) =>
        p.items.map((c) => c.short_name),
      ),
    ).toEqual(NAMES);
  });
});
