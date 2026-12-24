/**
 * What the picker says while a folder opens, and how it keeps your place.
 */
import { beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { FsBrowser } from "../FsBrowser";
import { strings } from "@/strings";
import { server, http, HttpResponse } from "@/test/handlers";
import {
  HOME,
  SUB,
  homeListing,
  subListing,
  renderWithClient,
  serveHomeFolder,
} from "./_fsBrowserFixtures";

serveHomeFolder();

describe("FsBrowser: listings", () => {
  describe("mame-curator-1145 review: a folder that has not opened", () => {
    const failing = (status: number, code: string) =>
      http.get("/api/fs/list", () =>
        HttpResponse.json({ code, detail: "no", fields: [] }, { status }),
      );
    const useButton = () =>
      screen.getByRole("button", {
        name: strings.settings.fsBrowserUseDirectory,
      });

    it("cannot be chosen when it failed to open", async () => {
      server.use(failing(404, "fs_not_found"));
      renderWithClient(
        <FsBrowser
          open
          onOpenChange={() => {}}
          onPick={() => {}}
          initialPath="/gone"
        />,
      );
      await screen.findByText(strings.settings.fsBrowserListError);
      expect(useButton()).toBeDisabled();
    });

    it("cannot be chosen while it is loading", async () => {
      server.use(http.get("/api/fs/list", () => new Promise(() => {})));
      renderWithClient(
        <FsBrowser
          open
          onOpenChange={() => {}}
          onPick={() => {}}
          initialPath="/slow"
        />,
      );
      await screen.findByText(strings.settings.fsBrowserLoading);
      expect(useButton()).toBeDisabled();
    });

    it("says nothing about its contents before home is known", async () => {
      server.use(http.get("/api/fs/home", () => new Promise(() => {})));
      renderWithClient(
        <FsBrowser open onOpenChange={() => {}} onPick={() => {}} />,
      );
      await screen.findByRole("dialog");
      await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
      expect(
        screen.queryByText(strings.settings.fsBrowserNoFolders),
      ).not.toBeInTheDocument();
      expect(screen.queryByRole("list")).not.toBeInTheDocument();
    });

    it("says nothing about its contents when home failed", async () => {
      server.use(
        http.get("/api/fs/home", () =>
          HttpResponse.json(
            { code: "fs_path_invalid", detail: "no", fields: [] },
            { status: 500 },
          ),
        ),
      );
      renderWithClient(
        <FsBrowser open onOpenChange={() => {}} onPick={() => {}} />,
      );
      await screen.findByText(/your home folder could not be found/i);
      expect(
        screen.queryByText(strings.settings.fsBrowserNoFolders),
      ).not.toBeInTheDocument();
      expect(screen.queryByRole("list")).not.toBeInTheDocument();
    });

    it("says Already at the top only at the top", async () => {
      const up = () =>
        screen.getByRole("button", { name: strings.settings.fsBrowserUp });
      server.use(failing(404, "fs_not_found"));
      const { unmount } = renderWithClient(
        <FsBrowser
          open
          onOpenChange={() => {}}
          onPick={() => {}}
          initialPath="/gone"
        />,
      );
      await screen.findByText(strings.settings.fsBrowserListError);
      expect(up()).not.toHaveAttribute("title");
      unmount();

      server.resetHandlers();
      server.use(
        http.get("/api/fs/home", () => HttpResponse.json({ path: HOME })),
        http.get("/api/fs/roots", () => HttpResponse.json({ roots: [] })),
        http.get("/api/fs/allowed-roots", () =>
          HttpResponse.json({ roots: [] }),
        ),
        http.get("/api/fs/list", ({ request }) =>
          HttpResponse.json(
            new URL(request.url).searchParams.get("path") === SUB
              ? subListing
              : homeListing,
          ),
        ),
      );
      renderWithClient(
        <FsBrowser open onOpenChange={() => {}} onPick={() => {}} />,
      );
      const folder = await screen.findByRole("button", { name: /^projects/ });
      expect(up()).toHaveAttribute("title", strings.settings.fsBrowserUpAtTop);

      // A folder with a parent is not the top.
      fireEvent.click(folder);
      await screen.findByRole("button", { name: /^mame/ });
      expect(up()).not.toHaveAttribute("title");
    });
  });

  describe("mame-curator-1145 review: listings", () => {
    it("asks again each time a folder is opened", async () => {
      let asked = 0;
      server.use(
        http.get("/api/fs/list", () => {
          asked += 1;
          return HttpResponse.json(homeListing);
        }),
      );
      const qc = new QueryClient({
        defaultOptions: { queries: { retry: false } },
      });
      const ui = (open: boolean) => (
        <QueryClientProvider client={qc}>
          {open && <FsBrowser open onOpenChange={() => {}} onPick={() => {}} />}
        </QueryClientProvider>
      );
      const { rerender } = render(ui(true));
      await screen.findByRole("button", { name: /^projects/ });
      expect(asked).toBe(1);
      rerender(ui(false));
      rerender(ui(true));
      await waitFor(() => expect(asked).toBe(2));
    });

    it("does not draw a row for every file in a huge folder", async () => {
      const entries = Array.from({ length: 5000 }, (_, i) => ({
        name: `game${i}.zip`,
        path: `${HOME}/game${i}.zip`,
        is_dir: false,
        hidden: false,
        size: 1,
        mtime: "2026-05-01T00:00:00Z",
      }));
      server.use(
        http.get("/api/fs/list", () =>
          HttpResponse.json({ path: HOME, parent: null, entries }),
        ),
      );
      // jsdom lays nothing out, so give the list a height to fill.
      const height = vi
        .spyOn(HTMLElement.prototype, "offsetHeight", "get")
        .mockReturnValue(300);
      // @tanstack/react-virtual 3.14.26 measures the scroll box by its client size.
      const clientHeight = vi
        .spyOn(HTMLElement.prototype, "clientHeight", "get")
        .mockReturnValue(300);
      // Restored even when an assertion below fails.
      onTestFinished(() => {
        height.mockRestore();
        clientHeight.mockRestore();
      });
      renderWithClient(
        <FsBrowser
          open
          onOpenChange={() => {}}
          onPick={() => {}}
          mode="file"
        />,
      );
      const first = await screen.findByRole("button", { name: "game0.zip" });
      expect(screen.getAllByRole("listitem").length).toBeLessThan(100);
      // A screen reader still hears how long the list is.
      expect(first.closest("li")).toHaveAttribute("aria-setsize", "5000");
      expect(first.closest("li")).toHaveAttribute("aria-posinset", "1");
    });
  });

  describe("mame-curator-1206: the picker keeps your place", () => {
    const MAME = "/home/test/projects/mame";
    beforeEach(() => {
      server.use(
        http.get("/api/fs/list", ({ request }) => {
          const path = new URL(request.url).searchParams.get("path");
          if (path === HOME) return HttpResponse.json(homeListing);
          if (path === SUB) return HttpResponse.json(subListing);
          return HttpResponse.json({ path: MAME, parent: SUB, entries: [] });
        }),
      );
    });

    it("opening a folder puts focus on its first row, not back at the top", async () => {
      const user = userEvent.setup();
      renderWithClient(
        <FsBrowser open onOpenChange={() => {}} onPick={() => {}} large />,
      );
      await user.click(
        await screen.findByRole("button", { name: /^projects/ }),
      );
      const first = await screen.findByRole("button", { name: /^mame/ });
      await waitFor(() => expect(first).toHaveFocus());
    });

    it("opening an empty folder puts focus on Up", async () => {
      const user = userEvent.setup();
      renderWithClient(
        <FsBrowser open onOpenChange={() => {}} onPick={() => {}} large />,
      );
      await user.click(
        await screen.findByRole("button", { name: /^projects/ }),
      );
      await user.click(await screen.findByRole("button", { name: /^mame/ }));
      await screen.findByText(MAME, { selector: "code" });
      await waitFor(() =>
        expect(
          screen.getByRole("button", { name: strings.settings.fsBrowserUp }),
        ).toHaveFocus(),
      );
    });

    it("reads out the folder it is in, each time it changes", async () => {
      const user = userEvent.setup();
      renderWithClient(
        <FsBrowser open onOpenChange={() => {}} onPick={() => {}} large />,
      );
      await user.click(
        await screen.findByRole("button", { name: /^projects/ }),
      );
      await waitFor(() =>
        expect(screen.getByRole("status")).toHaveTextContent(SUB),
      );
    });

    it("stays at the top of the window, so a new folder's height cannot move it", async () => {
      renderWithClient(
        <FsBrowser open onOpenChange={() => {}} onPick={() => {}} large />,
      );
      const dialog = await screen.findByRole("dialog");
      expect(dialog).toHaveClass("top-[5dvh]", "translate-y-0");
      expect(dialog).not.toHaveClass("top-[50%]");
    });

    it("wraps a long path at its folders, and gives it the room on a narrow window", async () => {
      const LONG = "/data/games/arcade/mame/romsets/merged";
      server.use(
        http.get("/api/fs/allowed-roots", () =>
          HttpResponse.json({
            roots: [{ id: "r2", path: LONG, source: "granted" }],
          }),
        ),
      );
      renderWithClient(
        <FsBrowser open onOpenChange={() => {}} onPick={() => {}} large />,
      );
      const button = await screen.findByRole("button", { name: LONG });
      // A break after each separator, so a line ends at a folder's end.
      expect(button.querySelectorAll("wbr")).toHaveLength(6);
      // Chrome reads a break as a space; the name stays the path itself.
      expect(button).toHaveAttribute("aria-label", LONG);
      expect(button.className).not.toContain("[overflow-wrap:anywhere]");
      expect(button).toHaveClass("break-words");
      // Large text grows rem padding; a narrow window keeps it small.
      expect(screen.getByRole("dialog")).toHaveClass("p-3", "sm:p-6");
    });
  });
});

describe("FsBrowser: a folder past the server's limit", () => {
  it("says that not everything is shown", async () => {
    server.use(
      http.get("/api/fs/list", () =>
        HttpResponse.json({ ...homeListing, truncated: true }),
      ),
    );
    renderWithClient(
      <FsBrowser open onOpenChange={() => {}} onPick={() => {}} />,
    );
    expect(await screen.findByText("projects")).toBeInTheDocument();
    expect(
      screen.getByText(strings.settings.fsBrowserTruncated),
    ).toBeInTheDocument();
  });
});
