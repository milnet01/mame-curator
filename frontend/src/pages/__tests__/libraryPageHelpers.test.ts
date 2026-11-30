/**
 * mame-curator-1243 RR-09-2 — a featured tile's count asks the server for the
 * tile's own filters, under the names the server reads.
 */
import { describe, expect, it } from "vitest";
import { strings } from "@/strings";
import { http, HttpResponse, server } from "@/test/handlers";
import { fetchTileCount } from "../libraryPageHelpers";

describe("fetchTileCount", () => {
  it("sends the tile's filters and asks for one game", async () => {
    const seen: URL[] = [];
    server.use(
      http.get("/api/games", ({ request }) => {
        seen.push(new URL(request.url));
        return HttpResponse.json({
          items: [],
          page: 1,
          page_size: 1,
          total: 7,
          total_bytes: 0,
        });
      }),
    );
    const tiles = strings.library.featured.tiles;
    const capcom = tiles.find((t) => "publisher" in t.query)!;
    const oneYear = tiles.find((t) => "yearFrom" in t.query)!;

    expect((await fetchTileCount(capcom)).total).toBe(7);
    await fetchTileCount(oneYear);

    const [first, second] = seen.map((u) => u.searchParams);
    expect(first.get("page")).toBe("1");
    expect(first.get("page_size")).toBe("1");
    expect(first.get("publisher")).toBe("Capcom");
    expect(first.get("year_max")).toBe("2000");
    expect(first.has("year_min")).toBe(false);
    expect(second.get("year_min")).toBe("1992");
    expect(second.get("year_max")).toBe("1992");
  });
});
