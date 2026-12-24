import { describe, expect, it } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { strings } from "@/strings";
import { http, HttpResponse, server } from "@/test/handlers";
import { makeClientWrapper, renderWithClient } from "@/test/renderWithClient";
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

describe("WinnerDetails: notes", () => {
  it("says they are loading", async () => {
    let answer!: () => void;
    const answered = new Promise<void>((resolve) => (answer = resolve));
    server.use(
      http.get("/api/games/:name/notes", async () => {
        await answered;
        return HttpResponse.json({ notes: "kept" });
      }),
    );
    render(<WinnerDetails shortName="pacman" />, {
      wrapper: makeClientWrapper(),
    });
    expect(
      screen.getByText(strings.alternatives.notesLoading),
    ).toBeInTheDocument();
    answer();
    expect(await screen.findByRole("textbox")).toHaveValue("kept");
    expect(
      screen.queryByText(strings.alternatives.notesLoading),
    ).not.toBeInTheDocument();
  });

  it("saves unsaved notes to their own game when the game changes", async () => {
    const saved: unknown[] = [];
    server.use(
      http.get("/api/games/:name/notes", () =>
        HttpResponse.json({ notes: "" }),
      ),
      http.put("/api/games/:name/notes", async ({ params, request }) => {
        const body = (await request.json()) as { notes: string };
        saved.push([params.name, body.notes]);
        return HttpResponse.json(body);
      }),
    );
    const { rerender } = render(<WinnerDetails shortName="pacman" />, {
      wrapper: makeClientWrapper(),
    });
    await userEvent.type(await screen.findByRole("textbox"), "mine");
    rerender(<WinnerDetails shortName="puckman" />);
    await waitFor(() => expect(saved).toEqual([["pacman", "mine"]]));
  });
});

describe("WinnerDetails: a game reopened while its notes are saving", () => {
  async function closeWhileSaving(status: number) {
    let answer!: () => void;
    const answered = new Promise<void>((resolve) => (answer = resolve));
    server.use(
      http.get("/api/games/:name/notes", () =>
        HttpResponse.json({ notes: "old" }),
      ),
      http.put("/api/games/:name/notes", async () => {
        await answered;
        return HttpResponse.json(
          status === 200
            ? { notes: "old and new" }
            : { code: "boom", detail: "no", fields: [] },
          { status },
        );
      }),
    );
    const { wrapper, qc } = renderWithClient();
    const first = render(<WinnerDetails shortName="pacman" />, { wrapper });
    await userEvent.type(await screen.findByRole("textbox"), " and new");
    first.unmount();
    // The save starts a few ticks after the panel has gone.
    await act(async () => {});
    return { wrapper, qc, answer };
  }

  it("shows the text being saved", async () => {
    const { wrapper, answer } = await closeWhileSaving(200);
    render(<WinnerDetails shortName="pacman" />, { wrapper });
    expect(screen.getByRole("textbox")).toHaveValue("old and new");
    answer();
  });

  it("shows the old note again once the save has failed", async () => {
    const { qc, answer } = await closeWhileSaving(500);
    await waitFor(() =>
      expect(qc.getQueryData(["notes", "pacman"])).toEqual({
        notes: "old and new",
      }),
    );
    answer();
    await waitFor(() =>
      expect(qc.getQueryData(["notes", "pacman"])).toEqual({ notes: "old" }),
    );
  });
});

// mame-curator-1303: a Backup import changes the notes under a cached answer.
// An editor opened on the old text would save it over the imported note.
describe("WinnerDetails: notes cached from earlier", () => {
  function openWithCached(answer: () => Response) {
    server.use(http.get("/api/games/:name/notes", answer));
    const { wrapper, qc } = renderWithClient();
    qc.setQueryData(["notes", "pacman"], { notes: "old" });
    render(<WinnerDetails shortName="pacman" />, { wrapper });
  }

  it("opens on what the server holds now", async () => {
    openWithCached(() => HttpResponse.json({ notes: "imported" }));
    await waitFor(() =>
      expect(screen.getByRole("textbox")).toHaveValue("imported"),
    );
  });

  it("does not open on them when they cannot be loaded", async () => {
    openWithCached(() =>
      HttpResponse.json(
        { code: "boom", detail: "no", fields: [] },
        { status: 500 },
      ),
    );
    expect(
      await screen.findByText(strings.alternatives.notesLoadFailed),
    ).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });
});
