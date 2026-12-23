import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FeaturedTilesRow } from "@/components/library/FeaturedTilesRow";
import { strings } from "@/strings";

describe("FeaturedTilesRow", () => {
  it("renders each tile from strings.library.featured.tiles", () => {
    render(
      <FeaturedTilesRow
        counts={{}}
        activeTileId={null}
        onTileSelect={() => {}}
      />,
    );
    for (const tile of strings.library.featured.tiles) {
      expect(screen.getByText(tile.title)).toBeInTheDocument();
    }
  });

  it("shows count when provided", () => {
    render(
      <FeaturedTilesRow
        counts={{ "beat-em-ups": 51 }}
        activeTileId={null}
        onTileSelect={() => {}}
      />,
    );
    expect(screen.getByText(/51 games/i)).toBeInTheDocument();
  });

  it("emits onTileSelect with the tile id on click", async () => {
    const user = userEvent.setup();
    const onTileSelect = vi.fn();
    render(
      <FeaturedTilesRow
        counts={{}}
        activeTileId={null}
        onTileSelect={onTileSelect}
      />,
    );
    // DS04 T3.2: query by accessible role + name rather than
    // `.closest('button')` from a label text node — RTL idiom that
    // also surfaces an a11y regression if the tile stops being a
    // proper button.
    const button = screen.getByRole("button", { name: "Capcom Classics" });
    await user.click(button);
    expect(onTileSelect).toHaveBeenCalledWith("capcom-classics");
  });

  it("marks the active tile with aria-pressed=true", () => {
    render(
      <FeaturedTilesRow
        counts={{}}
        activeTileId="beat-em-ups"
        onTileSelect={() => {}}
      />,
    );
    // DS04 T3.2 idiom (matches the click test above): query by role+name so
    // the test fails clearly if the tile stops being a proper button, rather
    // than NPE-ing on a null `.closest('button')`.
    const active = screen.getByRole("button", { name: "Beat 'em Ups" });
    expect(active).toHaveAttribute("aria-pressed", "true");
  });

  // mame-curator-1291 (12.8)
  it("describes a tile by its description and count, once known", () => {
    const row = (counts: Record<string, number>) => (
      <FeaturedTilesRow
        counts={counts}
        activeTileId={null}
        onTileSelect={() => {}}
      />
    );
    const { rerender } = render(row({}));
    const tile = screen.getByRole("button", { name: "Best of 1992" });
    expect(tile).toHaveAccessibleDescription("Arcade titles released in 1992");
    rerender(row({ "best-of-1992": 51 }));
    expect(tile).toHaveAccessibleDescription(
      "Arcade titles released in 1992 51 games",
    );
  });
});
