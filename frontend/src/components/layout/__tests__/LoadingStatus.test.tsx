/**
 * mame-curator-1291: many screen readers say nothing for a live region that
 * arrives with its words inside, so the shell holds one from the start.
 */
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";

import { AppShell } from "../AppShell";
import { LoadingStatus } from "../LoadingStatus";

const shell = (loading: boolean) => (
  <MemoryRouter>
    <AppShell cartCount={0} onCmdK={() => {}} onOpenCart={() => {}}>
      {loading ? <LoadingStatus message="Loading stats…" /> : <p>the stats</p>}
    </AppShell>
  </MemoryRouter>
);

describe("LoadingStatus in the shell", () => {
  it("speaks through a region that was already on the page", () => {
    const { rerender } = render(shell(false));
    const region = screen.getByRole("status");
    expect(region).toBeEmptyDOMElement();

    rerender(shell(true));
    // The one region, and not a second one beside the words on the page.
    expect(screen.getByRole("status")).toBe(region);
    expect(region).toHaveTextContent("Loading stats…");
    expect(screen.getByRole("main")).toHaveTextContent("Loading stats…");

    rerender(shell(false));
    expect(region).toBeEmptyDOMElement();
  });
});
