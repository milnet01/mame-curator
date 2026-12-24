/**
 * A server with one folder the app may use, for the FsBrowser tests.
 */
import { beforeEach } from "vitest";
import { render } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { server, http, HttpResponse } from "@/test/handlers";

export const HOME = "/home/test";
export const SUB = "/home/test/projects";

export const homeListing = {
  path: HOME,
  parent: null,
  entries: [
    {
      name: "projects",
      path: SUB,
      is_dir: true,
      hidden: false,
      size: null,
      mtime: "2026-05-01T00:00:00Z",
    },
    {
      name: "notes.txt",
      path: "/home/test/notes.txt",
      is_dir: false,
      hidden: false,
      size: 42,
      mtime: "2026-05-01T00:00:00Z",
    },
  ],
};

export const subListing = {
  path: SUB,
  parent: HOME,
  entries: [
    {
      name: "mame",
      path: "/home/test/projects/mame",
      is_dir: true,
      hidden: false,
      size: null,
      mtime: "2026-05-01T00:00:00Z",
    },
  ],
};

export function renderWithClient(ui: React.ReactElement) {
  // Disable retry for BOTH queries and mutations — the grant test fires a
  // POST mutation that would otherwise inherit the 3× default retry and
  // mask a failing handler behind a retry-success.
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

export function serveHomeFolder() {
  beforeEach(() => {
    server.use(
      http.get("/api/fs/home", () => HttpResponse.json({ path: HOME })),
      http.get("/api/fs/roots", () => HttpResponse.json({ roots: ["/"] })),
      http.get("/api/fs/allowed-roots", () =>
        HttpResponse.json({
          roots: [{ id: "r1", path: HOME, source: "config" }],
        }),
      ),
      http.get("/api/fs/list", ({ request }) => {
        const path = new URL(request.url).searchParams.get("path");
        if (path === HOME) return HttpResponse.json(homeListing);
        if (path === SUB) return HttpResponse.json(subListing);
        return HttpResponse.json(
          {
            code: "fs_sandboxed",
            detail: `${path} is outside the allowlist`,
            fields: [],
          },
          { status: 403 },
        );
      }),
    );
  });
}
