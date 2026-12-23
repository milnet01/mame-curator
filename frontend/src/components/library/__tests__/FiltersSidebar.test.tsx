import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { FiltersSidebar } from "../FiltersSidebar";
import { baseFiltersValue } from "@/test/fixtures";
import { strings } from "@/strings";

// DS04 T3.1: removed redundant `afterEach(() => cleanup())` — vitest
// `globals: true` enables RTL's auto-cleanup.
// FP05 (2026-05-18): the 11-field neutral filters value lives in
// `@/test/fixtures` so a future field addition fixes every consumer at
// the same time.

describe("FiltersSidebar", () => {
  // mame-curator-1294: the guide's main types are not in the facet list.
  it("shows a genre that is not one of the listed ones", () => {
    render(
      <FiltersSidebar
        value={{ ...baseFiltersValue, genre: "Shooter" }}
        onChange={() => {}}
        onSaveSession={() => {}}
        facets={{
          genres: ["Shooter / Gun"],
          publishers: [],
          developers: [],
          letters: [],
        }}
      />,
    );
    expect(
      screen.getByRole("combobox", {
        name: strings.library.filters.genreLabel,
      }),
    ).toHaveTextContent("Shooter");
  });

  it("renders Switch (not Checkbox) for every binary preference", () => {
    render(
      <FiltersSidebar
        value={baseFiltersValue}
        onChange={() => {}}
        onSaveSession={() => {}}
      />,
    );
    expect(screen.queryAllByRole("checkbox")).toHaveLength(0);
    expect(screen.getAllByRole("switch").length).toBeGreaterThanOrEqual(4);
  });

  it("debounces the search input by ~200ms before calling onChange", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      // setup() must bind to the fake clock so userEvent's internal delays
      // advance vitest's timers rather than hanging on the real clock.
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      const onChange = vi.fn();
      render(
        <FiltersSidebar
          value={baseFiltersValue}
          onChange={onChange}
          onSaveSession={() => {}}
        />,
      );
      const input = screen.getByLabelText(/search/i);
      await user.type(input, "pacm");
      // No call before the debounce window elapses.
      expect(onChange).not.toHaveBeenCalled();
      act(() => vi.advanceTimersByTime(250));
      expect(onChange).toHaveBeenCalled();
      const lastCall = onChange.mock.calls.at(-1)?.[0] as { search: string };
      expect(lastCall.search).toBe("pacm");
    } finally {
      // try/finally so a mid-test assertion failure doesn't leak fake timers
      // into the next test in the file.
      vi.useRealTimers();
    }
  });

  it("a search landing after a filter change keeps that filter", () => {
    vi.useFakeTimers();
    try {
      const onChange = vi.fn();
      const { rerender } = render(
        <FiltersSidebar
          value={baseFiltersValue}
          onChange={onChange}
          onSaveSession={() => {}}
        />,
      );
      fireEvent.change(screen.getByRole("searchbox"), {
        target: { value: "pac" },
      });
      // A switch flipped inside the debounce: the parent's value moves on.
      const flipped = { ...baseFiltersValue, onlyContested: true };
      rerender(
        <FiltersSidebar
          value={flipped}
          onChange={onChange}
          onSaveSession={() => {}}
        />,
      );
      act(() => {
        vi.advanceTimersByTime(250);
      });
      expect(onChange).toHaveBeenLastCalledWith({ ...flipped, search: "pac" });
    } finally {
      vi.useRealTimers();
    }
  });

  it("opens the save-as-session prompt and forwards the typed name", async () => {
    const user = userEvent.setup();
    const onSaveSession = vi.fn();
    render(
      <FiltersSidebar
        value={baseFiltersValue}
        onChange={() => {}}
        onSaveSession={onSaveSession}
      />,
    );
    await user.click(screen.getByRole("button", { name: /save as session/i }));
    const nameInput = await screen.findByLabelText(/session name/i);
    await user.type(nameInput, "late-90s-fighters");
    await user.click(screen.getByRole("button", { name: /^save$/i }));
    expect(onSaveSession).toHaveBeenCalledWith("late-90s-fighters");
  });

  // mame-curator-1291 (12.2): each handle is named only "Minimum" or
  // "Maximum", so the group has to say of what.
  it("groups the two year handles under the name Year range", () => {
    render(
      <FiltersSidebar
        value={baseFiltersValue}
        onChange={() => {}}
        onSaveSession={() => {}}
      />,
    );
    const years = screen.getByRole("group", {
      name: strings.library.filters.yearRangeLabel,
    });
    expect(within(years).getAllByRole("slider")).toHaveLength(2);
  });
});
