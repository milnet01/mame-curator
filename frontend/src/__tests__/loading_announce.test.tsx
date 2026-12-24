/**
 * DS02 C3 — route-level loading fallbacks announce via `aria-live`.
 *
 * Five route containers in `routes/` (`SessionsRoute`, `ActivityRoute`,
 * `StatsRoute`, `HelpRoute`, `SettingsRoute`) render an inline
 * "Loading …" div while their data fetch is in flight. Screen readers
 * do not announce silent DOM swaps; the route transition therefore
 * passes without auditory feedback for AT users.
 *
 * Contract: each of the five loading-state branches renders
 * `LoadingStatus`, whose wrapper carries `role="status"` and
 * `aria-live="polite"`.
 *
 * Which branches use it is checked on the source text: the route
 * containers pull in React Query hooks and would need a full
 * QueryClientProvider. The attributes are checked on a real render.
 */
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { LoadingStatus } from "../components/layout/LoadingStatus";

const routeSources = import.meta.glob<string>("../routes/*Route.tsx", {
  query: "?raw",
  import: "default",
  eager: true,
});

const ROUTE_LOADING_KEYS = [
  ["SessionsRoute", "sessions"],
  ["ActivityRoute", "activity"],
  ["StatsRoute", "stats"],
  ["HelpRoute", "help"],
  ["SettingsRoute", "settings"],
];

describe("DS02 C3 — route-level loading fallbacks announce", () => {
  it("LoadingStatus is a polite status region", () => {
    render(<LoadingStatus message="Loading games…" />);
    const status = screen.getByRole("status");
    expect(status).toHaveAttribute("aria-live", "polite");
    expect(status).toHaveTextContent("Loading games…");
  });

  it.each(ROUTE_LOADING_KEYS)(
    "%s shows strings.loading.%s through LoadingStatus",
    (route, key) => {
      expect(routeSources[`../routes/${route}.tsx`]).toContain(
        `<LoadingStatus message={strings.loading.${key}} />`,
      );
    },
  );
});
