/**
 * DS02 B1/B2 — `strings.loading.*` namespace + a literal scrub of the shell.
 *
 * The loading words of the route containers and of the Suspense fallback come
 * from `strings.loading`. Every key exists and is not empty, and neither
 * `App.tsx` nor a file in `routes/` holds a literal `>Loading …<` JSX text.
 */
import { describe, expect, it } from "vitest";

import { strings } from "../strings";

const shellSources = import.meta.glob<string>(
  ["../App.tsx", "../routes/*.tsx"],
  { query: "?raw", import: "default", eager: true },
);

const LOADING_KEYS = [
  "sessions",
  "activity",
  "stats",
  "help",
  "settings",
  "generic",
] as const;

type StringsCatalogue = Record<string, unknown>;
type LoadingCatalogue = Record<string, unknown>;

describe("DS02 B1 — strings.loading.* keys exist and are non-empty", () => {
  it.each(LOADING_KEYS)("strings.loading.%s is a non-empty string", (key) => {
    const root = strings as unknown as StringsCatalogue;
    const loading = root.loading as LoadingCatalogue | undefined;
    expect(loading, `strings.loading missing`).toBeDefined();
    const value = loading?.[key];
    expect(typeof value, `strings.loading.${key} type`).toBe("string");
    expect((value as string).length).toBeGreaterThan(0);
  });
});

describe("DS02 B2 — the app's shell has no literal Loading JSX text", () => {
  it("no `>Loading …<` substrings remain", () => {
    // Match `>Loading sessions…<`, `>Loading…<`, etc. — the JSX text
    // form. Whitespace-tolerant; case-sensitive on `Loading` since the
    // post-fix catalogue still capitalises it (it's the literal source
    // that's the violation, not the rendered text).
    const offenders = Object.entries(shellSources).flatMap(([path, source]) =>
      [...source.matchAll(/>\s*Loading[^<]*</g)].map(
        ([text]) => `${path}: ${text}`,
      ),
    );
    expect(Object.keys(shellSources).length).toBeGreaterThan(5);
    expect(offenders).toEqual([]);
  });
});
