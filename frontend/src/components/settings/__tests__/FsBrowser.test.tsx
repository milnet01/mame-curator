/**
 * FP12 § G — opening the picker, moving about in it and choosing.
 */
import { describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FsBrowser } from "../FsBrowser";
import { strings } from "@/strings";
import { server, http, HttpResponse } from "@/test/handlers";
import { HOME, renderWithClient, serveHomeFolder } from "./_fsBrowserFixtures";

serveHomeFolder();

describe("FsBrowser (FP12 § G)", () => {
  it("does not render OR fetch when open=false (mame-curator-1047)", async () => {
    // mame-curator-1047: the fs queries are gated on `open` (enabled: open),
    // so a closed FsBrowser mounted on the Settings page issues ZERO fs
    // requests. Pre-fix, the useQuery hooks fired on mount regardless of
    // `open`, prefetching home / roots / allowed-roots for a dialog the user
    // never opened. A request:start spy is the regression lock.
    const fsRequests: string[] = [];
    const onRequest = ({ request }: { request: Request }) => {
      const { pathname } = new URL(request.url);
      if (pathname.startsWith("/api/fs")) fsRequests.push(pathname);
    };
    server.events.on("request:start", onRequest);
    try {
      renderWithClient(
        <FsBrowser open={false} onOpenChange={() => {}} onPick={() => {}} />,
      );
      // Flush any mount-effect query kick-off; gated queries fire nothing.
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(fsRequests).toEqual([]);
    } finally {
      server.events.removeListener("request:start", onRequest);
    }
  });

  it("lists the home directory on first open", async () => {
    renderWithClient(
      <FsBrowser open onOpenChange={() => {}} onPick={() => {}} />,
    );
    expect(await screen.findByText("projects")).toBeInTheDocument();
  });

  it("navigates into a directory when clicked", async () => {
    const user = userEvent.setup();
    renderWithClient(
      <FsBrowser open onOpenChange={() => {}} onPick={() => {}} />,
    );
    await user.click(await screen.findByText("projects"));
    expect(await screen.findByText("mame")).toBeInTheDocument();
  });

  it("returns to the parent via Up", async () => {
    const user = userEvent.setup();
    renderWithClient(
      <FsBrowser open onOpenChange={() => {}} onPick={() => {}} />,
    );
    await user.click(await screen.findByText("projects"));
    await screen.findByText("mame");
    await user.click(screen.getByRole("button", { name: /up/i }));
    expect(await screen.findByText("projects")).toBeInTheDocument();
  });

  it("calls onPick with the current path when Use this folder is clicked", async () => {
    const user = userEvent.setup();
    const onPick = vi.fn();
    renderWithClient(
      <FsBrowser open onOpenChange={() => {}} onPick={onPick} />,
    );
    await screen.findByText("projects");
    await user.click(screen.getByRole("button", { name: /use this folder/i }));
    expect(onPick).toHaveBeenCalledExactlyOnceWith(HOME);
  });

  it("hides files in directory mode (default)", async () => {
    renderWithClient(
      <FsBrowser open onOpenChange={() => {}} onPick={() => {}} />,
    );
    await screen.findByText("projects");
    expect(screen.queryByText("notes.txt")).not.toBeInTheDocument();
  });

  it("shows and selects files in file mode", async () => {
    const user = userEvent.setup();
    const onPick = vi.fn();
    renderWithClient(
      <FsBrowser open onOpenChange={() => {}} onPick={onPick} mode="file" />,
    );
    const fileEntry = await screen.findByText("notes.txt");
    await user.click(fileEntry);
    expect(onPick).toHaveBeenCalledExactlyOnceWith("/home/test/notes.txt");
  });

  it("closes via the Cancel button", async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    renderWithClient(
      <FsBrowser open onOpenChange={onOpenChange} onPick={() => {}} />,
    );
    await screen.findByText("projects");
    await user.click(screen.getByRole("button", { name: /cancel/i }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('hides the "Use this folder" footer button in file mode (FP13 § C3)', async () => {
    renderWithClient(
      <FsBrowser open onOpenChange={() => {}} onPick={() => {}} mode="file" />,
    );
    await screen.findByText("projects");
    expect(
      screen.queryByRole("button", { name: /use this folder/i }),
    ).not.toBeInTheDocument();
  });

  it("does not render a drive-root button that duplicates an allowed root (FP13 § C4)", async () => {
    server.use(
      http.get("/api/fs/roots", () =>
        HttpResponse.json({ roots: ["/", HOME] }),
      ),
    );
    renderWithClient(
      <FsBrowser open onOpenChange={() => {}} onPick={() => {}} />,
    );
    await screen.findByText("projects");
    // HOME is in allowed-roots; only one quick-jump button for HOME exists.
    const homeButtons = screen.getAllByRole("button", { name: HOME });
    expect(homeButtons).toHaveLength(1);
    // The other drive root '/' still renders.
    expect(screen.getByRole("button", { name: "/" })).toBeInTheDocument();
  });

  it("surfaces an inline error when home detection fails (FP13 § C7)", async () => {
    server.use(
      http.get("/api/fs/home", () =>
        HttpResponse.json(
          { code: "fs_path_invalid", detail: "no home", fields: [] },
          { status: 500 },
        ),
      ),
    );
    renderWithClient(
      <FsBrowser open onOpenChange={() => {}} onPick={() => {}} />,
    );
    expect(
      await screen.findByText(/your home folder could not be found/i),
    ).toBeInTheDocument();
  });

  it("names what it is choosing by mode", async () => {
    const { unmount } = renderWithClient(
      <FsBrowser open onOpenChange={() => {}} onPick={() => {}} />,
    );
    expect(
      await screen.findByRole("dialog", {
        name: strings.settings.fsBrowserTitle,
      }),
    ).toBeInTheDocument();
    unmount();
    renderWithClient(
      <FsBrowser open onOpenChange={() => {}} onPick={() => {}} mode="file" />,
    );
    expect(
      await screen.findByRole("dialog", {
        name: strings.settings.fsBrowserTitleFile,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(strings.settings.fsBrowserDescriptionFile),
    ).toBeInTheDocument();
  });
});
