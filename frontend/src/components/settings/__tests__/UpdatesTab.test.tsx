import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { UpdatesTab, type UpdateActions } from "../UpdatesTab";
import type { AppUpdateInfo } from "@/api/types";
import { strings } from "@/strings";

// mame-curator-1010 §4.7 — the Updates tab's actions per install kind, the
// What's new modal and the INI preview's lists.

const updates = {
  channel: "stable" as const,
  check_on_startup: true,
  ini_check_on_startup: true,
};

function info(fields: Partial<AppUpdateInfo> = {}): AppUpdateInfo {
  return {
    current_version: "1.3.0",
    latest_version: "1.4.0",
    update_available: true,
    install_kind: "git",
    can_apply: true,
    notes_html: "<h2>Added</h2><p>A new thing</p>",
    release_url: "https://example.test/v1.4.0",
    check_error: null,
    restart_pending: false,
    rollback_available: false,
    ...fields,
  };
}

function actions(fields: Partial<UpdateActions> = {}): UpdateActions {
  return {
    onCheckNow: vi.fn(),
    checking: false,
    onApply: vi.fn(),
    applying: false,
    onRollback: vi.fn(),
    rollingBack: false,
    onIniPreview: vi.fn(),
    iniPreviewing: false,
    onIniApply: vi.fn(),
    iniApplying: false,
    iniApplied: false,
    ...fields,
  };
}

function renderTab(i: AppUpdateInfo, a: UpdateActions) {
  render(
    <UpdatesTab
      updates={updates}
      onChange={() => {}}
      updateInfo={i}
      actions={a}
    />,
  );
}

describe("UpdatesTab (mame-curator-1010)", () => {
  it("offers Update on a git clone and calls apply", async () => {
    const a = actions();
    renderTab(info(), a);
    await userEvent.click(screen.getByRole("button", { name: "Update" }));
    expect(a.onApply).toHaveBeenCalledOnce();
  });

  it("offers a download on a bundle and says where it landed", () => {
    renderTab(
      info({ install_kind: "bundle" }),
      actions({
        applyResult: {
          install_kind: "bundle",
          from_version: "1.3.0",
          to_version: "1.4.0",
          rolled_back: false,
          sync_failed: false,
          restart_required: false,
          snapshot_id: null,
          downloaded_path: "/apps/MAME_Curator-1.4.0-x86_64.AppImage",
          output: null,
        },
      }),
    );
    expect(
      screen.getByRole("button", { name: "Download update" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/MAME_Curator-1\.4\.0/)).toBeInTheDocument();
  });

  it("links the release page on a package install instead of a button", () => {
    renderTab(info({ install_kind: "package", can_apply: false }), actions());
    expect(screen.queryByRole("button", { name: /update/i })).toBeNull();
    expect(screen.getByRole("link", { name: /release page/i })).toHaveAttribute(
      "href",
      "https://example.test/v1.4.0",
    );
  });

  it("asks for a restart instead of offering the update again", () => {
    renderTab(
      info({ restart_pending: true, rollback_available: true }),
      actions(),
    );
    expect(screen.queryByRole("button", { name: "Update" })).toBeNull();
    expect(screen.getByText(/restart mame curator/i)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Roll back" }),
    ).toBeInTheDocument();
  });

  it("opens What's new with the sanitized notes", async () => {
    renderTab(
      info({ notes_html: '<h2>Added</h2><img src="x" onerror="alert(1)">' }),
      actions(),
    );
    await userEvent.click(screen.getByRole("button", { name: "What's new" }));
    const dialog = screen.getByRole("dialog");
    expect(
      within(dialog).getByRole("heading", { name: "Added" }),
    ).toBeInTheDocument();
    expect(dialog.innerHTML).not.toContain("onerror");
  });

  it("shows the check error when the check failed", () => {
    renderTab(
      info({
        latest_version: null,
        update_available: false,
        can_apply: false,
        notes_html: null,
        check_error: "GitHub answered 403",
      }),
      actions(),
    );
    expect(screen.getByText(/GitHub answered 403/)).toBeInTheDocument();
  });

  it("lists the games an INI preview would add and remove, then applies", async () => {
    const a = actions({
      iniPreview: {
        changed_files: ["mature.ini"],
        failed: [["series.ini", "https://ini.test/series.ini"]],
        winners_added: ["dkong"],
        winners_removed: ["pacman", "galaga"],
      },
    });
    renderTab(info(), a);
    const listed = (title: string) =>
      Array.from(
        screen.getByText(title).closest("details")!.querySelectorAll("li"),
        (li) => li.textContent,
      );
    expect(listed(strings.settings.updates.iniAdded(1))).toEqual(["dkong"]);
    expect(listed(strings.settings.updates.iniRemoved(2))).toEqual([
      "pacman",
      "galaga",
    ]);
    expect(
      screen.getByRole("link", {
        name: "https://ini.test/series.ini (opens in a new tab)",
      }),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Apply" }));
    expect(a.onIniApply).toHaveBeenCalledOnce();
  });

  it("offers no Apply when the preview found nothing new", () => {
    renderTab(
      info(),
      actions({
        iniPreview: {
          changed_files: [],
          failed: [],
          winners_added: [],
          winners_removed: [],
        },
      }),
    );
    expect(screen.getByText(/already up to date/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Apply" })).toBeNull();
  });

  it("keeps Check now when the check itself failed (review-code L3-1)", async () => {
    const a = actions({ checkFailed: true });
    render(<UpdatesTab updates={updates} onChange={() => {}} actions={a} />);
    expect(screen.getByText(/did not finish/i)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Check now" }));
    expect(a.onCheckNow).toHaveBeenCalledOnce();
  });

  it("says not checked yet, not checking, when no check is running", () => {
    render(
      <UpdatesTab updates={updates} onChange={() => {}} actions={actions()} />,
    );
    expect(screen.queryByText(strings.settings.updates.checking)).toBeNull();
    expect(
      screen.getByText(strings.settings.updates.notChecked),
    ).toHaveAttribute("role", "status");
  });

  it("says checking while a check runs", () => {
    render(
      <UpdatesTab
        updates={updates}
        onChange={() => {}}
        actions={actions({ checking: true })}
      />,
    );
    const said = screen
      .getAllByText(strings.settings.updates.checking)
      .filter((el) => el.getAttribute("role") === "status");
    expect(said).toHaveLength(1);
  });

  it("shows a rollback's result (L3-2)", () => {
    renderTab(
      info({ update_available: false, can_apply: false }),
      actions({
        rollbackResult: {
          install_kind: "git",
          from_version: "1.4.0",
          to_version: "1.3.0",
          rolled_back: false,
          sync_failed: true,
          restart_required: true,
          snapshot_id: null,
          downloaded_path: null,
          output: null,
        },
      }),
    );
    expect(screen.getByText(/restart mame curator/i)).toBeInTheDocument();
    expect(
      screen.getByText(/next start with run\.sh repairs/i),
    ).toBeInTheDocument();
  });

  it("asks for a restart from the apply result alone (L3-6)", () => {
    renderTab(
      info({ restart_pending: false }),
      actions({
        applyResult: {
          install_kind: "git",
          from_version: "1.3.0",
          to_version: "1.4.0",
          rolled_back: false,
          sync_failed: false,
          restart_required: true,
          snapshot_id: "s",
          downloaded_path: null,
          output: null,
        },
      }),
    );
    expect(screen.getByText(/restart mame curator/i)).toBeInTheDocument();
  });

  it("keeps its live regions mounted before any message (L3-4)", () => {
    renderTab(info(), actions());
    // Present and empty now, so a later message is a change screen readers announce.
    expect(screen.getAllByRole("status").length).toBeGreaterThanOrEqual(3);
  });

  it("labels a preview and a rollback by what they do (L3-5)", () => {
    renderTab(
      info({ rollback_available: true }),
      actions({ iniPreviewing: true, rollingBack: true }),
    );
    expect(
      screen.getByRole("button", { name: /previewing/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /rolling back/i }),
    ).toBeInTheDocument();
  });

  it("strips images from the release notes (L3-8)", async () => {
    renderTab(
      info({ notes_html: '<p>New</p><img src="https://tracker.test/p.png">' }),
      actions(),
    );
    await userEvent.click(screen.getByRole("button", { name: "What's new" }));
    expect(screen.getByRole("dialog").innerHTML).not.toContain("tracker.test");
  });

  it("strips every tag that would fetch from the release notes (mame-curator-1225)", async () => {
    const fetching = [
      '<video src="https://tracker.test/v.mp4" poster="https://tracker.test/p.png"></video>',
      '<audio src="https://tracker.test/a.mp3"></audio>',
      '<picture><source srcset="https://tracker.test/s.png"></picture>',
      '<svg><image href="https://tracker.test/i.png"></image></svg>',
      '<input type="image" src="https://tracker.test/b.png">',
    ].join("");
    const link = '<a href="https://example.test/pr/1">the change</a>';
    renderTab(info({ notes_html: `<p>New ${link}</p>${fetching}` }), actions());
    await userEvent.click(screen.getByRole("button", { name: "What's new" }));
    const dialog = screen.getByRole("dialog");
    expect(dialog.innerHTML).not.toContain("tracker.test");
    expect(
      within(dialog).getByRole("link", { name: "the change" }),
    ).toHaveAttribute("href", "https://example.test/pr/1");
  });
});

describe("UpdatesTab (mame-curator-1277)", () => {
  it("asks before rolling back, and rolls back only on the named action (RC30-10-2)", async () => {
    const a = actions();
    renderTab(info({ rollback_available: true }), a);
    await userEvent.click(screen.getByRole("button", { name: "Roll back" }));
    expect(a.onRollback).not.toHaveBeenCalled();
    const dialog = screen.getByRole("alertdialog");
    await userEvent.click(
      within(dialog).getByRole("button", {
        name: strings.settings.updates.rollbackConfirmAction,
      }),
    );
    expect(a.onRollback).toHaveBeenCalledTimes(1);
  });

  it("links the Releases page when the check failed (RC30-10-3)", () => {
    renderTab(
      info({
        latest_version: null,
        update_available: false,
        can_apply: false,
        notes_html: null,
        release_url: null,
        check_error: "rate limited",
      }),
      actions(),
    );
    expect(screen.getByRole("link", { name: /release page/i })).toHaveAttribute(
      "href",
      "https://github.com/milnet01/mame-curator/releases",
    );
  });

  it.each(["update_no_asset", "update_unverifiable"])(
    "links the release when apply answers %s (RC30-10-3)",
    (code) => {
      renderTab(
        info({ install_kind: "bundle" }),
        actions({ applyErrorCode: code }),
      );
      expect(
        screen.getByRole("link", { name: /release page/i }),
      ).toHaveAttribute("href", "https://example.test/v1.4.0");
    },
  );
});

describe("UpdatesTab review fixes", () => {
  it("offers no switch for the INI check that nothing runs", () => {
    renderTab(info(), actions());
    // getByRole throws on a second switch, whatever its label.
    expect(screen.getByRole("switch")).toHaveAccessibleName(
      strings.settings.updatesLabels.check_on_startup,
    );
  });

  it("strips the background attribute from release notes", async () => {
    renderTab(
      info({
        notes_html:
          '<table background="https://example.test/x.png"><tbody><tr><td background="https://example.test/y.png">cell</td></tr></tbody></table>',
      }),
      actions(),
    );
    await userEvent.click(
      screen.getByRole("button", { name: strings.settings.updates.whatsNew }),
    );
    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveTextContent("cell");
    expect(dialog.querySelector("[background]")).toBeNull();
  });

  it("links the releases page when the release address is not https", () => {
    renderTab(
      info({
        install_kind: "package",
        can_apply: false,
        release_url: "http://example.test/v1.4.0",
      }),
      actions(),
    );
    const link = screen.getByRole("link", {
      name: new RegExp(strings.settings.updates.packageLink),
    });
    expect(link.getAttribute("href")).toMatch(/^https:\/\/github\.com\//);
  });

  it("shows a non-https INI address as text, not a link", () => {
    renderTab(
      info(),
      actions({
        iniPreview: {
          changed_files: [],
          winners_added: [],
          winners_removed: [],
          failed: [["catver.ini", "http://example.test/catver.ini"]],
        },
      }),
    );
    expect(
      screen.getByText("http://example.test/catver.ini", { exact: false }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /catver\.ini/ }),
    ).not.toBeInTheDocument();
  });
});
