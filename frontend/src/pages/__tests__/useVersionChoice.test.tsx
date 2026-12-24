/**
 * mame-curator-1303: the cart follows a saved version choice even when the
 * page that made it has gone, or a second choice was made before the answer.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  render,
  renderHook,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { toast } from "sonner";

import type { Alternatives } from "@/api/types";
import { useCart } from "@/hooks/useCart";
import { strings } from "@/strings";
import { http, HttpResponse, server } from "@/test/handlers";
import { renderWithClient } from "@/test/renderWithClient";
import { FixVersionRoute } from "../FixVersionRoute";
import { useVersionChoice } from "../useVersionChoice";
import { makeGameCard } from "./_libraryPageFixtures";

vi.mock("sonner", async (original) => ({
  ...(await original<typeof import("sonner")>()),
  toast: { success: vi.fn(), warning: vi.fn(), error: vi.fn() },
}));

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
});

function family(parent: string): Alternatives {
  return {
    parent,
    items: [parent, `${parent}2`].map((name) =>
      makeGameCard({ short_name: name, description: name }),
    ),
    in_use: parent,
  };
}

/** Holds every POST until `answer`, which then answers them all. */
function holdOverrides(status = 200) {
  let answer!: () => void;
  const answered = new Promise<void>((resolve) => (answer = resolve));
  let posted = 0;
  server.use(
    http.post("/api/overrides", async () => {
      posted += 1;
      await answered;
      return HttpResponse.json(
        status === 200
          ? { entries: {}, warnings: [], unusable: [] }
          : { code: "boom", detail: "no", fields: [] },
        { status },
      );
    }),
  );
  return { answer, posted: () => posted };
}

/** The cart, which outlives the page, and the page's version choice. */
function open() {
  const cart = renderHook(() => useCart());
  const { wrapper } = renderWithClient();
  const page = renderHook(() => useVersionChoice(cart.result.current), {
    wrapper,
  });
  const choose = (parent: string) =>
    act(() => {
      page.result.current.chooseVersion(
        { parent, winner: `${parent}2` },
        family(parent),
      );
    });
  return { cart, page, choose };
}

describe("useVersionChoice: the cart follows the choice", () => {
  it("after the page that made it has gone", async () => {
    const { answer, posted } = holdOverrides();
    const { cart, page, choose } = open();
    act(() => void cart.result.current.add("puck"));
    choose("puck");
    await waitFor(() => expect(posted()).toBe(1));
    page.unmount();
    answer();
    await waitFor(() =>
      expect(cart.result.current.items).toEqual([
        { shortName: "puck", chosenVariant: "puck2" },
      ]),
    );
  });

  it("for both of two choices made before the first answered", async () => {
    const { answer } = holdOverrides();
    const { cart, choose } = open();
    act(() => void cart.result.current.addAll(["puck", "galaga"]));
    choose("puck");
    choose("galaga");
    answer();
    await waitFor(() =>
      expect(cart.result.current.items).toEqual([
        { shortName: "puck", chosenVariant: "puck2" },
        { shortName: "galaga", chosenVariant: "galaga2" },
      ]),
    );
  });

  it("for a game added while it was being saved", async () => {
    const { answer } = holdOverrides();
    const { cart, choose } = open();
    choose("puck");
    act(() => void cart.result.current.add("puck"));
    answer();
    await waitFor(() =>
      expect(cart.result.current.items).toEqual([
        { shortName: "puck", chosenVariant: "puck2" },
      ]),
    );
  });

  it("says a failed save even when the page has gone", async () => {
    const { answer, posted } = holdOverrides(500);
    const { page, choose } = open();
    choose("puck");
    await waitFor(() => expect(posted()).toBe(1));
    page.unmount();
    answer();
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
  });
});

// mame-curator-1304: the warning's "forget" button outlives the page.
describe("forgetting old choices after the page has gone", () => {
  it.each([
    ["success", 200],
    ["failure", 500],
  ])("still says its %s", async (_name, status) => {
    server.use(
      http.post("/api/overrides", () =>
        HttpResponse.json({
          entries: {},
          warnings: ["old"],
          unusable: ["gone"],
        }),
      ),
      http.delete("/api/overrides/:parent", () =>
        HttpResponse.json(
          status === 200
            ? { entries: {}, warnings: [], unusable: [] }
            : { code: "boom", detail: "not forgotten", fields: [] },
          { status },
        ),
      ),
    );
    const { page, choose } = open();
    choose("puck");
    await waitFor(() => expect(toast.warning).toHaveBeenCalled());
    const options = vi.mocked(toast.warning).mock.calls[0]?.[1] as unknown as {
      action: { onClick: () => void };
    };

    page.unmount();
    act(() => {
      options.action.onClick();
    });

    await waitFor(() =>
      expect(status === 200 ? toast.success : toast.error).toHaveBeenCalled(),
    );
  });
});

describe("the version guide, left while saving", () => {
  it("says that the save failed", async () => {
    const { answer, posted } = holdOverrides(500);
    server.use(
      http.get("/api/games/:name/alternatives", () =>
        HttpResponse.json(family("puck")),
      ),
    );
    const { wrapper: Client } = renderWithClient();
    render(
      <Client>
        <MemoryRouter initialEntries={["/fix/puck"]}>
          <Routes>
            <Route path="/fix/:shortName" element={<Guide />} />
            <Route path="/" element={<p>the library</p>} />
          </Routes>
        </MemoryRouter>
      </Client>,
    );
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole("button", {
        name: strings.guide.fix.picture.whatVersion,
      }),
    );
    await user.click(await screen.findByRole("button", { name: /puck2/ }));
    await waitFor(() => expect(posted()).toBe(1));
    await user.click(
      screen.getByRole("link", { name: strings.guide.fix.toLibrary }),
    );
    await screen.findByText("the library");
    answer();
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
  });
});

function Guide() {
  return <FixVersionRoute cart={useCart()} />;
}
