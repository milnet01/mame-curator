/**
 * A server in setup mode, and the walk through the setup wizard.
 */
import { beforeEach, expect, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router";
import { strings } from "@/strings";
import { http, HttpResponse, server } from "@/test/handlers";
import { GuidePage } from "../GuidePage";
import {
  libraryPageBaseHandlers,
  setupCheckFixture,
} from "./_libraryPageFixtures";
import { config as appConfig } from "./_settingsPageFixtures";
import { toast } from "sonner";

export const g = strings.guide;
export const s = strings.guide.setup;
export const HOME = "/home/me";
const entry = (name: string, is_dir: boolean) => ({
  name,
  path: `${HOME}/${name}`,
  is_dir,
  hidden: name.startsWith("."),
  size: null,
  mtime: "2026-05-01T00:00:00Z",
});

interface Seen {
  patches: { paths: Record<string, string> }[];
  gamesFetched: number;
  /** Every folder the picker asked to list, in order. */
  listed: string[];
}

type PatchReply = (body: { paths: Record<string, string> }) => Response;

/** A server in setup mode, until a PATCH reply says the games loaded. */
export function useSetupServer(reply?: PatchReply): Seen {
  const seen: Seen = { patches: [], gamesFetched: 0, listed: [] };
  let setupRequired = true;
  server.use(
    http.get("/api/setup/check", () =>
      HttpResponse.json({
        ...setupCheckFixture,
        setup_required: setupRequired,
      }),
    ),
    http.get("/api/config", () => HttpResponse.json(appConfig)),
    http.patch("/api/config", async ({ request }) => {
      const body = (await request.json()) as {
        paths: Record<string, string>;
      };
      seen.patches.push(body);
      if (reply) return reply(body);
      setupRequired = false;
      return HttpResponse.json({ ...appConfig, setup_ended: true });
    }),
    http.get("/api/fs/home", () => HttpResponse.json({ path: HOME })),
    http.get("/api/fs/roots", () => HttpResponse.json({ roots: [] })),
    http.get("/api/fs/allowed-roots", () => HttpResponse.json({ roots: [] })),
    http.get("/api/fs/list", ({ request }) => {
      const path = new URL(request.url).searchParams.get("path");
      if (path) seen.listed.push(path);
      return HttpResponse.json({
        path,
        parent: path === HOME ? null : HOME,
        // The games folder holds the list too, as many users keep it.
        entries:
          path === HOME || path === `${HOME}/roms`
            ? [
                entry("roms", true),
                entry("copied", true),
                entry("mame.xml", false),
                entry("notes.xml", false),
              ]
            : [],
      });
    }),
    http.get("/api/setup/dat-check", ({ request }) => {
      const path = new URL(request.url).searchParams.get("path") ?? "";
      return HttpResponse.json({ path, parses: path.endsWith("mame.xml") });
    }),
    http.get("/api/library/facets", () =>
      HttpResponse.json({
        genres: [],
        publishers: [],
        developers: [],
        letters: [],
      }),
    ),
    ...libraryPageBaseHandlers(),
  );
  return seen;
}

export function renderGuide() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/start"]}>
        <Routes>
          <Route path="/start" element={<GuidePage />} />
          <Route path="/" element={<p>the library</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return client;
}

export const heading = (name: string) => screen.findByRole("heading", { name });
export const press = async (user: UserEvent, name: string | RegExp) =>
  user.click(await screen.findByRole("button", { name }));

export async function pickFolder(
  user: UserEvent,
  chooseLabel: string,
  name: string,
) {
  await press(user, chooseLabel);
  const dialog = await screen.findByRole("dialog");
  await user.click(
    await within(dialog).findByRole("button", {
      name: new RegExp(`^${name}`),
    }),
  );
  await user.click(
    within(dialog).getByRole("button", {
      name: strings.settings.fsBrowserUseDirectory,
    }),
  );
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
}

export async function pickFile(
  user: UserEvent,
  chooseLabel: string,
  name: string,
) {
  await press(user, chooseLabel);
  const dialog = await screen.findByRole("dialog");
  await user.click(
    await within(dialog).findByRole("button", {
      name: new RegExp(`^${name}`),
    }),
  );
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
}

export async function walkToLastStep(user: UserEvent) {
  await heading(s.games.heading);
  await pickFolder(user, s.games.choose, "roms");
  await press(user, s.games.yes);
  await heading(s.list.heading);
  await pickFile(user, s.list.choose, "mame.xml");
  await press(user, s.list.yes);
  await heading(s.dest.heading);
}

export function setUpWizard() {
  beforeEach(() => {
    localStorage.clear();
    vi.mocked(toast.success).mockClear();
    vi.mocked(toast.error).mockClear();
  });
}
