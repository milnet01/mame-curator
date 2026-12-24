/**
 * The picker's large and simple forms, which the guides use.
 */
import { describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import { FsBrowser } from "../FsBrowser";
import { strings } from "@/strings";
import {
  server,
  http,
  HttpResponse,
  makeSandboxedListHandler,
} from "@/test/handlers";
import {
  HOME,
  homeListing,
  renderWithClient,
  serveHomeFolder,
} from "./_fsBrowserFixtures";

serveHomeFolder();

describe("FsBrowser: large and simple", () => {
  it("large makes its rows, buttons, words and grant prompt large", async () => {
    const { unmount } = renderWithClient(
      <FsBrowser open onOpenChange={() => {}} onPick={() => {}} large />,
    );
    const row = await screen.findByRole("button", { name: /projects/ });
    expect(row).toHaveClass("text-xl", "min-h-12");
    expect(
      screen.getByRole("button", { name: strings.settings.fsBrowserHome }),
    ).toHaveClass("text-xl", "min-h-12");
    expect(screen.getByText(strings.settings.fsBrowserDescription)).toHaveClass(
      "text-xl",
    );
    unmount();

    server.use(makeSandboxedListHandler(HOME, homeListing));
    renderWithClient(
      <FsBrowser
        open
        onOpenChange={() => {}}
        onPick={() => {}}
        initialPath="/etc"
        large
      />,
    );
    expect(
      await screen.findByRole("button", { name: "Allow /etc" }),
    ).toHaveClass("text-xl", "min-h-12");
    expect(
      screen.getByText(strings.settings.fsGrantConfirm("/etc", "folder")),
    ).toHaveClass("text-xl");
  });

  it("without large keeps today's sizes", async () => {
    renderWithClient(
      <FsBrowser open onOpenChange={() => {}} onPick={() => {}} />,
    );
    const row = await screen.findByRole("button", { name: /projects/ });
    expect(row).toHaveClass("text-sm");
    expect(row).not.toHaveClass("text-xl");
  });

  // mame-curator-1145 INV-12: a new user sees only what they need.
  it("simple leaves out hidden folders and the app's own, and keeps the rest", async () => {
    server.use(
      http.get("/api/fs/roots", () => HttpResponse.json({ roots: ["/"] })),
      http.get("/api/fs/allowed-roots", () =>
        HttpResponse.json({
          roots: [
            { id: "a", path: "/data/app-folder", source: "config" },
            { id: "b", path: "/mnt/granted", source: "granted" },
          ],
        }),
      ),
      http.get("/api/fs/list", () =>
        HttpResponse.json({
          ...homeListing,
          entries: [
            ...homeListing.entries,
            {
              ...homeListing.entries[0],
              name: ".cache",
              path: "/h/.cache",
              hidden: true,
            },
          ],
        }),
      ),
    );
    const { unmount } = renderWithClient(
      <FsBrowser open onOpenChange={() => {}} onPick={() => {}} simple />,
    );
    await screen.findByRole("button", { name: /^projects/ });
    expect(
      screen.getByRole("button", { name: "/mnt/granted" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "/" })).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "/data/app-folder" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /^\.cache/ }),
    ).not.toBeInTheDocument();
    unmount();

    renderWithClient(
      <FsBrowser open onOpenChange={() => {}} onPick={() => {}} />,
    );
    expect(
      await screen.findByRole("button", { name: /^\.cache/ }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole("button", { name: "/data/app-folder" }),
    ).toBeInTheDocument();
  });

  it("large scrolls rather than run off the window", async () => {
    renderWithClient(
      <FsBrowser open onOpenChange={() => {}} onPick={() => {}} large />,
    );
    expect(await screen.findByRole("dialog")).toHaveClass("overflow-y-auto");
  });

  describe("mame-curator-1145 review: what simple hides", () => {
    const listingOf = (...entries: object[]) =>
      http.get("/api/fs/list", () =>
        HttpResponse.json({ path: HOME, parent: null, entries }),
      );
    const row = (name: string, is_dir: boolean, hidden = false) => ({
      name,
      path: `${HOME}/${name}`,
      is_dir,
      hidden,
      size: is_dir ? null : 1,
      mtime: "2026-05-01T00:00:00Z",
    });

    it("goes by the server's hidden, so a system's own mark counts", async () => {
      server.use(
        listingOf(row("AppData", true, true), row("Games", true, false)),
      );
      renderWithClient(
        <FsBrowser open onOpenChange={() => {}} onPick={() => {}} simple />,
      );
      await screen.findByRole("button", { name: /^Games/ });
      expect(
        screen.queryByRole("button", { name: /^AppData/ }),
      ).not.toBeInTheDocument();
    });

    it("hides folders only: a dot-file stays in file mode", async () => {
      server.use(
        listingOf(row(".hidden.dat", false, true), row(".cache", true, true)),
      );
      renderWithClient(
        <FsBrowser
          open
          onOpenChange={() => {}}
          onPick={() => {}}
          simple
          mode="file"
        />,
      );
      expect(
        await screen.findByRole("button", { name: ".hidden.dat" }),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: /^\.cache/ }),
      ).not.toBeInTheDocument();
    });

    it("keeps a drive that is also a root simple leaves out", async () => {
      server.use(
        http.get("/api/fs/roots", () => HttpResponse.json({ roots: ["D:\\"] })),
        http.get("/api/fs/allowed-roots", () =>
          HttpResponse.json({
            roots: [{ id: "a", path: "D:\\", source: "config" }],
          }),
        ),
      );
      renderWithClient(
        <FsBrowser open onOpenChange={() => {}} onPick={() => {}} simple />,
      );
      await screen.findByRole("button", { name: /^projects/ });
      expect(
        await screen.findByRole("button", { name: "D:\\" }),
      ).toBeInTheDocument();
    });

    it("says a folder of files holds only files, not that it is empty", async () => {
      server.use(listingOf(row("a.zip", false), row("b.zip", false)));
      renderWithClient(
        <FsBrowser open onOpenChange={() => {}} onPick={() => {}} />,
      );
      expect(
        await screen.findByText(strings.settings.fsBrowserOnlyFiles),
      ).toBeInTheDocument();
      expect(
        screen.queryByText(strings.settings.fsBrowserNoFolders),
      ).not.toBeInTheDocument();
    });

    it("says no folders where there is nothing, by mode", async () => {
      server.use(listingOf());
      const { unmount } = renderWithClient(
        <FsBrowser open onOpenChange={() => {}} onPick={() => {}} />,
      );
      expect(
        await screen.findByText(strings.settings.fsBrowserNoFolders),
      ).toBeInTheDocument();
      unmount();
      renderWithClient(
        <FsBrowser
          open
          onOpenChange={() => {}}
          onPick={() => {}}
          mode="file"
        />,
      );
      expect(
        await screen.findByText(strings.settings.fsBrowserEmpty),
      ).toBeInTheDocument();
    });

    it("says only-files too when simple has hidden the only folders", async () => {
      server.use(listingOf(row(".cache", true, true), row("a.zip", false)));
      renderWithClient(
        <FsBrowser open onOpenChange={() => {}} onPick={() => {}} simple />,
      );
      expect(
        await screen.findByText(strings.settings.fsBrowserOnlyFiles),
      ).toBeInTheDocument();
    });
  });

  describe("mame-curator-1145 review: large and long", () => {
    it("large has no small X, and normal keeps it", async () => {
      const { unmount } = renderWithClient(
        <FsBrowser open onOpenChange={() => {}} onPick={() => {}} large />,
      );
      await screen.findByRole("dialog");
      expect(
        screen.queryByRole("button", { name: "Close" }),
      ).not.toBeInTheDocument();
      unmount();
      renderWithClient(
        <FsBrowser open onOpenChange={() => {}} onPick={() => {}} />,
      );
      await screen.findByRole("dialog");
      expect(screen.getByRole("button", { name: "Close" })).toBeInTheDocument();
    });

    it("shows the whole path in large, and offers it as a title in normal", async () => {
      const { unmount } = renderWithClient(
        <FsBrowser open onOpenChange={() => {}} onPick={() => {}} large />,
      );
      await screen.findByRole("button", { name: /^projects/ });
      const largeLine = screen.getByText(HOME, { selector: "code" });
      expect(largeLine).not.toHaveClass("truncate");
      unmount();
      renderWithClient(
        <FsBrowser open onOpenChange={() => {}} onPick={() => {}} />,
      );
      await screen.findByRole("button", { name: /^projects/ });
      expect(screen.getByText(HOME, { selector: "code" })).toHaveAttribute(
        "title",
        HOME,
      );
    });
  });
});
