/**
 * mame-curator-1304 — the Library's list: scrolling leaves a refresh to
 * finish, Add all says when it stopped short, and the versions drawer does not
 * open again by itself.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";

import { MAX_CART_SIZE } from "@/hooks/useCart";
import { strings } from "@/strings";
import { http, HttpResponse, server } from "@/test/handlers";
import { renderWithClient } from "@/test/renderWithClient";
import { DEFAULT_FILTERS } from "../libraryPageHelpers";
import { LibraryPage } from "../LibraryPage";
import { useBulkAdd } from "../useBulkAdd";
import { useLibraryGames } from "../useLibraryGames";
import {
  libraryPageBaseHandlers,
  makeFakeCart,
  makeGameCard,
  makeGamesPage,
  renderLibraryPageTree,
} from "./_libraryPageFixtures";

vi.mock("sonner", async (original) => ({
  ...(await original<typeof import("sonner")>()),
  toast: { success: vi.fn(), warning: vi.fn(), error: vi.fn() },
}));

const card = (name: string, description = name) =>
  makeGameCard({ short_name: name, description });

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
});
afterEach(() => vi.restoreAllMocks());

describe("loading the next page while the list refreshes", () => {
  it("leaves the refresh to finish", async () => {
    let firstPages = 0;
    let release = () => {};
    server.use(
      http.get("/api/games", async ({ request }) => {
        const asked = new URL(request.url).searchParams;
        const main = asked.get("page_size") === "200";
        if (main && asked.get("page") === "1") {
          firstPages += 1;
          if (firstPages === 2) {
            await new Promise<void>((resolve) => (release = resolve));
          }
        }
        const items =
          asked.get("page") === "1"
            ? [card("puck", `read ${firstPages}`)]
            : [card("galaga")];
        return HttpResponse.json({ ...makeGamesPage(items), total: 2 });
      }),
    );
    const { qc, wrapper } = renderWithClient();
    const { result } = renderHook(() => useLibraryGames(DEFAULT_FILTERS), {
      wrapper,
    });
    await waitFor(() => expect(result.current.hasMore).toBe(true));

    act(() => void qc.invalidateQueries({ queryKey: ["games", "list"] }));
    await waitFor(() => expect(firstPages).toBe(2));
    act(() => result.current.loadMore());
    release();

    await waitFor(() =>
      expect(result.current.cards[0]?.description).toBe("read 2"),
    );
  });
});

describe("Add all with more matches than the cart holds", () => {
  it("says that some were not added", async () => {
    server.use(
      http.get("/api/games", ({ request }) => {
        const page = new URL(request.url).searchParams.get("page");
        const items = Array.from({ length: 500 }, (_, i) =>
          card(`p${page}-${i}`),
        );
        return HttpResponse.json(makeGamesPage(items));
      }),
    );
    const addAll = vi.fn((names: string[]) => ({
      added: names.length,
      truncated: 0,
    }));
    const { result } = renderHook(() =>
      useBulkAdd(
        { ...makeFakeCart(), addAll },
        { pageSize: 200 },
        MAX_CART_SIZE + 1,
      ),
    );

    await act(() => result.current.handleBulkAdd());

    expect(addAll.mock.calls[0]?.[0]).toHaveLength(MAX_CART_SIZE);
    expect(toast.warning).toHaveBeenCalledWith(
      strings.library.cart.maxCartReachedToast(MAX_CART_SIZE),
    );
  });
});

describe("the versions drawer when its game leaves the list", () => {
  it("does not open again by itself when the game comes back", async () => {
    // The grid draws no card without a sized scroll area.
    for (const size of ["offsetHeight", "clientHeight"] as const) {
      vi.spyOn(HTMLElement.prototype, size, "get").mockReturnValue(600);
    }
    for (const size of ["offsetWidth", "clientWidth"] as const) {
      vi.spyOn(HTMLElement.prototype, size, "get").mockReturnValue(1200);
    }
    let listed = [card("puck"), card("galaga")];
    server.use(
      ...libraryPageBaseHandlers(),
      http.get("/api/games", () => HttpResponse.json(makeGamesPage(listed))),
      http.get("/api/games/:name/alternatives", () =>
        HttpResponse.json({
          parent: "puck",
          items: [card("puck")],
          in_use: "puck",
        }),
      ),
    );
    const user = userEvent.setup();
    const { qc } = renderLibraryPageTree(
      <LibraryPage
        cart={makeFakeCart()}
        cartExpanded={false}
        onCartExpandedChange={() => {}}
      />,
    );
    await user.click(await screen.findByRole("button", { name: "puck" }));
    await screen.findByRole("dialog");

    listed = [card("galaga")];
    await act(() => qc.invalidateQueries({ queryKey: ["games", "list"] }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    listed = [card("puck"), card("galaga")];
    await act(() => qc.invalidateQueries({ queryKey: ["games", "list"] }));

    // `hidden`: an open drawer hides the grid from the accessible tree.
    await screen.findByRole("button", { name: "puck", hidden: true });
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
