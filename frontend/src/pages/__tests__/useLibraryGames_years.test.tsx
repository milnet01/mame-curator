/**
 * mame-curator-1248 (CR-09-10, RL-46): an end of the Library's year slider
 * left at its edge sets no limit, so moving one end never hides games past
 * the other.
 */
import { describe, expect, it } from "vitest";
import { render, renderHook, screen } from "@testing-library/react";

import { FiltersSidebar } from "@/components/library/FiltersSidebar";
import { http, HttpResponse, server } from "@/test/handlers";
import { renderWithClient } from "@/test/renderWithClient";
import { DEFAULT_FILTERS } from "../libraryPageHelpers";
import { useLibraryGames } from "../useLibraryGames";

const emptyPage = {
  items: [],
  page: 1,
  page_size: 200,
  total: 0,
  total_bytes: 0,
};

describe("the Library's year range", () => {
  it("starts at the slider's own ends", () => {
    render(
      <FiltersSidebar
        value={DEFAULT_FILTERS}
        onChange={() => {}}
        onSaveSession={() => {}}
      />,
    );
    const [low, high] = screen.getAllByRole("slider");
    expect(low).toHaveAttribute(
      "aria-valuemin",
      String(DEFAULT_FILTERS.yearRange[0]),
    );
    expect(high).toHaveAttribute(
      "aria-valuemax",
      String(DEFAULT_FILTERS.yearRange[1]),
    );
  });

  it("sends no upper limit when only the lower end moved", () => {
    server.use(http.get("/api/games", () => HttpResponse.json(emptyPage)));
    const { wrapper } = renderWithClient();
    const filters = {
      ...DEFAULT_FILTERS,
      yearRange: [1990, DEFAULT_FILTERS.yearRange[1]] as [number, number],
    };
    const { result } = renderHook(() => useLibraryGames(filters), { wrapper });
    expect(result.current.query.yearFrom).toBe(1990);
    expect(result.current.query.yearTo).toBeUndefined();
  });
});
