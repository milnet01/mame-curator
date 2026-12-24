/**
 * The versions of a game, what each row offers, and Launch.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import type { ReactElement } from "react";
import { AlternativesDrawer } from "../AlternativesDrawer";
import { strings } from "@/strings";
import { renderWithRouter, winner, clones } from "./_alternativesFixtures";

describe("AlternativesDrawer", () => {
  it("renders parent + clones when open", () => {
    renderWithRouter(
      <AlternativesDrawer
        open
        onOpenChange={() => {}}
        winner={winner}
        alternatives={[winner, ...clones]}
        onOverride={() => {}}
      />,
    );
    expect(screen.getByText("Pac-Man")).toBeInTheDocument();
    expect(screen.getByText("Pac-Man (fast hack)")).toBeInTheDocument();
    expect(screen.getByText("Pac-Man Jr.")).toBeInTheDocument();
  });

  it("calls onOverride with parent + chosen winner and closes", async () => {
    const user = userEvent.setup();
    const onOverride = vi.fn();
    const onOpenChange = vi.fn();
    renderWithRouter(
      <AlternativesDrawer
        open
        onOpenChange={onOpenChange}
        winner={winner}
        parent="pacman"
        alternatives={[winner, ...clones]}
        onOverride={onOverride}
      />,
    );
    await user.click(
      screen.getByRole("button", { name: "Use this version: Pac-Man Jr." }),
    );
    expect(onOverride).toHaveBeenCalledWith({
      parent: "pacman",
      winner: "pacmanjr",
    });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("mame-curator-1149: keys the choice by the family's parent when a clone is the winner", async () => {
    const user = userEvent.setup();
    const onOverride = vi.fn();
    const [fast, junior] = clones;
    renderWithRouter(
      <AlternativesDrawer
        open
        onOpenChange={() => {}}
        winner={fast!}
        parent="pacman"
        alternatives={[winner, ...clones]}
        onOverride={onOverride}
      />,
    );
    await user.click(
      screen.getByRole("button", {
        name: `Use this version: ${junior!.description}`,
      }),
    );
    expect(onOverride).toHaveBeenCalledWith({
      parent: "pacman",
      winner: "pacmanjr",
    });
  });

  // mame-curator-1161: aria-disabled, so the arrows can still reach it.
  it("disables the use-this-version button on the current winner", async () => {
    const onOverride = vi.fn();
    renderWithRouter(
      <AlternativesDrawer
        open
        onOpenChange={() => {}}
        winner={winner}
        parent="pacman"
        alternatives={[winner, ...clones]}
        onOverride={onOverride}
      />,
    );
    const winnerButton = screen.getByRole("button", {
      name: /Pac-Man.*selected/i,
    });
    expect(winnerButton).toHaveAttribute("aria-disabled", "true");
    await userEvent.setup().click(winnerButton);
    expect(onOverride).not.toHaveBeenCalled();
  });

  it("mame-curator-1146: offers the step-by-step version guide for this game", () => {
    renderWithRouter(
      <AlternativesDrawer
        open
        onOpenChange={() => {}}
        winner={winner}
        alternatives={[winner, ...clones]}
        onOverride={() => {}}
      />,
    );
    expect(
      screen.getByRole("link", { name: strings.guide.fix.entry }),
    ).toHaveAttribute("href", "/fix/pacman");
  });

  it("mame-curator-1146: offers the guide when there is only one version too", () => {
    renderWithRouter(
      <AlternativesDrawer
        open
        onOpenChange={() => {}}
        winner={winner}
        alternatives={[winner]}
        onOverride={() => {}}
      />,
    );
    const link = screen.getByRole("link", { name: strings.guide.fix.entry });
    expect(link).toHaveAttribute("href", "/fix/pacman");
    expect(link).toHaveTextContent(
      "Fix this game's picture or version, step by step",
    );
  });

  it("mame-curator-1146: names each version's chosen picture in its image address", () => {
    const chosen = {
      ...winner,
      picture: { source: "arcadeDB", kind: "snap" as const },
    };
    const [fast, junior] = clones;
    const chosenClone = {
      ...junior!,
      picture: { source: "libretro", kind: "title" as const },
    };
    renderWithRouter(
      <AlternativesDrawer
        open
        onOpenChange={() => {}}
        winner={chosen}
        alternatives={[chosen, fast!, chosenClone]}
        onOverride={() => {}}
      />,
    );
    const rowImage = (name: string) =>
      screen.getByAltText(strings.alternatives.flyerAlt(name));
    expect(rowImage(winner.description)).toHaveAttribute(
      "src",
      "/media/pacman/boxart?v=arcadeDB.snap",
    );
    expect(rowImage(chosenClone.description)).toHaveAttribute(
      "src",
      "/media/pacmanjr/boxart?v=libretro.title",
    );
  });

  it('shows "only version" hint and no rows when alternatives.length === 1 (FP11 § B5)', () => {
    renderWithRouter(
      <AlternativesDrawer
        open
        onOpenChange={() => {}}
        winner={winner}
        alternatives={[winner]}
        onOverride={() => {}}
      />,
    );
    expect(
      screen.getByText(/only version in the library/i),
    ).toBeInTheDocument();
    // The one row would be the winner's, so its button is the one to miss.
    expect(
      screen.queryByRole("button", {
        name: strings.alternatives.selectedAriaLabel(winner.description),
      }),
    ).not.toBeInTheDocument();
  });

  it("renders boxart media on every row (FP11 § B6)", () => {
    renderWithRouter(
      <AlternativesDrawer
        open
        onOpenChange={() => {}}
        winner={winner}
        alternatives={[winner, ...clones]}
        onOverride={() => {}}
      />,
    );
    expect(screen.getByAltText(/Box art for Pac-Man$/)).toHaveAttribute(
      "src",
      "/media/pacman/boxart",
    );
    expect(screen.getByAltText(/Box art for Pac-Man Jr\./)).toHaveAttribute(
      "src",
      "/media/pacmanjr/boxart",
    );
  });

  it("disables Launch and shows the configure hint when RetroArch is not configured (FP22-B)", () => {
    renderWithRouter(
      <AlternativesDrawer
        open
        onOpenChange={() => {}}
        winner={winner}
        alternatives={[winner, ...clones]}
        onOverride={() => {}}
        onLaunch={() => {}}
        retroarchConfigured={false}
      />,
    );
    const launchButton = screen.getByRole("button", {
      name: /Launch in RetroArch/i,
    });
    expect(launchButton).toBeDisabled();
    // The hint text spans a <Link> in the middle, so assert against the
    // combined textContent of the status element rather than getByText.
    const hint = screen.getByRole("status");
    expect(hint.textContent).toMatch(
      /Configure RetroArch in Settings.*to enable launching/i,
    );
    // Hint links to Settings → Paths so the user can fix it in one click.
    const link = screen.getByRole("link", { name: /Settings.*Paths/i });
    expect(link).toHaveAttribute("href", "/settings?tab=paths");
  });

  it("does not call onLaunch when the button is gated (FP22-B)", async () => {
    const user = userEvent.setup();
    const onLaunch = vi.fn();
    renderWithRouter(
      <AlternativesDrawer
        open
        onOpenChange={() => {}}
        winner={winner}
        alternatives={[winner, ...clones]}
        onOverride={() => {}}
        onLaunch={onLaunch}
        retroarchConfigured={false}
      />,
    );
    await user.click(
      screen.getByRole("button", { name: /Launch in RetroArch/i }),
    );
    expect(onLaunch).not.toHaveBeenCalled();
  });

  it("enables Launch when retroarchConfigured is true (FP22-B)", async () => {
    const user = userEvent.setup();
    const onLaunch = vi.fn();
    renderWithRouter(
      <AlternativesDrawer
        open
        onOpenChange={() => {}}
        winner={winner}
        alternatives={[winner, ...clones]}
        onOverride={() => {}}
        onLaunch={onLaunch}
        retroarchConfigured
      />,
    );
    const launchButton = screen.getByRole("button", {
      name: /Launch in RetroArch/i,
    });
    expect(launchButton).toBeEnabled();
    await user.click(launchButton);
    expect(onLaunch).toHaveBeenCalledWith("pacman");
  });

  it("treats undefined retroarchConfigured as not-yet-known and disables Launch (FP22-B)", () => {
    // setupCheck.data is undefined while the query is loading; the button
    // should not be clickable until we have a definitive answer, otherwise
    // the user can race the query and trigger a 422.
    renderWithRouter(
      <AlternativesDrawer
        open
        onOpenChange={() => {}}
        winner={winner}
        alternatives={[winner, ...clones]}
        onOverride={() => {}}
        onLaunch={() => {}}
      />,
    );
    expect(
      screen.getByRole("button", { name: /Launch in RetroArch/i }),
    ).toBeDisabled();
  });

  // review-code 2026-09-28 (lane 02) — the 1107 error state.
  describe("load-failure state", () => {
    const wrap = (ui: ReactElement) => (
      <QueryClientProvider
        client={
          new QueryClient({ defaultOptions: { queries: { retry: false } } })
        }
      >
        <MemoryRouter>{ui}</MemoryRouter>
      </QueryClientProvider>
    );

    it("keeps showing loaded rows when only a background refetch failed", () => {
      renderWithRouter(
        <AlternativesDrawer
          open
          onOpenChange={() => {}}
          winner={winner}
          alternatives={[winner, ...clones]}
          error
          onRetry={() => {}}
          onOverride={() => {}}
        />,
      );
      expect(
        screen.getByText(strings.alternatives.familySummary(3)),
      ).toBeInTheDocument();
      expect(
        screen.queryByText(strings.alternatives.loadFailed),
      ).not.toBeInTheDocument();
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    });

    // mame-curator-1233 (RL-42, RR-10-4): plain `disabled` would drop a
    // keyboard user's focus when the retry fails again.
    it("keeps Retry focusable while retrying, and ignores presses", async () => {
      const user = userEvent.setup();
      const onRetry = vi.fn();
      renderWithRouter(
        <AlternativesDrawer
          open
          onOpenChange={() => {}}
          winner={winner}
          alternatives={[]}
          error
          onRetry={onRetry}
          retrying
          onOverride={() => {}}
        />,
      );
      const button = screen.getByRole("button", {
        name: strings.common.retrying,
      });
      expect(button).not.toBeDisabled();
      expect(button).toHaveAttribute("aria-disabled", "true");
      await user.click(button);
      expect(onRetry).not.toHaveBeenCalled();
    });

    it("announces what failed, not just the Retry label", () => {
      renderWithRouter(
        <AlternativesDrawer
          open
          onOpenChange={() => {}}
          winner={winner}
          alternatives={[]}
          error
          onOverride={() => {}}
        />,
      );
      expect(screen.getByRole("alert")).toHaveTextContent(
        strings.alternatives.loadFailed,
      );
    });

    it("an arrow reaches the first row after a retry loads the family", async () => {
      const user = userEvent.setup();
      const props = {
        open: true,
        onOpenChange: () => {},
        winner,
        onOverride: () => {},
      };
      const { rerender } = render(
        wrap(<AlternativesDrawer {...props} alternatives={[]} error />),
      );
      await user.keyboard("{ArrowDown}");
      rerender(
        wrap(
          <AlternativesDrawer {...props} alternatives={[winner, ...clones]} />,
        ),
      );
      await user.keyboard("{ArrowDown}");
      expect(
        screen.getByRole("button", { name: /Pac-Man.*selected/i }),
      ).toHaveFocus();
      expect(
        screen.getByText("Pac-Man").closest("[data-highlighted]"),
      ).not.toBeNull();
    });
  });
});
