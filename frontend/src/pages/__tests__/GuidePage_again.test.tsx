/**
 * mame-curator-1304 — "Start here" begins the open guide again, and "Copy more
 * games" after a lost connection does not hide a copy that is still running.
 */
import { describe, expect, it } from "vitest";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Link, MemoryRouter } from "react-router";

import { http, HttpResponse, server } from "@/test/handlers";
import { GuidePage } from "../GuidePage";
import {
  g,
  heading,
  MockEventSource,
  press,
  setUpGuideSteps,
  useHandlers,
  walkToCheck,
} from "./_guideStepsFixtures";

setUpGuideSteps();

/** The guide, under a link like the header's "Start here". */
function renderWithEntry() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/start"]}>
        <Link to="/start">again</Link>
        <GuidePage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("GuidePage, begun again", () => {
  it("opens at the first step when its own entry is pressed", async () => {
    useHandlers();
    const user = userEvent.setup();
    renderWithEntry();
    await walkToCheck(user);

    await user.click(screen.getByRole("link", { name: "again" }));

    await heading(g.which.heading);
  });

  it("takes a lost copy up again if it is still running", async () => {
    useHandlers();
    const user = userEvent.setup();
    renderWithEntry();
    await walkToCheck(user);
    await press(user, g.check.start);
    await heading(g.copying.heading);
    server.use(
      http.get("/api/copy/current", () =>
        HttpResponse.json({
          job_id: "job-1",
          state: "running",
          started_at: "2026-12-24T09:00:00Z",
          files_done: 1,
          files_total: 2,
          bytes_done: 1,
          bytes_total: 2,
        }),
      ),
    );
    act(() => {
      const stream = MockEventSource.instances[0]!;
      stream.readyState = MockEventSource.CLOSED;
      stream.onerror?.(new Event("error"));
    });

    await press(user, g.copying.copyMore);

    await heading(g.copying.heading);
    expect(
      await screen.findByRole("button", { name: g.copying.stop }),
    ).toBeVisible();
  });
});
