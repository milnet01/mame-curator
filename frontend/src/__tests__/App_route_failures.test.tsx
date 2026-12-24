/**
 * mame-curator-1144, 1167 — every page says when something fails, with a way
 * forward, and the words stay on the page after a toast has gone.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router";

import { ShellWithPalette } from "@/App";
import { GUIDE_SEEN_KEY } from "@/lib/guideState";
import { libraryPageBaseHandlers } from "@/pages/__tests__/_libraryPageFixtures";
import { strings } from "@/strings";
import { http, HttpResponse, server } from "@/test/handlers";
import { preloadPages } from "@/test/preloadPages";

const boom = () =>
  HttpResponse.json(
    { code: "boom", detail: "it broke", fields: [] },
    { status: 500 },
  );

const session = {
  include_genres: [],
  include_publishers: [],
  include_developers: [],
  include_year_range: null,
};
const LISTING = {
  active: "shooters",
  sessions: { fighters: session, shooters: session },
};
const healthyPages = () => [
  http.get("/api/sessions", () => HttpResponse.json(LISTING)),
  http.get("/api/help/index", () =>
    HttpResponse.json({
      topics: [{ slug: "start", title: "Getting started" }],
    }),
  ),
  http.get("/api/activity", () =>
    HttpResponse.json({ items: [], page: 1, page_size: 50, total: 0 }),
  ),
  http.get("/api/stats", () =>
    HttpResponse.json({
      by_genre: {},
      by_decade: {},
      by_publisher: {},
      by_driver_status: {},
      total_bytes: 0,
    }),
  ),
];

function renderAt(
  path: string,
  client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  }),
) {
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <ShellWithPalette />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const retry = (user: UserEvent) =>
  user.click(screen.getByRole("button", { name: strings.common.retry }));

preloadPages();

beforeEach(() => {
  // jsdom has no matchMedia, and the shell's Toaster reads it.
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
  localStorage.clear();
  localStorage.setItem(GUIDE_SEEN_KEY, "true");
  server.use(
    ...libraryPageBaseHandlers(),
    http.get("/api/help/index", () =>
      HttpResponse.json({
        topics: [{ slug: "start", title: "Getting started" }],
      }),
    ),
    http.get("/api/updates/check", () => HttpResponse.json({})),
  );
});

describe("a page that cannot load", () => {
  it("Settings says so instead of loading forever, and can try again", async () => {
    server.use(http.get("/api/config", boom));
    const user = userEvent.setup();
    renderAt("/settings");

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(strings.settings.loadError);
    expect(alert).toHaveTextContent(strings.common.loadFailedHint);
    expect(screen.queryByText(strings.loading.settings)).toBeNull();

    server.use(
      ...libraryPageBaseHandlers(),
      http.get("/api/config/snapshots", () => HttpResponse.json({ items: [] })),
    );
    await retry(user);

    await waitFor(() =>
      expect(screen.queryByText(strings.settings.loadError)).toBeNull(),
    );
  });

  it.each([
    ["Sessions", "/sessions", "/api/sessions", strings.sessions.loadError],
    ["Help", "/help", "/api/help/index", strings.help.loadError],
    ["Activity", "/activity", "/api/activity", strings.activity.loadError],
    ["Stats", "/stats", "/api/stats", strings.stats.loadError],
  ])(
    "%s says so in an alert, and can try again",
    async (_name, path, url, words) => {
      server.use(http.get(url, boom));
      const user = userEvent.setup();
      renderAt(path);

      const alert = await screen.findByRole("alert");
      expect(alert).toHaveTextContent(words);
      expect(alert).toHaveTextContent(strings.common.loadFailedHint);

      server.use(...healthyPages());
      await retry(user);

      await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
    },
  );
});

describe("a page already showing data", () => {
  it.each([
    [
      "Sessions",
      "/sessions",
      "/api/sessions",
      strings.sessions.loadError,
      strings.loading.sessions,
      "fighters",
    ],
    [
      "Help",
      "/help",
      "/api/help/index",
      strings.help.loadError,
      strings.loading.help,
      "Getting started",
    ],
    [
      "Activity",
      "/activity",
      "/api/activity",
      strings.activity.loadError,
      strings.loading.activity,
      strings.activity.emptyTitle,
    ],
    [
      "Stats",
      "/stats",
      "/api/stats",
      strings.stats.loadError,
      strings.loading.stats,
      strings.stats.pageTitle,
    ],
  ])(
    "%s keeps showing it when a reload in the background fails",
    async (_name, path, url, words, loading, shown) => {
      server.use(...healthyPages());
      const client = new QueryClient({
        defaultOptions: { queries: { retry: false } },
      });
      renderAt(path, client);
      const main = within(screen.getByRole("main"));
      expect(await main.findByText(shown)).toBeVisible();
      expect(screen.queryByText(words)).toBeNull();

      let failed = 0;
      server.use(
        http.get(url, () => {
          failed += 1;
          return boom();
        }),
      );
      await act(() => client.refetchQueries({ type: "active" }));
      // React Query tells the page on the next tick.
      await act(() => new Promise((resolve) => setTimeout(resolve, 0)));

      expect(failed).toBeGreaterThan(0);
      expect(main.getByText(shown)).toBeVisible();
      expect(screen.queryByText(words)).toBeNull();
      expect(screen.queryByText(loading)).toBeNull();
    },
  );

  it("a help topic keeps showing when a reload in the background fails", async () => {
    server.use(
      http.get("/api/help/start", () =>
        HttpResponse.json({
          slug: "start",
          title: "Getting started",
          html: "<p>Welcome</p>",
        }),
      ),
    );
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    renderAt("/help?topic=start", client);
    expect(await screen.findByText("Welcome")).toBeVisible();

    let failed = 0;
    server.use(
      http.get("/api/help/start", () => {
        failed += 1;
        return boom();
      }),
    );
    await act(() => client.refetchQueries({ type: "active" }));
    // React Query tells the page on the next tick.
    await act(() => new Promise((resolve) => setTimeout(resolve, 0)));

    expect(failed).toBeGreaterThan(0);
    expect(screen.getByText("Welcome")).toBeVisible();
    expect(screen.queryByText(strings.help.topicLoadError)).toBeNull();
  });
});

describe("a retry", () => {
  it.each([
    ["/sessions", "/api/sessions"],
    ["/activity", "/api/activity"],
    ["/stats", "/api/stats"],
  ])(
    // RouteLoadError.test covers that a press is then ignored.
    "on %s says it is retrying, and marks the button unavailable",
    async (path, url) => {
      let requests = 0;
      let finish = () => {};
      const held = new Promise<void>((resolve) => {
        finish = resolve;
      });
      server.use(
        http.get(url, async () => {
          requests += 1;
          if (requests > 1) await held;
          return boom();
        }),
      );
      const user = userEvent.setup();
      renderAt(path);
      await screen.findByRole("alert");
      await retry(user);

      const retrying = await screen.findByRole("button", {
        name: strings.common.retrying,
      });
      expect(retrying).toHaveAttribute("aria-disabled", "true");
      finish();

      await screen.findByRole("button", { name: strings.common.retry });
      expect(requests).toBe(2);
    },
  );
});

describe("a help topic that cannot load", () => {
  it("says so instead of leaving an empty pane, and can try again", async () => {
    server.use(http.get("/api/help/start", boom));
    const user = userEvent.setup();
    renderAt("/help?topic=start");

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(strings.help.topicLoadError);
    expect(
      within(screen.getByRole("article")).getByRole("alert"),
    ).toBeVisible();

    server.use(
      http.get("/api/help/start", () =>
        HttpResponse.json({
          slug: "start",
          title: "Getting started",
          html: "<p>Welcome</p>",
        }),
      ),
    );
    await retry(user);

    expect(await screen.findByText("Welcome")).toBeVisible();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("a session action that fails", () => {
  beforeEach(() => {
    server.use(http.get("/api/sessions", () => HttpResponse.json(LISTING)));
  });

  it("says Activate failed, and why, and the next try clears it", async () => {
    server.use(http.post("/api/sessions/fighters/activate", boom));
    const user = userEvent.setup();
    renderAt("/sessions");
    const activate = strings.sessions.actions.activateAriaLabel("fighters");

    await user.click(await screen.findByRole("button", { name: activate }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(
      strings.sessions.activateFailed("fighters"),
    );
    expect(alert).toHaveTextContent("it broke");
    expect(alert).toHaveTextContent(strings.common.tryAgain);

    let finish = () => {};
    const held = new Promise<void>((resolve) => {
      finish = resolve;
    });
    server.use(
      http.post("/api/sessions/fighters/activate", async () => {
        await held;
        return HttpResponse.json(LISTING);
      }),
    );
    await user.click(screen.getByRole("button", { name: activate }));
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
    finish();
  });

  it("says Deactivate failed", async () => {
    server.use(http.post("/api/sessions/_deactivate", boom));
    const user = userEvent.setup();
    renderAt("/sessions");

    await user.click(
      await screen.findByRole("button", {
        name: strings.sessions.actions.deactivate,
      }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      strings.sessions.deactivateFailed,
    );
  });

  it("says Delete failed, once the dialog has closed", async () => {
    server.use(http.delete("/api/sessions/fighters", boom));
    const user = userEvent.setup();
    renderAt("/sessions");

    await user.click(
      await screen.findByRole("button", {
        name: strings.sessions.actions.deleteAriaLabel("fighters"),
      }),
    );
    await user.click(
      await screen.findByRole("button", {
        name: strings.destructive.deleteSession("fighters"),
      }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      strings.sessions.deleteFailed("fighters"),
    );
    expect(screen.getByText("fighters")).toBeVisible();
  });
});

// mame-curator-1305: the buttons pressed here go, or become unusable.
describe("focus after a session action", () => {
  const actions = strings.sessions.actions;
  const serve = (state: typeof LISTING) =>
    server.use(http.get("/api/sessions", () => HttpResponse.json(state)));
  const heading = () =>
    screen.getByRole("heading", { name: strings.sessions.pageTitle });

  it("stays on Activate once that session is active", async () => {
    let active = "shooters";
    server.use(
      http.get("/api/sessions", () =>
        HttpResponse.json({ ...LISTING, active }),
      ),
      http.post("/api/sessions/fighters/activate", () => {
        active = "fighters";
        return HttpResponse.json({ ...LISTING, active });
      }),
    );
    const user = userEvent.setup();
    renderAt("/sessions");
    const name = actions.activateAriaLabel("fighters");
    await user.click(await screen.findByRole("button", { name }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name })).toHaveAttribute(
        "aria-disabled",
        "true",
      ),
    );
    expect(screen.getByRole("button", { name })).toHaveFocus();
  });

  it("goes back to Delete when the confirmation is cancelled", async () => {
    serve(LISTING);
    const user = userEvent.setup();
    renderAt("/sessions");
    const name = actions.deleteAriaLabel("fighters");
    await user.click(await screen.findByRole("button", { name }));
    await user.click(
      screen.getByRole("button", { name: strings.common.cancel }),
    );
    await waitFor(() =>
      expect(screen.getByRole("button", { name })).toHaveFocus(),
    );
  });

  it("goes to the heading once the session is deleted", async () => {
    let state = LISTING;
    server.use(
      http.get("/api/sessions", () => HttpResponse.json(state)),
      http.delete("/api/sessions/fighters", () => {
        state = {
          active: "shooters",
          sessions: { shooters: session },
        } as never;
        return HttpResponse.json(state);
      }),
    );
    const user = userEvent.setup();
    renderAt("/sessions");
    await user.click(
      await screen.findByRole("button", {
        name: actions.deleteAriaLabel("fighters"),
      }),
    );
    await user.click(
      screen.getByRole("button", {
        name: strings.destructive.deleteSession("fighters"),
      }),
    );
    await waitFor(() => expect(heading()).toHaveFocus());
  });
});

describe("page titles", () => {
  it.each([
    ["/", strings.nav.library],
    ["/sessions", strings.nav.sessions],
    ["/settings/setup", strings.nav.settings],
    ["/fix/pacman", strings.pageTitle.fix],
  ])("%s names the tab", async (path, name) => {
    renderAt(path);
    await waitFor(() => expect(document.title).toBe(`${name} - MAME Curator`));
  });
});
