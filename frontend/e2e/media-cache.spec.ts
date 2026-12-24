import { expect, test } from "@playwright/test";
import { spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { freePort, serverUp, stopServer } from "./ownServer";

/**
 * mame-curator-1260 — clearing the downloaded pictures, in a real browser,
 * against a real server and real files. Its own server, so the shared fixture
 * config is never written.
 */
let BASE: string;
const projectRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);
const HASH = "ab".repeat(32);

let root: string;
let server: ChildProcess;

test.beforeEach(async ({ page }) => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), "mame-curator-cache-"));
  for (const folder of ["roms", "copied", "cache"])
    fs.mkdirSync(path.join(root, folder));
  fs.copyFileSync(
    path.join(projectRoot, "tests/parser/fixtures/mini.dat.xml"),
    path.join(root, "games.xml"),
  );
  fs.writeFileSync(path.join(root, "cache", `${HASH}.png`), "x".repeat(2000));
  fs.writeFileSync(path.join(root, "cache", "my-holiday.png"), "mine");
  fs.writeFileSync(
    path.join(root, "config.yaml"),
    [
      "paths:",
      `  source_roms: ${path.join(root, "roms")}`,
      `  source_dat: ${path.join(root, "games.xml")}`,
      `  dest_roms: ${path.join(root, "copied")}`,
      `  retroarch_playlist: ${path.join(root, "copied/mame.lpl")}`,
      "media:",
      `  cache_dir: ${path.join(root, "cache")}`,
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

test("downloaded pictures are deleted after asking, and the user's own file stays", async ({
  page,
}) => {
  // A small window at the largest text, where a long button would overflow.
  await page.setViewportSize({ width: 480, height: 700 });
  await page.goto(`${BASE}/settings?tab=media`);
  const section = page.getByRole("region", { name: "Downloaded pictures" });
  await expect(section).toContainText("1 downloaded file takes up 1 MB.");
  const button = section.getByRole("button", {
    name: "Delete downloaded pictures",
  });
  await button.scrollIntoViewIfNeeded();
  const fits = async (box: { x: number; width: number } | null) => {
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(480);
  };
  await fits(await button.boundingBox());
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
    "the tab row must wrap, not widen the page",
  ).toBeLessThanOrEqual(480);

  await button.click();
  const prompt = page.getByRole("alertdialog");
  await expect(prompt).toContainText(path.join(root, "cache"));
  await fits(await prompt.boundingBox());
  await prompt
    .getByRole("button", { name: "Delete 1 downloaded file" })
    .click();

  await expect(section).toContainText(
    "Deleted 1 downloaded file, 1 MB in all.",
  );
  await expect(
    section.getByRole("heading", { name: "Downloaded pictures" }),
  ).toBeFocused();
  expect(fs.readdirSync(path.join(root, "cache"))).toEqual(["my-holiday.png"]);
});
