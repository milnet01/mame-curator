/**
 * mame-curator-1251 (RR-08-7): every page the header and the command palette
 * offer has its route in `App.tsx`.
 */
import { describe, expect, it } from "vitest";

import appSource from "../../../App.tsx?raw";
import { PAGES } from "../pages";

describe("PAGES", () => {
  it("has a route in App.tsx for every page", () => {
    const routed = new Set(
      [...appSource.matchAll(/<Route\s+path="([^"]+)"/g)].map(([, p]) => p),
    );
    expect(PAGES.filter((page) => !routed.has(page.path))).toEqual([]);
  });
});
