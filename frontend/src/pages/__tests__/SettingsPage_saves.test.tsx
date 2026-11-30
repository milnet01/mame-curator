/**
 * mame-curator-1248 (CR-10-1): each Settings change sends only the setting it
 * changed. A whole section built from the page as last drawn would put back a
 * change made a moment before, while the page had not yet caught up.
 */
import { describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { strings } from "@/strings";
import { http, HttpResponse, server } from "@/test/handlers";
import { SettingsPage } from "../SettingsPage";
import { config, render } from "./_settingsPageFixtures";

describe("SettingsPage saves", () => {
  it("sends only the setting each change made", async () => {
    // The page opens on the Paths tab, whose folder list asks for it.
    server.use(
      http.get("/api/fs/allowed-roots", () => HttpResponse.json({ roots: [] })),
    );
    const user = userEvent.setup();
    const onPatch = vi.fn();
    render(
      <SettingsPage
        config={config}
        onPatch={onPatch}
        onSnapshotRestore={() => {}}
      />,
    );
    await user.click(screen.getByRole("tab", { name: /^Filters$/ }));
    const labels = strings.settings.filterLabels;
    await user.click(screen.getByRole("switch", { name: labels.drop_mature }));
    await user.click(
      screen.getByRole("switch", { name: labels.drop_multigame }),
    );
    expect(onPatch.mock.calls).toEqual([
      [{ filters: { drop_mature: !config.filters.drop_mature } }],
      [{ filters: { drop_multigame: !config.filters.drop_multigame } }],
    ]);
  });
});
