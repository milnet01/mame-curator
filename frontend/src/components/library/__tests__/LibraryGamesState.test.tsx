import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

import { strings } from "@/strings";
import { LibraryGamesState } from "../LibraryGamesState";

// mame-curator-1283 (RC30-09-2): a failed next page keeps the games already
// loaded; the error panel is for a list with nothing to show.
describe("LibraryGamesState after a failed request", () => {
  const failed = (data: unknown) =>
    ({
      isError: true,
      isFetching: false,
      errorUpdatedAt: 2,
      dataUpdatedAt: 1,
      isPending: data === undefined,
      data,
      refetch: vi.fn(),
    }) as never;

  it("keeps the loaded games, and shows the panel only with none", () => {
    const { rerender } = render(
      <LibraryGamesState games={failed({ pages: [{ items: [] }] })}>
        <p>the grid</p>
      </LibraryGamesState>,
    );
    expect(screen.getByText("the grid")).toBeInTheDocument();
    expect(screen.queryByText(strings.library.loadFailedTitle)).toBeNull();

    rerender(
      <LibraryGamesState games={failed(undefined)}>
        <p>the grid</p>
      </LibraryGamesState>,
    );
    expect(
      screen.getByText(strings.library.loadFailedTitle),
    ).toBeInTheDocument();
    expect(screen.queryByText("the grid")).toBeNull();
  });
});
