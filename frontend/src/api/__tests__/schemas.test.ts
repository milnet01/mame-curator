/** mame-curator-1291: what the response schemas accept, and how they read it. */
import { describe, expect, it } from "vitest";

import { ConfigExportBundleSchema, SnapshotSchema } from "../schemas";

describe("a date and time from the server", () => {
  // The suite runs in Auckland (vitest.config.ts), so local time is not UTC.
  it.each([
    ["no timezone, which means UTC", "2026-05-02T16:43:21"],
    ["Z", "2026-05-02T16:43:21Z"],
    ["an offset", "2026-05-03T04:43:21+12:00"],
  ])("with %s is the same moment", (_name, ts) => {
    const { ts: read } = SnapshotSchema.parse({ id: "s", ts, files: [] });
    expect(read.toISOString()).toBe("2026-05-02T16:43:21.000Z");
  });
});

describe("a backup file", () => {
  it.each(["pictures", "themes"])(
    "may hold null for %s, as the server allows",
    (part) => {
      const bundle = {
        config: {},
        overrides: {},
        sessions: {},
        notes: {},
        [part]: null,
      };
      expect(ConfigExportBundleSchema.safeParse(bundle).success).toBe(true);
    },
  );
});
