/**
 * mame-curator-1262: Settings → Paths names the MAME version that wrote the
 * listxml, so a mismatch with the DAT is easy to spot (ADR-0003).
 */
import { describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";

import { strings } from "@/strings";
import { SettingsPage } from "../SettingsPage";
import { setupCheckFixture } from "./_libraryPageFixtures";
import { config, render } from "./_settingsPageFixtures";
import { http, HttpResponse, server } from "@/test/handlers";

function renderWith(build: string | null) {
  server.use(
    http.get("/api/fs/allowed-roots", () =>
      HttpResponse.json({ roots: [], missing: [] }),
    ),
  );
  render(
    <SettingsPage
      config={config}
      onPatch={() => {}}
      onSnapshotRestore={() => {}}
      setupInfo={{ ...setupCheckFixture, listxml_build: build }}
    />,
  );
}

describe("Settings → Paths: the listxml's MAME version", () => {
  it("names the version that wrote the listxml", () => {
    renderWith("0.284 (mame0284)");
    expect(
      screen.getByText(strings.settings.listxmlBuild("0.284 (mame0284)")),
    ).toBeInTheDocument();
  });

  it("says nothing when the listxml names no version", () => {
    renderWith(null);
    expect(screen.queryByText(/written by MAME/i)).not.toBeInTheDocument();
  });
});
