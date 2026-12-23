/**
 * mame-curator-1249 (CR-08-4): the cart bar says how big the chosen games
 * are. User decision 2026-11-16: build it.
 */
import { describe, expect, it } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";

import { LibraryCartArea } from "../LibraryCartArea";
import { makeFakeCart } from "@/pages/__tests__/_libraryPageFixtures";
import { strings } from "@/strings";
import { http, HttpResponse, server } from "@/test/handlers";
import { renderWithClient } from "@/test/renderWithClient";

function renderArea(items: { shortName: string; chosenVariant?: string }[]) {
  const asked: string[][] = [];
  server.use(
    http.post("/api/games/validate", async ({ request }) => {
      const body = (await request.json()) as { short_names: string[] };
      asked.push(body.short_names);
      return HttpResponse.json({
        existing: body.short_names,
        missing: [],
        total_bytes: 3 * 1024 ** 3,
      });
    }),
  );
  const { wrapper: Wrapper, qc } = renderWithClient();
  render(
    <Wrapper>
      <LibraryCartArea
        cart={{ ...makeFakeCart(), items }}
        expanded={false}
        onExpandedChange={() => {}}
        simple={false}
        bulkAddTotal={null}
        onBulkAdd={() => {}}
        bulkAdding={false}
        onDryRun={() => {}}
        onCopy={() => {}}
        copyDisabled={false}
      />
    </Wrapper>,
  );
  return { asked, qc };
}

describe("the cart bar's size", () => {
  it("shows the chosen versions' total size", async () => {
    const { asked } = renderArea([
      { shortName: "pacman" },
      { shortName: "galaga", chosenVariant: "galagao" },
    ]);
    expect(
      await screen.findByText(strings.guide.size(3 * 1024 ** 3), {
        exact: false,
      }),
    ).toBeInTheDocument();
    expect(asked).toEqual([["pacman", "galagao"]]);
  });

  it("asks nothing for an empty cart", async () => {
    const { asked, qc } = renderArea([]);
    expect(screen.getByText(strings.library.cart.summaryEmpty)).toBeVisible();
    // A request the hook had started would be answered, and counted, by now.
    await waitFor(() => expect(qc.isFetching()).toBe(0));
    expect(asked).toEqual([]);
  });
});
