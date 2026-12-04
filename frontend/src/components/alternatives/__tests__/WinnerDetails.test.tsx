import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import { strings } from "@/strings";
import { http, HttpResponse, server } from "@/test/handlers";
import { makeClientWrapper } from "@/test/renderWithClient";
import { WinnerDetails } from "../WinnerDetails";

// mame-curator-1283 (RC30-09-3): "Why was this picked?" says when it is
// loading and when it failed, as the notes do.
describe("WinnerDetails: why this version was picked", () => {
  it("says it is loading, then that it failed", async () => {
    let fail!: () => void;
    const answered = new Promise<void>((resolve) => (fail = resolve));
    server.use(
      http.get("/api/games/:name/explanation", async () => {
        await answered;
        return HttpResponse.json(
          { code: "boom", detail: "no", fields: [] },
          { status: 500 },
        );
      }),
    );
    render(<WinnerDetails shortName="pacman" />, {
      wrapper: makeClientWrapper(),
    });
    expect(
      await screen.findByText(strings.alternatives.whyPickedLoading),
    ).toBeInTheDocument();
    fail();
    expect(
      await screen.findByText(strings.alternatives.whyPickedLoadFailed),
    ).toBeInTheDocument();
  });
});
