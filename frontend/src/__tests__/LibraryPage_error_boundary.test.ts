/**
 * DS02 E1/E2 — AlternativesDrawer + CopyModal are wrapped in ErrorBoundary.
 *
 * At HEAD `LibraryPage.tsx` renders both modals as direct siblings of
 * the page-level ErrorBoundary, not inside one of their own. A render
 * error in either crashes the whole library page (white screen)
 * instead of degrading to a fallback panel scoped to the modal
 * subtree.
 *
 * The drawer and modal sites should each carry their own boundary so
 * the failure stays local.
 *
 * Tested as source-text: a full LibraryPage render would mock dozens
 * of hooks for a trivial structural assertion; the existing test set
 * (FP27, DS04 a11y) uses the same source-text approach for
 * structural contracts.
 *
 * Pre-fix: `<AlternativesDrawer …/>` and `<CopyModal …/>` are direct
 * top-level JSX nodes under the page root.
 * Post-fix: each is the only child of an `<ErrorBoundary>` open tag.
 */
import { describe, expect, it } from "vitest";

import libraryPageSource from "../pages/LibraryPage.tsx?raw";

/** The boundary's opening tag, when `component` is the first thing inside it. */
function boundaryAround(component: string): string {
  const at = libraryPageSource.indexOf(`<${component}`);
  expect(at, `${component} is not rendered in LibraryPage`).toBeGreaterThan(-1);
  const before = libraryPageSource.slice(0, at);
  const tag = before.slice(before.lastIndexOf("<ErrorBoundary"));
  expect(tag, `${component} has no ErrorBoundary directly around it`).toMatch(
    /^<ErrorBoundary\b[^<>]*>\s*$/,
  );
  return tag;
}

describe("DS02 E1/E2 — modal ErrorBoundary nesting", () => {
  it("AlternativesDrawer is wrapped in an ErrorBoundary (E1)", () => {
    boundaryAround("AlternativesDrawer");
  });

  it("CopyModal is wrapped in an ErrorBoundary (E2)", () => {
    boundaryAround("CopyModal");
  });

  // R1b: spec § E1/E2 names specific fallback strings — assert they're wired,
  // not the generic boundary fallback.
  it("AlternativesDrawer boundary uses the alternativesFailed fallback string", () => {
    expect(boundaryAround("AlternativesDrawer")).toContain(
      "title={strings.errors.alternativesFailed}",
    );
  });

  it("CopyModal boundary uses the copyModalFailed fallback string", () => {
    expect(boundaryAround("CopyModal")).toContain(
      "title={strings.errors.copyModalFailed}",
    );
  });
});
