/**
 * The Library's year slider (mame-curator-1248). An end resting at its edge
 * sets no limit on that side, so an untouched end never hides a game: not
 * one from a year past the edge, and not one with no year at all.
 */

/** The earliest MAME machine. */
export const YEAR_MIN = 1971;
export const YEAR_MAX = new Date().getFullYear();

/** The slider with neither end moved. */
export const OPEN_YEAR_RANGE: [number, number] = [YEAR_MIN, YEAR_MAX];

/** The limits a range sets, for `/api/games`: none for an end at its edge. */
export function yearLimits(range: readonly [number, number]): {
  yearFrom?: number;
  yearTo?: number;
} {
  return {
    yearFrom: range[0] > YEAR_MIN ? range[0] : undefined,
    yearTo: range[1] < YEAR_MAX ? range[1] : undefined,
  };
}

/** A saved session's range: `null` when the slider sets no limit, and a
 *  `null` end where that end rests at its edge, so it stays open as the
 *  years go by (mame-curator-1283; user ruling 2026-11-30). */
export function sessionYearRange(
  range: readonly [number, number],
): [number | null, number | null] | null {
  const { yearFrom, yearTo } = yearLimits(range);
  return yearFrom === undefined && yearTo === undefined
    ? null
    : [yearFrom ?? null, yearTo ?? null];
}
