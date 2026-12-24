import { expect, test, type Page } from "@playwright/test";
import { spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { freePort, serverUp, stopServer } from "./ownServer";

/**
 * mame-curator-1261 — the setup questions run again from Settings, in a real
 * browser, against a real server that writes its own config file.
 */
let BASE: string;
const projectRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);

let root: string;
let server: ChildProcess;

test.beforeEach(async ({ page }) => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), "mame-curator-again-"));
  for (const folder of ["roms", "copied"])
    fs.mkdirSync(path.join(root, folder));
  const list = fs.readFileSync(
    path.join(projectRoot, "tests/parser/fixtures/mini.dat.xml"),
    "utf-8",
  );
  fs.writeFileSync(path.join(root, "games.xml"), list);
  // The same list with one game renamed, so a page can show which is loaded.
  fs.writeFileSync(
    path.join(root, "newer.xml"),
    list.replace("Pac-Man (Midway)", "Puck Man (newer list)"),
  );
  fs.writeFileSync(
    path.join(root, "config.yaml"),
    [
      "paths:",
      `  source_roms: ${path.join(root, "roms")}`,
      `  source_dat: ${path.join(root, "games.xml")}`,
      `  dest_roms: ${path.join(root, "copied")}`,
      `  retroarch_playlist: ${path.join(root, "copied/mame.lpl")}`,
      "media:",
      `  cache_dir: ${path.join(root, "media")}`,
      `  snaps_dir: ${path.join(root, "snaps")}`,
      "  sources: []",
      "updates:",
      "  check_on_startup: false",
      "  ini_check_on_startup: false",
      "",
    ].join("\n"),
  );
  const port = await freePort();
  BASE = `http://127.0.0.1:${port}`;
  server = spawn(
    path.join(projectRoot, ".venv/bin/mame-curator"),
    ["serve", "--config", "config.yaml", "--port", String(port)].concat(
      "--no-open-browser",
    ),
    { cwd: root, env: { ...process.env, HOME: root }, stdio: "ignore" },
  );
  await serverUp(server, BASE);
  await page.addInitScript(() => {
    localStorage.setItem("mame-curator:guide-seen:v1", "true");
    localStorage.setItem("mame-curator:text-size:v1", "largest");
  });
});

test.afterEach(async () => {
  await stopServer(server);
  fs.rmSync(root, { recursive: true, force: true });
});

const heading = (page: Page, name: string) =>
  page.getByRole("heading", { name, exact: true });

/** The question's buttons and links stay inside a small window. */
async function expectActionsFit(page: Page, width: number) {
  const actions = page.getByTestId("guide-step").locator("button, a");
  for (const action of await actions.all()) {
    const box = await action.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(width);
  }
}

test("the setup questions run again: leaving saves nothing, finishing loads the new list", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 480, height: 800 });
  const configFile = path.join(root, "config.yaml");
  const before = fs.readFileSync(configFile, "utf-8");
  const open = page.getByRole("link", {
    name: "Answer the setup questions again",
  });

  // Keep the first answer, then leave: nothing was saved.
  await page.goto(`${BASE}/settings`);
  await open.click();
  await expect(heading(page, "Use this folder for your games?")).toBeFocused();
  await expect(page.getByText(path.join(root, "roms"))).toBeVisible();
  await expectActionsFit(page, 480);
  await page.getByRole("button", { name: "Yes, use this folder" }).click();
  await expect(heading(page, "Use this game list?")).toBeFocused();
  await page.getByRole("link", { name: "Back to Settings" }).click();
  await expect(heading(page, "Settings")).toBeVisible();
  expect(fs.readFileSync(configFile, "utf-8")).toBe(before);

  // Again, choosing another list and keeping the rest.
  await open.click();
  await page.getByRole("button", { name: "Yes, use this folder" }).click();
  await page.getByRole("button", { name: "Choose another file" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /^newer\.xml/ })
    .click();
  await expect(page.getByText(path.join(root, "newer.xml"))).toBeVisible();
  await page.getByRole("button", { name: "Yes, use this file" }).click();
  await expect(heading(page, "Copy games to this folder?")).toBeFocused();
  await expectActionsFit(page, 480);
  await page.getByRole("button", { name: "Yes, finish setup" }).click();
  await expect(heading(page, "Your answers are saved.")).toBeFocused();
  expect(fs.readFileSync(configFile, "utf-8")).toContain("newer.xml");

  // The new list's games are there with no restart.
  await page.goto(`${BASE}/`);
  await expect(page.getByText(/Puck Man/).first()).toBeVisible();
});
