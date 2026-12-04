import { describe, expect, it } from "vitest";

import {
  OPEN_YEAR_RANGE,
  YEAR_MAX,
  YEAR_MIN,
  sessionYearRange,
} from "../yearRange";

// mame-curator-1283 (RC30-09-5; user ruling 2026-11-30): an end resting at
// its edge is saved open, so a session made this year still shows games
// dated after it next year.
describe("sessionYearRange", () => {
  it("saves an end at its edge as open, and no range when both are", () => {
    expect(sessionYearRange([1985, YEAR_MAX])).toEqual([1985, null]);
    expect(sessionYearRange([YEAR_MIN, 1990])).toEqual([null, 1990]);
    expect(sessionYearRange([1985, 1990])).toEqual([1985, 1990]);
    expect(sessionYearRange(OPEN_YEAR_RANGE)).toBeNull();
  });
});
