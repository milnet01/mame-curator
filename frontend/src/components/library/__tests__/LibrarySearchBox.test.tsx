import { afterEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";

import { strings } from "@/strings";
import { DEBOUNCE_MS, LibrarySearchBox } from "../LibrarySearchBox";
import { SimpleLibraryBar } from "../SimpleLibraryBar";

const box = () =>
  screen.getByRole("searchbox", { name: strings.library.filters.searchLabel });

// mame-curator-1283 (RC30-09-4): Clear filters empties the search box even
// when what it holds was not sent yet, and the box follows a later search.
describe("LibrarySearchBox and Clear filters", () => {
  afterEach(() => vi.useRealTimers());

  it("Clear filters empties an unsent search and sends nothing", () => {
    // A frozen clock: the debounce cannot run out before the click.
    vi.useFakeTimers();
    const onSearch = vi.fn();
    render(
      <MemoryRouter>
        <SimpleLibraryBar
          search=""
          onSearch={onSearch}
          filtersOn
          onClearFilters={() => {}}
          total={null}
          onMoreOptions={() => {}}
        />
      </MemoryRouter>,
    );
    fireEvent.change(box(), { target: { value: "pac" } });
    fireEvent.click(
      screen.getByRole("button", {
        name: strings.guide.simpleLibrary.clearFilters,
      }),
    );
    expect(box()).toHaveValue("");
    act(() => vi.advanceTimersByTime(DEBOUNCE_MS + 50));
    expect(onSearch).not.toHaveBeenCalled();
  });

  it("follows a search set elsewhere that matches one it sent before", async () => {
    const onSearch = vi.fn();
    const { rerender } = render(
      <LibrarySearchBox search="" onSearch={onSearch} />,
    );
    const user = userEvent.setup();
    await user.type(box(), "b");
    await act(() => new Promise((r) => setTimeout(r, DEBOUNCE_MS + 50)));
    expect(onSearch).toHaveBeenCalledWith("b");
    rerender(<LibrarySearchBox search="b" onSearch={onSearch} />);
    rerender(<LibrarySearchBox search="" onSearch={onSearch} />);
    expect(box()).toHaveValue("");
    rerender(<LibrarySearchBox search="b" onSearch={onSearch} />);
    expect(box()).toHaveValue("b");
  });
});
