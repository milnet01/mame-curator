/**
 * The picker asks before it looks somewhere new, and says what is allowed.
 */
import { describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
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

describe("FsBrowser: a folder the app may not use yet", () => {
  it("surfaces a grant prompt when listing returns fs_sandboxed", async () => {
    server.use(makeSandboxedListHandler(HOME, homeListing));
    renderWithClient(
      <FsBrowser
        open
        onOpenChange={() => {}}
        onPick={() => {}}
        initialPath="/etc"
      />,
    );
    await waitFor(() =>
      expect(
        screen.getByRole("alertdialog", {
          name: /allow mame curator to look here/i,
        }),
      ).toBeInTheDocument(),
    );
    expect(
      screen.getByRole("button", { name: "Allow /etc" }),
    ).toBeInTheDocument();
  });

  it("renders ONLY the grant prompt when sandbox-blocked (not co-mounted with browse Dialog)", async () => {
    /**
     * FP20-K: previously both the outer picker Dialog and the
     * grant ConfirmationDialog were rendered as siblings of a fragment.
     * ``Esc`` in the grant prompt then fired BOTH dialogs' onOpenChange
     * handlers — the outer Dialog's handler calls the parent's
     * onOpenChange(false) directly, unmounting FsBrowser even though
     * the user only intended to dismiss the grant prompt.
     *
     * Fix: render only one layer at a time. When ``sandboxBlocked`` is
     * truthy, the browse Dialog is unmounted and the AlertDialog is the
     * sole open layer; Esc routes cleanly to a single handler. The
     * FP13 § C2 behaviour (cancelling the grant closes FsBrowser) is
     * preserved by the AlertDialog's own onOpenChange.
     */
    server.use(makeSandboxedListHandler(HOME, homeListing));
    renderWithClient(
      <FsBrowser
        open
        onOpenChange={() => {}}
        onPick={() => {}}
        initialPath="/etc"
      />,
    );
    await screen.findByRole("alertdialog", {
      name: /allow mame curator to look here/i,
    });
    // The outer browse Dialog's title is the canonical signal that it
    // is in the DOM. If both dialogs were co-mounted (pre-FP20-K), the
    // text would be present on the queryable surface.
    expect(
      screen.queryByText(strings.settings.fsBrowserTitle),
    ).not.toBeInTheDocument();
    // And only one dialog/alertdialog should be in the DOM.
    expect(screen.queryAllByRole("dialog")).toHaveLength(0);
    expect(screen.queryAllByRole("alertdialog")).toHaveLength(1);
  });

  it("closes the modal when the grant prompt is cancelled (FP13 § C2)", async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    server.use(makeSandboxedListHandler(HOME, homeListing));
    renderWithClient(
      <FsBrowser
        open
        onOpenChange={onOpenChange}
        onPick={() => {}}
        initialPath="/etc"
      />,
    );
    await screen.findByRole("alertdialog", {
      name: /allow mame curator to look here/i,
    });
    // The grant prompt offers Cancel + the "Allow /etc" affirm.
    // Clicking Cancel must close FsBrowser entirely, not silently reset to
    // home (which would re-open the prompt if home hadn't loaded).
    await user.click(screen.getByRole("button", { name: /^cancel$/i }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("POSTs a grant when the prompt is confirmed", async () => {
    const user = userEvent.setup();
    let granted: string | null = null;
    server.use(
      makeSandboxedListHandler(HOME, homeListing),
      http.post("/api/fs/allowed-roots", async ({ request }) => {
        const body = (await request.json()) as { path: string };
        granted = body.path;
        return HttpResponse.json({
          roots: [
            { id: "r1", path: HOME, source: "config" },
            { id: "r2", path: body.path, source: "granted" },
          ],
        });
      }),
    );
    renderWithClient(
      <FsBrowser
        open
        onOpenChange={() => {}}
        onPick={() => {}}
        initialPath="/etc"
      />,
    );
    const grantBtn = await screen.findByRole("button", {
      name: "Allow /etc",
    });
    await user.click(grantBtn);
    await waitFor(() => expect(granted).toBe("/etc"));
  });

  // mame-curator-1145 INV-12.
  it("keeps the picker open on a folder the user allows", async () => {
    const user = userEvent.setup();
    let granted = false;
    server.use(
      http.get("/api/fs/list", ({ request }) => {
        if (!granted) {
          return HttpResponse.json(
            { code: "fs_sandboxed", detail: "outside", fields: [] },
            { status: 403 },
          );
        }
        const path = new URL(request.url).searchParams.get("path");
        return HttpResponse.json({ path, parent: null, entries: [] });
      }),
      http.post("/api/fs/allowed-roots", () => {
        granted = true;
        return HttpResponse.json({ roots: [] });
      }),
    );
    const onOpenChange = vi.fn();
    renderWithClient(
      <FsBrowser
        open
        onOpenChange={onOpenChange}
        onPick={() => {}}
        initialPath="/mnt/games"
      />,
    );
    await user.click(
      await screen.findByRole("button", { name: "Allow /mnt/games" }),
    );
    expect(
      await screen.findByRole("button", {
        name: strings.settings.fsBrowserUseDirectory,
      }),
    ).toBeInTheDocument();
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
  });

  describe("mame-curator-1145 review: the grant prompt", () => {
    it("sends one grant for a double press, and says it is busy", async () => {
      let posts = 0;
      let answer: () => void = () => {};
      server.use(
        makeSandboxedListHandler(HOME, homeListing),
        http.post("/api/fs/allowed-roots", async () => {
          posts += 1;
          await new Promise<void>((resolve) => {
            answer = resolve;
          });
          return HttpResponse.json({ roots: [] });
        }),
      );
      renderWithClient(
        <FsBrowser
          open
          onOpenChange={() => {}}
          onPick={() => {}}
          initialPath="/etc"
        />,
      );
      const allow = await screen.findByRole("button", { name: "Allow /etc" });
      // Faster than the page can say it is busy.
      fireEvent.click(allow);
      fireEvent.click(allow);
      await waitFor(() =>
        expect(allow).toHaveAttribute("aria-disabled", "true"),
      );
      expect(screen.getByRole("button", { name: /^cancel$/i })).toHaveAttribute(
        "aria-disabled",
        "true",
      );
      await waitFor(() => expect(posts).toBe(1));
      answer();
    });

    it("cannot be left by Esc or Cancel during the grant", async () => {
      const user = userEvent.setup();
      let answer: () => void = () => {};
      server.use(
        makeSandboxedListHandler(HOME, homeListing),
        http.post("/api/fs/allowed-roots", async () => {
          await new Promise<void>((resolve) => {
            answer = resolve;
          });
          return HttpResponse.json({ roots: [] });
        }),
      );
      const onOpenChange = vi.fn();
      renderWithClient(
        <FsBrowser
          open
          onOpenChange={onOpenChange}
          onPick={() => {}}
          initialPath="/etc"
        />,
      );
      const allow = await screen.findByRole("button", { name: "Allow /etc" });
      await user.click(allow);
      await waitFor(() => expect(allow).toHaveAttribute("aria-disabled"));
      await user.keyboard("{Escape}");
      await user.click(screen.getByRole("button", { name: /^cancel$/i }));
      expect(onOpenChange).not.toHaveBeenCalledWith(false);
      answer();
    });
  });
});

// mame-curator-1170: the picker offers each mounted drive, so allowing one
// covers that drive, not the whole disk. The prompt says how wide, and that
// the app remembers.
describe("FsBrowser: allowing a drive", () => {
  it("pressing a listed drive asks to allow that drive only, and says it is kept", async () => {
    const user = userEvent.setup();
    server.use(
      http.get("/api/fs/roots", () =>
        HttpResponse.json({ roots: ["/mnt/games"] }),
      ),
    );
    renderWithClient(
      <FsBrowser open onOpenChange={() => {}} onPick={() => {}} />,
    );
    await user.click(await screen.findByRole("button", { name: "/mnt/games" }));
    const prompt = await screen.findByRole("alertdialog");
    expect(prompt).toHaveTextContent(/this drive only/);
    expect(prompt).toHaveTextContent(/remembers/);
    expect(
      screen.getByText(strings.settings.fsGrantConfirm("/mnt/games", "drive")),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Allow /mnt/games" }),
    ).toBeInTheDocument();
  });

  it("a folder that is not a drive is allowed with the folders inside it", async () => {
    renderWithClient(
      <FsBrowser
        open
        onOpenChange={() => {}}
        onPick={() => {}}
        initialPath="/etc"
      />,
    );
    const prompt = await screen.findByRole("alertdialog");
    expect(prompt).toHaveTextContent(/this folder and the folders inside it/);
    expect(prompt).toHaveTextContent(/remembers/);
  });
});

describe("FsBrowser: a grant the server refuses", () => {
  it("says why and shows the home folder", async () => {
    server.use(
      http.post("/api/fs/allowed-roots", () =>
        HttpResponse.json(
          { code: "fs_too_wide", detail: "too wide", fields: [] },
          { status: 400 },
        ),
      ),
    );
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    renderWithClient(
      <FsBrowser
        open
        onOpenChange={onOpenChange}
        onPick={() => {}}
        initialPath="/etc"
      />,
    );
    await user.click(
      await screen.findByRole("button", {
        name: strings.settings.fsGrantActionLabel("/etc"),
      }),
    );
    expect(await screen.findByText("projects")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent(
      strings.errors.byCode.fs_too_wide,
    );
    expect(onOpenChange).not.toHaveBeenCalled();
  });
});
