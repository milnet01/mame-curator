import { setupServer } from "msw/node";
import { http, HttpResponse, type JsonBodyType } from "msw";

/**
 * MSW base handlers shared across the Vitest suite.
 *
 * Almost empty by design — per-test handlers are added with
 * `server.use(...)` inside individual test files when a route needs
 * mocking. The one default (P10 chunk 10): `GET /api/media/sources`
 * returns an empty readiness list, because the Settings → Media tab
 * fires `useMediaSources` on mount — any SettingsPage-rendering test
 * would otherwise hit an unhandled request. Tests that assert on
 * readiness override it with their own `server.use(...)`. The others are
 * commented where they are listed.
 */
export const baseHandlers: Parameters<typeof setupServer> = [
  http.get("/api/media/sources", () => HttpResponse.json({ sources: [] })),
  // mame-curator-1260: the Media tab also asks what the app has downloaded.
  http.get("/api/media/cache", () =>
    HttpResponse.json({ folder: "/data/media-cache", files: 0, bytes: 0 }),
  ),
  // P10 chunk 11: the Alternatives drawer's AboutSection fires
  // useWikipediaExtract on mount; default to "no page" so drawer-rendering
  // tests don't hit an unhandled request. Tests that assert the About text
  // override this with their own server.use(...).
  http.get("/media/:name/wiki", () => HttpResponse.json(null)),
  // mame-curator-1249: the drawer also loads why its version was picked and
  // the game's notes; default to one candidate and no notes.
  http.get("/api/games/:name/explanation", ({ params }) =>
    HttpResponse.json({
      short_name: params.name,
      parent: params.name,
      candidates: [params.name],
      hits: [],
    }),
  ),
  http.get("/api/games/:name/notes", () => HttpResponse.json({ notes: "" })),
  // mame-curator-1249: the cart bar asks the cart's size; every game exists.
  http.post("/api/games/validate", async ({ request }) => {
    const { short_names } = (await request.json()) as { short_names: string[] };
    return HttpResponse.json({
      existing: short_names,
      missing: [],
      total_bytes: 0,
    });
  }),
  // The Settings page lists folders and snapshots as it opens, and a busy
  // machine lets those requests out before a test ends; default to none.
  http.get("/api/fs/allowed-roots", () =>
    HttpResponse.json({ roots: [], missing: [] }),
  ),
  http.get("/api/fs/roots", () => HttpResponse.json({ roots: [] })),
  http.get("/api/config/snapshots", () => HttpResponse.json({ items: [] })),
  // mame-curator-1272: the folder picker asks for home and lists a folder,
  // and the help menu asks for its topics, as they open; default to a home
  // with nothing in it and no help topics.
  http.get("/api/fs/home", () => HttpResponse.json({ path: "/home/me" })),
  http.get("/api/fs/list", ({ request }) =>
    HttpResponse.json({
      path: new URL(request.url).searchParams.get("path") ?? "",
      entries: [],
      parent: null,
    }),
  ),
  http.get("/api/help/index", () => HttpResponse.json({ topics: [] })),
  // mame-curator-1292: the theme menu lists the user's imported themes in the
  // Library and in Settings; default to none.
  http.get("/api/themes", () => HttpResponse.json({ themes: [] })),
  // mame-curator-1158: every useCopySession asks on mount whether a copy is
  // still in flight; default to "none". Reconnect tests override it.
  http.get("/api/copy/current", () => HttpResponse.json(null)),
  // mame-curator-1217: the Filters tab and the guide list the languages to
  // keep; default to two. Tests that need others override it.
  http.get("/api/languages", () =>
    HttpResponse.json({
      languages: [
        { name: "English", games: 3 },
        { name: "Japanese", games: 1 },
      ],
    }),
  ),
];

export const server = setupServer(...baseHandlers);
export { http, HttpResponse };

/**
 * Build a ``GET /api/fs/list`` handler that returns ``homeListing`` for
 * the home path and an ``fs_sandboxed`` 403 for anything else.
 *
 * FP05 (2026-05-18) — five FsBrowser tests inlined the exact same
 * handler shape; extracted so the contract lives in one place. Callers
 * supply both ``home`` (the canonical home path) and ``homeListing``
 * (the JSON payload to return for it), keeping the helper free of
 * test-file globals.
 */
export function makeSandboxedListHandler(
  home: string,
  homeListing: JsonBodyType,
) {
  return http.get("/api/fs/list", ({ request }) => {
    const path = new URL(request.url).searchParams.get("path");
    if (path === home) return HttpResponse.json(homeListing);
    return HttpResponse.json(
      { code: "fs_sandboxed", detail: `${path} outside allowlist`, fields: [] },
      { status: 403 },
    );
  });
}
