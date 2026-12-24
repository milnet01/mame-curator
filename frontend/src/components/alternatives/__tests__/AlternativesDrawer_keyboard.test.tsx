/**
 * Moving through the versions with the keyboard, and where focus goes.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { AlternativesDrawer } from "../AlternativesDrawer";
import { renderWithRouter, winner, clones } from "./_alternativesFixtures";

describe("AlternativesDrawer: focus", () => {
  // mame-curator-1144 review: the browser half, that the panel really scrolls,
  // is in frontend/e2e/library-keyboard.spec.ts.
  it("brings the highlighted row into view as the arrows move it", async () => {
    const user = userEvent.setup();
    const scrolled: Array<Element | null> = [];
    const spy = vi
      .spyOn(HTMLElement.prototype, "scrollIntoView")
      .mockImplementation(function (this: HTMLElement) {
        scrolled.push(this.closest("li"));
      });
    renderWithRouter(
      <AlternativesDrawer
        open
        onOpenChange={() => {}}
        winner={winner}
        alternatives={[winner, ...clones]}
        onOverride={() => {}}
      />,
    );
    const rowOf = (text: string) => screen.getByText(text).closest("li");
    scrolled.length = 0;
    await user.keyboard("{ArrowDown}");
    expect(scrolled).toContain(rowOf("Pac-Man (fast hack)"));
    await user.keyboard("{ArrowUp}");
    expect(scrolled).toContain(rowOf("Pac-Man"));
    spy.mockRestore();
  });

  it("gives focus back to what opened it when it closes", async () => {
    const opener = document.createElement("button");
    document.body.append(opener);
    opener.focus();
    const props = {
      onOpenChange: () => {},
      winner,
      alternatives: [winner, ...clones],
      onOverride: () => {},
    };
    const qc = new QueryClient();
    const tree = (open: boolean) => (
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <AlternativesDrawer {...props} open={open} />
        </MemoryRouter>
      </QueryClientProvider>
    );
    const { rerender } = render(tree(true));
    await waitFor(() => expect(opener).not.toHaveFocus());
    rerender(tree(false));
    await waitFor(() => expect(opener).toHaveFocus());
    opener.remove();
  });
});

// mame-curator-1161: one cursor. The arrows move real focus along the rows,
// the highlight is on the row that has focus, and Enter and R act on it.
describe("AlternativesDrawer: one cursor (mame-curator-1161)", () => {
  function setup() {
    const onOverride = vi.fn();
    const onSetReviewState = vi.fn();
    renderWithRouter(
      <AlternativesDrawer
        open
        onOpenChange={() => {}}
        winner={winner}
        parent="pacman"
        alternatives={[winner, ...clones]}
        onOverride={onOverride}
        onSetReviewState={onSetReviewState}
        onClearReviewState={() => {}}
      />,
    );
    return { onOverride, onSetReviewState, user: userEvent.setup() };
  }
  const rowButton = (name: RegExp) => screen.getByRole("button", { name });
  const highlighted = () =>
    Array.from(document.querySelectorAll("[data-highlighted]"));

  it("the arrows move focus along the rows, and the highlight goes with it", async () => {
    const { user } = setup();
    act(() => rowButton(/Pac-Man \(fast hack\)/i).focus());
    await user.keyboard("{ArrowDown}");
    const jr = rowButton(/Pac-Man Jr\./i);
    expect(jr).toHaveFocus();
    expect(highlighted()).toEqual([jr.closest("[data-highlighted]")]);
    await user.keyboard("{ArrowUp}{ArrowUp}");
    expect(rowButton(/Pac-Man.*selected/i)).toHaveFocus();
  });

  it("Tab onto a row moves the highlight there, and Enter chooses that row", async () => {
    const { user, onOverride } = setup();
    const jr = rowButton(/Pac-Man Jr\./i);
    act(() => jr.focus());
    expect(highlighted()).toEqual([jr.closest("[data-highlighted]")]);
    await user.keyboard("{Enter}");
    expect(onOverride).toHaveBeenCalledWith({
      parent: "pacman",
      winner: "pacmanjr",
    });
  });

  it("R marks the row that has focus", async () => {
    const { user, onSetReviewState } = setup();
    act(() => rowButton(/Pac-Man Jr\./i).focus());
    await user.keyboard("r");
    expect(onSetReviewState).toHaveBeenCalledWith("pacmanjr", "reviewed");
  });

  it("no row is highlighted or marked while focus is outside the rows, and an arrow comes back", async () => {
    const { user, onSetReviewState } = setup();
    const fast = rowButton(/Pac-Man \(fast hack\)/i);
    act(() => fast.focus());
    act(() => screen.getByRole("button", { name: "Close" }).focus());
    expect(highlighted()).toEqual([]);
    // R acts on the row that has focus, and none has.
    await user.keyboard("r");
    expect(onSetReviewState).not.toHaveBeenCalled();
    await user.keyboard("{ArrowDown}");
    expect(fast).toHaveFocus();
  });

  it("the chosen version's row takes focus and choosing it again does nothing", async () => {
    const { user, onOverride } = setup();
    act(() => rowButton(/Pac-Man \(fast hack\)/i).focus());
    await user.keyboard("{ArrowUp}");
    const chosen = rowButton(/Pac-Man.*selected/i);
    expect(chosen).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(onOverride).not.toHaveBeenCalled();
  });
});
