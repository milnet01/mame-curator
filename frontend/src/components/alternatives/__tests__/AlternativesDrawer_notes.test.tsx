/**
 * mame-curator-1249 (CR-09-1): the side panel shows why the version in use
 * was picked, and the game's notes, which save when the box is left.
 * User decision 2026-11-11: show both.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";

import { AlternativesDrawer } from "../AlternativesDrawer";
import type { GameCard } from "@/api/types";
import { strings } from "@/strings";
import { http, HttpResponse, server } from "@/test/handlers";

const card = (short_name: string, description: string): GameCard => ({
  short_name,
  description,
  year: 1980,
  manufacturer: "Namco",
  publisher: "Midway",
  developer: "Namco",
  badges: [],
  picture: null,
});

function renderDrawer(winner: GameCard) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const view = (w: GameCard) => (
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <AlternativesDrawer
          open
          onOpenChange={() => {}}
          winner={w}
          parent="pacman"
          alternatives={[w, card("pacmanf", "Pac-Man (fast hack)")]}
          onOverride={() => {}}
        />
      </MemoryRouter>
    </QueryClientProvider>
  );
  const result = render(view(winner));
  return { ...result, show: (w: GameCard) => result.rerender(view(w)) };
}

function serve(notes: Record<string, string>) {
  const saved: { name: string; notes: string }[] = [];
  server.use(
    http.get("/api/games/:name/explanation", ({ params }) =>
      HttpResponse.json({
        short_name: params.name,
        parent: "pacman",
        candidates: ["pacman", "pacmanf"],
        hits: [{ name: "region", detail: "World beats Japan" }],
      }),
    ),
    http.get("/api/games/:name/notes", ({ params }) =>
      HttpResponse.json({ notes: notes[String(params.name)] ?? "" }),
    ),
    http.put("/api/games/:name/notes", async ({ params, request }) => {
      const body = (await request.json()) as { notes: string };
      saved.push({ name: String(params.name), notes: body.notes });
      return HttpResponse.json(body);
    }),
  );
  return saved;
}

describe("AlternativesDrawer: why picked, and notes", () => {
  it("shows why the version in use was picked", async () => {
    serve({});
    renderDrawer(card("pacman", "Pac-Man"));
    expect(
      await screen.findByText(strings.alternatives.whyPickedTitle),
    ).toBeInTheDocument();
    expect(screen.getByText("World beats Japan")).toBeInTheDocument();
  });

  it("shows the game's notes and saves a change when the box is left", async () => {
    const saved = serve({ pacman: "hard rom set" });
    const user = userEvent.setup();
    renderDrawer(card("pacman", "Pac-Man"));
    const box = await screen.findByDisplayValue("hard rom set");
    await user.clear(box);
    await user.type(box, "beaten");
    await user.tab();
    await waitFor(() =>
      expect(saved).toEqual([{ name: "pacman", notes: "beaten" }]),
    );
  });

  // Back to a game whose notes are already loaded: the box must not keep
  // the other game's text (NotesEditor's key contract).
  it("shows each game's own notes as the panel moves between them", async () => {
    serve({ pacman: "first", galaga: "second" });
    const pacman = card("pacman", "Pac-Man");
    const { show } = renderDrawer(pacman);
    await screen.findByDisplayValue("first");
    show(card("galaga", "Galaga"));
    await screen.findByDisplayValue("second");
    show(pacman);
    expect(await screen.findByDisplayValue("first")).toBeInTheDocument();
  });
});
