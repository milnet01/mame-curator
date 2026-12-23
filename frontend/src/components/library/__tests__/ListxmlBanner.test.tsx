import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";

import { ListxmlBanner } from "../ListxmlBanner";

function renderBanner(props: {
  exists: boolean | undefined;
  cloneofMapSize?: number;
}) {
  return render(
    <MemoryRouter>
      <ListxmlBanner {...props} />
    </MemoryRouter>,
  );
}

describe("ListxmlBanner", () => {
  it("renders a warning when listxml is missing", () => {
    renderBanner({ exists: false });
    // FP24-Y: role="status" (polite live region) — informational notice,
    // not the assertive role="alert" reserved for time-sensitive errors.
    expect(screen.getByRole("status")).toBeInTheDocument();
    // Banner names the file kind and the user-visible consequence so the
    // user can connect the symptom (duplicates) to the cause (no listxml).
    expect(screen.getByText(/listxml not configured/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /settings/i })).toHaveAttribute(
      "href",
      // mame-curator-1254: straight to the tab that holds the field.
      "/settings?tab=paths",
    );
  });

  it("does not render when listxml is fully loaded", () => {
    const { container } = renderBanner({ exists: true, cloneofMapSize: 27604 });
    expect(container).toBeEmptyDOMElement();
  });

  it("does not render while the setup-check is still loading (exists=undefined)", () => {
    const { container } = renderBanner({ exists: undefined });
    expect(container).toBeEmptyDOMElement();
  });

  // mame-curator-1294: moved after start-up, so its data is still in use.
  it("does not render when the file is gone but its data is loaded", () => {
    const { container } = renderBanner({
      exists: false,
      cloneofMapSize: 27604,
    });
    expect(container).toBeEmptyDOMElement();
  });

  it("renders empty-parse body when exists=true and cloneofMapSize=0", () => {
    renderBanner({ exists: true, cloneofMapSize: 0 });
    expect(
      screen.getByText(
        /listxml file could not be read, or it lists no clone games/i,
      ),
    ).toBeInTheDocument();
  });

  it("does not say the file is not configured when one is set (mame-curator-1200)", () => {
    renderBanner({ exists: true, cloneofMapSize: 0 });
    expect(screen.queryByText(/not configured/i)).not.toBeInTheDocument();
    expect(screen.getByText(/gave no clone data/i)).toBeInTheDocument();
  });
});
