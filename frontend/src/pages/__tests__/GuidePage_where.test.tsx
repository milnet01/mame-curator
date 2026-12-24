/**
 * The Where step: choosing another folder, and what a refused one says.
 */
import { describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { strings } from "@/strings";
import { http, HttpResponse, server } from "@/test/handlers";
import { config as appConfig } from "./_settingsPageFixtures";
import { toast } from "sonner";
import {
  g,
  useHandlers,
  renderGuide,
  heading,
  press,
  keepCompilations,
  keepLanguages,
  setUpGuideResults,
} from "./_guideResultsFixtures";

vi.mock("sonner", () => ({
  toast: { error: vi.fn(), success: vi.fn() },
}));

setUpGuideResults();

describe("a chosen folder", () => {
  function folderHandlers() {
    server.use(
      http.get("/api/fs/home", () => HttpResponse.json({ path: "/home/me" })),
      http.get("/api/fs/drive-roots", () => HttpResponse.json({ roots: [] })),
      http.get("/api/fs/allowed-roots", () => HttpResponse.json({ roots: [] })),
      http.get("/api/fs/list", () =>
        HttpResponse.json({ path: "/mnt/new", parent: null, entries: [] }),
      ),
    );
  }

  it("that is refused shows the actual reason on the step", async () => {
    useHandlers();
    folderHandlers();
    server.use(
      http.patch("/api/config", () =>
        HttpResponse.json(
          {
            code: "config_invalid",
            detail: "config validation failed",
            fields: [
              {
                loc: "paths.retroarch_playlist",
                msg: "parent directory does not exist",
                type: "path_not_found",
              },
            ],
          },
          { status: 422 },
        ),
      ),
    );
    const user = userEvent.setup();
    renderGuide();
    await press(user, g.which.everything);
    await press(user, keepCompilations);
    await press(user, keepLanguages);
    await press(user, g.finds.copyThese);
    await press(user, g.where.choose);
    await press(user, strings.settings.fsBrowserUseDirectory);

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(
      strings.errors.rejectedPath["paths.retroarch_playlist"],
    );
    expect(alert).not.toHaveTextContent(/below/);
  });

  it("INV-11: refuses the games folder as the destination, before any save", async () => {
    useHandlers();
    folderHandlers();
    let saves = 0;
    server.use(
      http.get("/api/config", () =>
        HttpResponse.json({
          ...appConfig,
          paths: {
            ...appConfig.paths,
            source_roms: appConfig.paths.dest_roms,
          },
        }),
      ),
      http.patch("/api/config", () => {
        saves += 1;
        return HttpResponse.json(appConfig);
      }),
    );
    const user = userEvent.setup();
    renderGuide();
    await press(user, g.which.everything);
    await press(user, keepCompilations);
    await press(user, keepLanguages);
    await press(user, g.finds.copyThese);
    await press(user, g.where.choose);
    await press(user, strings.settings.fsBrowserUseDirectory);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      g.setup.sameFolder,
    );
    expect(saves).toBe(0);
  });

  it("mame-curator-1165: a refused folder is said once, on the step", async () => {
    vi.mocked(toast.error).mockClear();
    useHandlers();
    folderHandlers();
    server.use(
      http.patch("/api/config", () =>
        HttpResponse.json(
          { code: "boom", detail: "it broke", fields: [] },
          { status: 500 },
        ),
      ),
    );
    const user = userEvent.setup();
    renderGuide();
    await press(user, g.which.everything);
    await press(user, keepCompilations);
    await press(user, keepLanguages);
    await press(user, g.finds.copyThese);
    await press(user, g.where.choose);
    await press(user, strings.settings.fsBrowserUseDirectory);

    await screen.findByRole("alert");
    expect(vi.mocked(toast.error)).not.toHaveBeenCalled();
  });

  it("mame-curator-1165: the save keeps the Yes button in the focus order", async () => {
    useHandlers();
    folderHandlers();
    server.use(http.patch("/api/config", () => new Promise(() => {})));
    const user = userEvent.setup();
    renderGuide();
    await press(user, g.which.everything);
    await press(user, keepCompilations);
    await press(user, keepLanguages);
    await press(user, g.finds.copyThese);
    await press(user, g.where.choose);
    await press(user, strings.settings.fsBrowserUseDirectory);

    const yes = await screen.findByRole("button", { name: g.where.yes });
    await waitFor(() => expect(yes).toHaveAttribute("aria-disabled", "true"));
    expect(yes).not.toBeDisabled();
  });

  it("mame-curator-1171: the picker is the large one", async () => {
    useHandlers();
    folderHandlers();
    const user = userEvent.setup();
    renderGuide();
    await press(user, g.which.everything);
    await press(user, keepCompilations);
    await press(user, keepLanguages);
    await press(user, g.finds.copyThese);
    await press(user, g.where.choose);

    expect(
      await screen.findByRole("button", {
        name: strings.settings.fsBrowserUseDirectory,
      }),
    ).toHaveClass("text-xl", "min-h-12");
  });

  it("mame-curator-1241: the picker is the simple one, like the other guides'", async () => {
    useHandlers();
    folderHandlers();
    const folder = (name: string) => ({
      name,
      path: `/mnt/new/${name}`,
      is_dir: true,
      hidden: name.startsWith("."),
      size: null,
      mtime: "2026-05-01T00:00:00Z",
    });
    server.use(
      http.get("/api/fs/allowed-roots", () =>
        HttpResponse.json({
          roots: [{ id: "a", path: "/data/app-folder", source: "config" }],
        }),
      ),
      http.get("/api/fs/roots", () => HttpResponse.json({ roots: [] })),
      http.get("/api/fs/list", () =>
        HttpResponse.json({
          path: "/mnt/new",
          parent: null,
          entries: [folder("games"), folder(".cache")],
        }),
      ),
    );
    const user = userEvent.setup();
    renderGuide();
    await press(user, g.which.everything);
    await press(user, keepCompilations);
    await press(user, keepLanguages);
    await press(user, g.finds.copyThese);
    await press(user, g.where.choose);

    await screen.findByRole("button", { name: /^games/ });
    expect(screen.queryByRole("button", { name: /^\.cache/ })).toBeNull();
    expect(
      screen.queryByRole("button", { name: "/data/app-folder" }),
    ).toBeNull();
  });

  it("that is saved is heard", async () => {
    useHandlers();
    folderHandlers();
    const saved = {
      ...appConfig,
      paths: { ...appConfig.paths, dest_roms: "/mnt/new" },
    };
    server.use(
      http.patch("/api/config", () => {
        server.use(http.get("/api/config", () => HttpResponse.json(saved)));
        return HttpResponse.json(saved);
      }),
    );
    const user = userEvent.setup();
    renderGuide();
    await press(user, g.which.everything);
    await press(user, keepCompilations);
    await press(user, keepLanguages);
    await press(user, g.finds.copyThese);
    await heading(g.where.heading);
    const region = await screen.findByRole("status");
    expect(region).toHaveTextContent(appConfig.paths.dest_roms);

    await press(user, g.where.choose);
    await press(user, strings.settings.fsBrowserUseDirectory);

    await waitFor(() => expect(region).toHaveTextContent("/mnt/new"));
  });
});

describe("the Where step's picker (mame-curator-1206)", () => {
  it("Cancel gives focus back to the button that opened it", async () => {
    useHandlers();
    const user = userEvent.setup();
    renderGuide();
    await press(user, g.which.everything);
    await press(user, keepCompilations);
    await press(user, keepLanguages);
    await press(user, g.finds.copyThese);
    await heading(g.where.heading);
    await press(user, g.where.choose);
    await press(user, strings.common.cancel);
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    // Past the frame on which the step would focus its heading.
    await new Promise((resolve) => requestAnimationFrame(resolve));
    await new Promise((resolve) => requestAnimationFrame(resolve));
    expect(screen.getByRole("button", { name: g.where.choose })).toHaveFocus();
  });
});
