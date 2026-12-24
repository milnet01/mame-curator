/**
 * mame-curator-1302 — the banner about the clone list waits on
 * /api/setup/check, and must not push games down once they show.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { screen, waitFor } from "@testing-library/react";

import { strings } from "@/strings";
import { http, HttpResponse, server } from "@/test/handlers";
import { LibraryPage } from "../LibraryPage";
import {
  libraryPageBaseHandlers,
  makeFakeCart,
  makeGameCard,
  makeGamesPage,
  renderLibraryPageTree,
  setupCheckFixture,
} from "./_libraryPageFixtures";

// jsdom has no layout, and the grid draws no card without a sized scroll area
// (LibraryPage_loading_state.test.tsx says which sizes the virtualizer reads).
const SIZES = {
  clientHeight: 600,
  clientWidth: 1200,
  offsetHeight: 600,
  offsetWidth: 1200,
};
const realRect = HTMLElement.prototype.getBoundingClientRect;
const realSizes = Object.keys(SIZES).map(
  (key) =>
    [key, Object.getOwnPropertyDescriptor(HTMLElement.prototype, key)] as const,
);

beforeAll(() => {
  for (const [key, value] of Object.entries(SIZES)) {
    Object.defineProperty(HTMLElement.prototype, key, {
      configurable: true,
      get: () => value,
    });
  }
  HTMLElement.prototype.getBoundingClientRect = () =>
    new DOMRect(0, 0, 1200, 600);
});

afterAll(() => {
  HTMLElement.prototype.getBoundingClientRect = realRect;
  for (const [key, descriptor] of realSizes) {
    if (descriptor) {
      Object.defineProperty(HTMLElement.prototype, key, descriptor);
    } else {
      delete (HTMLElement.prototype as unknown as Record<string, unknown>)[key];
    }
  }
});

const banner = strings.library.listxmlMissing.title;

/** The games answer at once; the setup check when `answer` is called, with a
 *  clone list that is missing. */
function open(status = 200) {
  let answer!: () => void;
  const answered = new Promise<void>((resolve) => (answer = resolve));
  let gamesAsked = false;
  server.use(
    ...libraryPageBaseHandlers(),
    http.get("/api/games", () => {
      gamesAsked = true;
      return HttpResponse.json(
        makeGamesPage([
          makeGameCard({ short_name: "puck", description: "Puck World" }),
        ]),
      );
    }),
  );
  server.use(
    http.get("/api/setup/check", async () => {
      await answered;
      return status === 200
        ? HttpResponse.json(setupCheckFixture)
        : HttpResponse.json(
            { code: "boom", detail: "no", fields: [] },
            { status },
          );
    }),
  );
  const view = renderLibraryPageTree(
    <LibraryPage
      cart={makeFakeCart()}
      cartExpanded={false}
      onCartExpandedChange={() => {}}
    />,
  );
  return { ...view, answer, gamesAsked: () => gamesAsked };
}

const follows = (first: Node, second: Node) =>
  (first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING) !==
  0;

describe("LibraryPage: the games and the setup check's banner", () => {
  it("holds the games until the answer, then shows the banner above", async () => {
    const { answer, qc, gamesAsked } = open();
    // The games are here, and still not shown.
    await waitFor(() => expect(gamesAsked()).toBe(true));
    await waitFor(() => expect(qc.isFetching({ queryKey: ["games"] })).toBe(0));
    expect(screen.queryByText("Puck World")).not.toBeInTheDocument();
    answer();
    const game = await screen.findByText("Puck World");
    expect(follows(screen.getByText(banner), game)).toBe(true);
  });

  it("shows the games when the check fails", async () => {
    const { answer } = open(500);
    answer();
    expect(await screen.findByText("Puck World")).toBeInTheDocument();
  });

  it("gives up on a slow check, and puts a late banner below the games", async () => {
    const { answer } = open();
    const game = await screen.findByText("Puck World");
    expect(screen.queryByText(banner)).not.toBeInTheDocument();
    answer();
    const late = await screen.findByText(banner);
    expect(follows(game, late)).toBe(true);
    // The same card, where it was: nothing was drawn afresh.
    expect(screen.getByText("Puck World")).toBe(game);
  });
});
