/**
 * mame-curator-1304 — a next page that fails is not asked for again until the
 * user says so.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { strings } from "@/strings";
import { http, HttpResponse, server } from "@/test/handlers";
import { delay } from "msw";
import { LibraryPage } from "../LibraryPage";
import {
  libraryPageBaseHandlers,
  makeFakeCart,
  makeGameCard,
  renderLibraryPageTree,
} from "./_libraryPageFixtures";

const TOTAL = 250;
const all = Array.from({ length: TOTAL }, (_, i) =>
  makeGameCard({ short_name: `g${i}`, description: `Game ${i}` }),
);

// The virtualizer draws no rows in a box of zero size, and jsdom has only those.
beforeEach(() => {
  localStorage.clear();
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(2000);
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(1200);
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(2000);
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(1200);
});
afterEach(() => vi.restoreAllMocks());

describe("LibraryPage when the next page fails", () => {
  it("asks once, and again only on Try again", async () => {
    let asked = 0;
    let broken = true;
    server.use(
      http.get("/api/games", async ({ request }) => {
        const url = new URL(request.url);
        const size = Number(url.searchParams.get("page_size"));
        const page = Number(url.searchParams.get("page"));
        if (page === 2) {
          asked += 1;
          // As a real server does, answer after the page has drawn the wait:
          // an instant answer never shows the loop.
          await delay(20);
          if (broken) return new HttpResponse(null, { status: 500 });
        }
        const start = (page - 1) * size;
        return HttpResponse.json({
          items: all.slice(start, start + size),
          page,
          page_size: size,
          total: TOTAL,
          total_bytes: 0,
        });
      }),
      ...libraryPageBaseHandlers(),
    );
    renderLibraryPageTree(
      <LibraryPage
        cart={makeFakeCart()}
        cartExpanded={false}
        onCartExpandedChange={() => {}}
      />,
    );
    const user = userEvent.setup();
    const first = await screen.findByRole("button", { name: "Game 0" });
    act(() => first.focus());
    await user.keyboard("{End}");

    await waitFor(() => expect(asked).toBeGreaterThan(0));
    // Long enough for many rounds of the old, endless asking.
    await act(() => new Promise((resolve) => setTimeout(resolve, 500)));
    expect(asked).toBe(1);
    const notice = await screen.findByText(strings.library.loadMoreFailed);
    expect(notice.closest('[role="alert"]')).not.toBeNull();

    broken = false;
    await user.click(
      screen.getByRole("button", { name: strings.common.retry }),
    );
    await waitFor(() =>
      expect(screen.queryByText(strings.library.loadMoreFailed)).toBeNull(),
    );
    expect(asked).toBe(2);
  });
});
