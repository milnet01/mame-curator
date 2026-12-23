import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { SessionsPage } from "../SessionsPage";
import { strings } from "@/strings";
import type { Session } from "@/api/types";

const sessions: Record<string, Session> = {
  fighters: {
    include_genres: ["Fighting"],
    include_publishers: [],
    include_developers: [],
    include_year_range: [1990, 1999],
  },
  shooters: {
    include_genres: ["Shooter", "Shooter / *"],
    include_publishers: [],
    include_developers: [],
    include_year_range: null,
  },
};

describe("SessionsPage", () => {
  it("lists sessions with the active one badged", () => {
    render(
      <SessionsPage
        sessions={sessions}
        active="fighters"
        onActivate={() => {}}
        onDeactivate={() => {}}
        onDelete={() => {}}
        onCreate={() => {}}
      />,
    );
    expect(screen.getByText("fighters")).toBeInTheDocument();
    expect(screen.getByText("shooters")).toBeInTheDocument();
    // mame-curator-1294: the pattern a main type saves is not shown.
    expect(screen.queryByText(/Shooter \/ \*/)).toBeNull();
    // FP31: pin the active-badge count at exactly 1 — `toBeGreaterThan(0)`
    // would have passed a regression that mistakenly badged every session.
    const badge = screen.getByText(strings.sessions.activeBadge);
    expect(screen.getByText("fighters").closest("li")).toContainElement(badge);
  });

  it("calls onActivate when the user activates a session", async () => {
    const user = userEvent.setup();
    const onActivate = vi.fn();
    render(
      <SessionsPage
        sessions={sessions}
        active={null}
        onActivate={onActivate}
        onDeactivate={() => {}}
        onDelete={() => {}}
        onCreate={() => {}}
      />,
    );
    await user.click(
      screen.getByRole("button", { name: /activate fighters/i }),
    );
    expect(onActivate).toHaveBeenCalledWith("fighters");
  });

  it("calls onDeactivate when the user deactivates the active session", async () => {
    const user = userEvent.setup();
    const onDeactivate = vi.fn();
    render(
      <SessionsPage
        sessions={sessions}
        active="fighters"
        onActivate={() => {}}
        onDeactivate={onDeactivate}
        onDelete={() => {}}
        onCreate={() => {}}
      />,
    );
    await user.click(screen.getByRole("button", { name: /deactivate/i }));
    expect(onDeactivate).toHaveBeenCalled();
  });

  it("shows an empty hint when no sessions exist", () => {
    render(
      <SessionsPage
        sessions={{}}
        active={null}
        onActivate={() => {}}
        onDeactivate={() => {}}
        onDelete={() => {}}
        onCreate={() => {}}
      />,
    );
    expect(screen.getByText(/no saved sessions yet/i)).toBeInTheDocument();
  });

  // mame-curator-1283 (RC30-09-5): a range open at one end says so in words.
  it("words a year range open at one end", () => {
    const open: Record<string, Session> = {
      later: { ...sessions.fighters!, include_year_range: [1985, null] },
      earlier: { ...sessions.fighters!, include_year_range: [null, 1990] },
    };
    render(
      <SessionsPage
        sessions={open}
        active={null}
        onActivate={() => {}}
        onDeactivate={() => {}}
        onDelete={() => {}}
        onCreate={() => {}}
      />,
    );
    expect(screen.getByText(/Years: 1985 onwards/)).toBeInTheDocument();
    expect(screen.getByText(/Years: up to 1990/)).toBeInTheDocument();
  });
});
