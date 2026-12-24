/**
 * A game with two other versions, for the AlternativesDrawer tests.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import type { ReactElement } from "react";
import type { GameCard } from "@/api/types";

// FP22-B introduced a <Link> in the disabled-Launch hint, so any render
// that exercises the Launch path needs a router context. P10 chunk 11 added
// an AboutSection (react-query), so the wrapper also provides a QueryClient
// (the wiki GET is served by the default MSW handler → null / no section).
export function renderWithRouter(ui: ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

// `short_name` + `description` are required per fixture; the rest default
// to the Namco/Midway/1980 shape these tests share (mame-curator-1055n).
function makeGameCard(
  overrides: Partial<GameCard> & Pick<GameCard, "short_name" | "description">,
): GameCard {
  return {
    year: 1980,
    manufacturer: "Namco",
    publisher: "Midway",
    developer: "Namco",
    badges: [],
    picture: null,
    ...overrides,
  };
}

export const winner: GameCard = makeGameCard({
  short_name: "pacman",
  description: "Pac-Man",
});
export const clones: GameCard[] = [
  makeGameCard({ short_name: "pacmanf", description: "Pac-Man (fast hack)" }),
  makeGameCard({
    short_name: "pacmanjr",
    description: "Pac-Man Jr.",
    year: 1981,
  }),
];
