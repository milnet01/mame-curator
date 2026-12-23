/** mame-curator-1291 (12.1): the chip counts every game the filters match. */
import { describe, expect, it } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";

import { useReviewStateSet } from "@/hooks/useReviewState";
import { strings } from "@/strings";
import { http, HttpResponse, server } from "@/test/handlers";
import { renderWithClient } from "@/test/renderWithClient";
import { ProgressChip } from "../ProgressChip";

/** Answers the pending count, once `held` allows, and records each query sent. */
function servePending(pending: { total: number }, held?: Promise<void>) {
  const asked: URLSearchParams[] = [];
  server.use(
    http.get("/api/games", async ({ request }) => {
      asked.push(new URL(request.url).searchParams);
      await held;
      return HttpResponse.json({
        items: [],
        page: 1,
        page_size: 1,
        total: pending.total,
        total_bytes: 0,
      });
    }),
  );
  return asked;
}

describe("ProgressChip", () => {
  it("counts the whole filter set, asking with the same filters", async () => {
    const asked = servePending({ total: 750 });
    const { wrapper } = renderWithClient();
    render(
      <ProgressChip
        query={{ pageSize: 200, publisher: "Capcom", reviewState: "all" }}
        total={1000}
      />,
      { wrapper },
    );
    expect(
      await screen.findByText(strings.library.progressChip(250, 1000, "25.0")),
    ).toBeInTheDocument();
    expect(asked[0]?.get("publisher")).toBe("Capcom");
    expect(asked[0]?.get("review_state")).toBe("pending");
  });

  it("counts again once a mark is saved", async () => {
    const pending = { total: 10 };
    servePending(pending);
    server.use(
      http.post("/api/state", () => {
        pending.total = 9;
        return HttpResponse.json({ entries: { sf2: "reviewed" } });
      }),
    );
    const { wrapper } = renderWithClient();
    let mark = () => {};
    function Page() {
      const { mutate } = useReviewStateSet();
      mark = () => mutate({ short_name: "sf2", state: "reviewed" });
      return (
        <ProgressChip
          query={{ pageSize: 200, reviewState: "all" }}
          total={10}
        />
      );
    }
    render(<Page />, { wrapper });
    await screen.findByText(strings.library.progressChip(0, 10, "0.0"));
    act(() => mark());
    expect(
      await screen.findByText(strings.library.progressChip(1, 10, "10.0")),
    ).toBeInTheDocument();
  });

  it("counts every game as handled under a filter for one mark", async () => {
    servePending({ total: 750 });
    const { wrapper } = renderWithClient();
    render(
      <ProgressChip
        query={{ pageSize: 200, reviewState: "skipped" }}
        total={40}
      />,
      { wrapper },
    );
    expect(
      await screen.findByText(strings.library.progressChip(40, 40, "100.0")),
    ).toBeInTheDocument();
  });

  it("shows nothing until the list has loaded", async () => {
    const asked = servePending({ total: 5 });
    const { wrapper } = renderWithClient();
    render(
      <ProgressChip
        query={{ pageSize: 200, reviewState: "all" }}
        total={null}
      />,
      { wrapper },
    );
    await waitFor(() => expect(asked).toHaveLength(1));
    expect(screen.queryByTestId("library-progress-chip")).toBeNull();
  });

  it("shows nothing until the pending count has come", async () => {
    let answer = () => {};
    const held = new Promise<void>((resolve) => (answer = resolve));
    const asked = servePending({ total: 5 }, held);
    const { wrapper } = renderWithClient();
    render(
      <ProgressChip query={{ pageSize: 200, reviewState: "all" }} total={10} />,
      { wrapper },
    );
    await waitFor(() => expect(asked).toHaveLength(1));
    expect(screen.queryByTestId("library-progress-chip")).toBeNull();
    answer();
    expect(
      await screen.findByText(strings.library.progressChip(5, 10, "50.0")),
    ).toBeInTheDocument();
  });
});
