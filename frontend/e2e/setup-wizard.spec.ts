import { expect, test, type Page } from "@playwright/test";
import { spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { keepCompilations, keepLanguages } from "./guideSteps";
import { freePort, serverUp, stopServer } from "./ownServer";

/**
 * mame-curator-1145 INV-10, INV-12, INV-14 — a brand-new user, in a real
 * browser, against a real server. local-CI.sh runs frontend/e2e before every
 * push; by hand: `cd frontend && npm run build && npm run e2e`.
 *
 * This starts its own server, with an empty home and no config, so the server
 * writes its own starter config exactly as on a first run. It has its own
 * port, so its own origin, so the browser holds none of the guide's keys.
 */
let BASE: string;
const projectRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);
const dat = path.join(projectRoot, "tests/parser/fixtures/mini.dat.xml");

const REFUSED =
  "That file could not be read as a game list. Please choose another.";

let root: string;
let server: ChildProcess;

test.beforeAll(async () => {
  // Not named after the app: the picker shows this folder as a drive, and a
  // check below finds no button naming the app's own folders.
  root = fs.mkdtempSync(path.join(os.tmpdir(), "wizard-run-"));
  const home = path.join(root, "home");
  fs.mkdirSync(path.join(home, "copied"), { recursive: true });
  // Outside the home folder, so reaching them walks the picker's grant.
  fs.mkdirSync(path.join(root, "games"));
  fs.mkdirSync(path.join(root, "lists"));
  fs.copyFileSync(dat, path.join(root, "lists", "mini.dat.xml"));
  fs.writeFileSync(path.join(root, "lists", "notes.xml"), "<not a game list");

  const port = await freePort();
  BASE = `http://127.0.0.1:${port}`;
  server = spawn(
    path.join(projectRoot, ".venv/bin/mame-curator"),
    ["serve", "--port", String(port), "--no-open-browser"],
    {
      cwd: root,
      env: {
        ...process.env,
        HOME: home,
        XDG_CONFIG_HOME: path.join(home, ".config"),
        XDG_DATA_HOME: path.join(home, ".local/share"),
      },
      stdio: "ignore",
    },
  );
  await serverUp(server, BASE);
});

test.afterAll(async () => {
  await stopServer(server);
  fs.rmSync(root, { recursive: true, force: true });
});

const heading = (page: Page, name: string) =>
  page.getByRole("heading", { name, exact: true });

async function expectFocusedHeading(page: Page, name: string) {
  await expect(heading(page, name)).toBeVisible();
  await expect(heading(page, name)).toBeFocused();
}

/** Opens each folder on `route` in turn, from the picker's current folder. */
async function openFolders(page: Page, route: string[]) {
  const dialog = page.getByRole("dialog");
  for (const name of route) {
    const row = dialog.getByRole("button", {
      name: `${name} folder`,
      exact: true,
    });
    // A busy /tmp has more folders than the picker draws at once, so scroll.
    await expect(async () => {
      await dialog
        .getByTestId("fs-entries")
        .evaluate((el) => el.scrollBy(0, el.clientHeight));
      expect(await row.count()).toBeGreaterThan(0);
    }).toPass({ intervals: [20], timeout: 60_000 });
    await row.click();
  }
}

test("a new user reaches a Library with games, in three questions", async ({
  page,
}) => {
  test.setTimeout(120_000);
  // The starter config checks for updates, which would ask GitHub.
  await page.route("**/api/updates/check*", (route) =>
    route.fulfill({ json: {} }),
  );
  // mame-curator-1170: the picker lists mounted drives, which a temporary
  // folder is not, so this run's folder stands in for the games drive.
  await page.route("**/api/fs/roots", (route) =>
    route.fulfill({ json: { roots: [root] } }),
  );

  // Every alert the page ever shows, however briefly: a screen reader can speak
  // one that never reaches a frame.
  await page.addInitScript(() => {
    const seen: string[] = [];
    (window as unknown as { alertsSeen: string[] }).alertsSeen = seen;
    const known = new Set<Element>();
    new MutationObserver(() => {
      document.querySelectorAll('[role="alert"]').forEach((el) => {
        if (known.has(el)) return;
        known.add(el);
        seen.push(el.textContent ?? "");
      });
    }).observe(document, { childList: true, subtree: true });
  });
  // A slow computer: at this speed, before the wizard checked the cached setup
  // answer, its failure alert reached the page on some runs after a good save,
  // gone within two frames. At full speed it never did.
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 6 });
  await page.goto(`${BASE}/`);
  await expect(page).toHaveURL(/\/start$/);
  await expectFocusedHeading(page, "Where are your MAME games?");
  await expect(page.getByText("Step 1 of 3")).toBeVisible();
  await expect(
    heading(page, "Where are your MAME games?"),
  ).toHaveAccessibleDescription("Step 1 of 3");

  // Step 1: the games are outside home, so the picker asks, then stays open.
  await page.getByRole("button", { name: "Choose a folder" }).click();
  const dialog = page.getByRole("dialog");
  // INV-12: the whole picker fits the window, and shows only what a new user
  // needs: not the app's own folders, and not hidden ones.
  await expect(
    dialog.getByRole("heading", { name: "Choose a folder" }),
  ).toBeInViewport();
  await expect(
    dialog.getByRole("button", { name: "Use this folder" }),
  ).toBeInViewport();
  await expect(dialog.getByRole("button", { name: "Cancel" })).toBeInViewport();
  // The folders are listed, so what is missing below is left out on purpose.
  await expect(
    dialog.getByRole("button", { name: "copied folder" }),
  ).toBeVisible();
  await expect(
    dialog.getByRole("button", { name: /mame-curator/ }),
  ).toHaveCount(0);
  await expect(
    dialog.getByRole("button", { name: ".config folder" }),
  ).toHaveCount(0);
  await dialog.getByRole("button", { name: root, exact: true }).click();
  await page.getByRole("button", { name: `Allow ${root}` }).click();
  await expect(dialog.getByText("Choose a folder")).toBeVisible();
  await openFolders(page, ["games"]);
  await dialog.getByRole("button", { name: "Use this folder" }).click();
  await expectFocusedHeading(page, "Use this folder for your games?");
  await expect(
    page.getByRole("status").filter({ hasText: path.join(root, "games") }),
  ).toBeVisible();

  // A second choice keeps the heading, and focus still comes back to it.
  await page.getByRole("button", { name: "Choose another folder" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Use this folder" })
    .click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expectFocusedHeading(page, "Use this folder for your games?");

  // Cancelling keeps the choice, and focus goes back to the button that
  // opened the picker (mame-curator-1206).
  await page.getByRole("button", { name: "Choose another folder" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Cancel" })
    .click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(
    page.getByRole("button", { name: "Choose another folder" }),
  ).toBeFocused();

  // Step 2: first a file that is not a game list, refused on this step
  // (mame-curator-1208). The picker opens in the games folder.
  await page.getByRole("button", { name: "Yes, use this folder" }).click();
  await expectFocusedHeading(page, "Where is your game list?");
  await page.getByRole("button", { name: "Choose a file" }).click();
  await expect(page.getByRole("dialog").getByRole("status")).toHaveText(
    path.join(root, "games"),
  );
  await page
    .getByRole("dialog")
    .getByRole("button", { name: root, exact: true })
    .click();
  await openFolders(page, ["lists"]);
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "notes.xml" })
    .click();
  await expectFocusedHeading(page, "Where is your game list?");
  await expect(page.getByRole("alert")).toHaveText(REFUSED);

  // Nothing was taken, so the picker opens in the games folder again.
  await page.getByRole("button", { name: "Choose a file" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: root, exact: true })
    .click();
  await openFolders(page, ["lists"]);
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "mini.dat.xml" })
    .click();
  await expectFocusedHeading(page, "Use this game list?");
  await page.getByRole("button", { name: "Yes, use this file" }).click();

  // Step 3: the games load with no restart, and the guide begins.
  await expectFocusedHeading(page, "Where should copied games go?");
  await page.getByRole("button", { name: "Choose a folder" }).click();
  await openFolders(page, ["copied"]);
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Use this folder" })
    .click();
  await expectFocusedHeading(page, "Copy games to this folder?");
  await page.getByRole("button", { name: "Yes, finish setup" }).click();
  await expectFocusedHeading(page, "Which games would you like?");
  const alertsSeen = await page.evaluate(
    () => (window as unknown as { alertsSeen: string[] }).alertsSeen,
  );
  // The refusal above shows the recorder works.
  expect(alertsSeen).toContain(REFUSED);
  expect(alertsSeen).not.toContain("That could not be loaded.");

  // The guide finds games, and the Library shows them.
  await page
    .getByRole("button", { name: "The best version of every game" })
    .click();
  await keepCompilations(page);
  await keepLanguages(page);
  await expect(
    page.getByRole("heading", { name: /^This finds \d/ }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Look around on my own" }).click();
  await expect(page).toHaveURL(`${BASE}/`);
  await expect(
    page
      .getByTestId("library-grid")
      .getByText(/Pac-Man/)
      .first(),
  ).toBeVisible();

  // The same four keys `mame-curator setup` writes.
  const reply = await (await fetch(`${BASE}/api/config`)).json();
  expect(reply.paths).toMatchObject({
    source_roms: path.join(root, "games"),
    source_dat: path.join(root, "lists", "mini.dat.xml"),
    dest_roms: path.join(root, "home", "copied"),
    retroarch_playlist: path.join(root, "home", "copied", "mame.lpl"),
  });
});
