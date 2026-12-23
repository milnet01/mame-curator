import { expect, test, type Locator } from "@playwright/test";
import { spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

/**
 * mame-curator-1292 — an imported theme in a real browser, against a real
 * server on a port of its own, so the shared fixture config is never written.
 * local-CI.sh runs frontend/e2e before every push; by hand:
 * `cd frontend && npm run build && npm run e2e`.
 */
const PORT = 8094;
const BASE = `http://127.0.0.1:${PORT}`;
const projectRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);

let root: string;
let server: ChildProcess;

test.beforeEach(async ({ page }) => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), "mame-curator-themes-"));
  for (const folder of ["roms", "copied"])
    fs.mkdirSync(path.join(root, folder));
  fs.copyFileSync(
    path.join(projectRoot, "tests/parser/fixtures/mini.dat.xml"),
    path.join(root, "games.xml"),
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
  server = spawn(
    path.join(projectRoot, ".venv/bin/mame-curator"),
    ["serve", "--config", "config.yaml", "--port", String(PORT)].concat(
      "--no-open-browser",
    ),
    { cwd: root, env: { ...process.env, HOME: root }, stdio: "ignore" },
  );
  for (let i = 0; i < 120; i++) {
    try {
      if ((await fetch(`${BASE}/api/setup/check`)).ok) break;
    } catch {
      // Not listening yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  await page.addInitScript(() => {
    localStorage.setItem("mame-curator:guide-seen:v1", "true");
  });
});

test.afterEach(async () => {
  const stopped = new Promise((resolve) => server.once("exit", resolve));
  server.kill();
  await stopped;
  fs.rmSync(root, { recursive: true, force: true });
});

/** The starter theme with colours changed, as a file to pick. */
async function themeFile(name: string, colors: Record<string, string>) {
  const theme = await (await fetch(`${BASE}/api/themes/starter`)).json();
  Object.assign(theme.colors, colors);
  return {
    name: "theme.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ ...theme, name })),
  };
}

/** A computed colour's darkest and lightest channel, 0 to 255. */
async function channels(target: Locator, property: string) {
  return target.evaluate((element, name) => {
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d")!;
    context.fillStyle = getComputedStyle(element).getPropertyValue(name);
    context.fillRect(0, 0, 1, 1);
    const rgb = [...context.getImageData(0, 0, 1, 1).data].slice(0, 3);
    return { min: Math.min(...rgb), max: Math.max(...rgb) };
  }, property);
}

test("the preview bar stays black on white over an unreadable theme", async ({
  page,
}) => {
  // Every pair but the page's own is one grey on itself.
  const grey: Record<string, string> = {
    background: "#808080",
    foreground: "#ffff00",
  };
  for (const area of ["card", "popover", "primary", "secondary", "accent"]) {
    grey[area] = "#808080";
    grey[`${area}-foreground`] = "#808080";
  }
  await page.addInitScript(() => {
    localStorage.setItem("mame-curator:text-size:v1", "largest");
  });
  await page.goto(`${BASE}/settings?tab=ui`);
  await page
    .locator('input[type="file"]')
    .setInputFiles(await themeFile("Fog", grey));
  const bar = page.getByRole("dialog", { name: 'Trying on "Fog"' });
  await expect(bar).toBeVisible();
  await expect(page.locator("body")).toHaveCSS(
    "background-color",
    "rgb(128, 128, 128)",
  );

  const goBack = bar.getByRole("button", { name: "Go back" });
  await expect(goBack).toBeFocused();
  // Large text or many warnings scroll inside the bar, not its first line.
  await expect(bar.getByRole("heading")).toBeInViewport();
  await expect(goBack).toBeInViewport({ ratio: 1 });
  // The page can scroll clear of the bar, so nothing stays hidden behind it.
  const room = await page
    .getByRole("main")
    .evaluate((main) => parseFloat(getComputedStyle(main).paddingBottom));
  expect(room).toBeCloseTo((await bar.boundingBox())!.height, 0);
  await page.keyboard.press("Shift+Tab");
  const keep = bar.getByRole("button", { name: "Keep this theme" });
  await expect(keep).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(goBack).toBeFocused();

  const light = { min: 230, max: 255 };
  const dark = { min: 0, max: 60 };
  for (const [target, property, range] of [
    [bar, "background-color", light],
    [bar, "color", dark],
    [goBack, "color", dark],
    [goBack, "outline-color", dark],
    [keep, "color", light],
    [keep, "background-color", dark],
  ] as const) {
    const seen = await channels(target, property);
    expect(seen.min, property).toBeGreaterThanOrEqual(range.min);
    expect(seen.max, property).toBeLessThanOrEqual(range.max);
  }

  await page.keyboard.press("Enter");
  await expect(bar).toBeHidden();
  await expect(page.locator("body")).not.toHaveCSS(
    "background-color",
    "rgb(128, 128, 128)",
  );
  await expect(
    page.getByRole("button", { name: "Import a theme" }),
  ).toBeFocused();
  expect(fs.existsSync(path.join(root, "data/themes.json"))).toBe(false);
});

test("a kept theme is still there after a reload, until it is deleted", async ({
  page,
}) => {
  const body = page.locator("body");
  await page.goto(`${BASE}/settings?tab=ui`);
  await page
    .locator('input[type="file"]')
    .setInputFiles(await themeFile("Plum", { background: "#200020" }));
  await page.getByRole("button", { name: "Keep this theme" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();

  await page.reload();
  await expect(body).toHaveCSS("background-color", "rgb(32, 0, 32)");

  // Trying it on again from the menu keeps the focus in the bar.
  await page.getByRole("button", { name: "Plum", exact: true }).click();
  await page.getByRole("menuitemradio", { name: "Plum" }).click();
  await expect(page.getByRole("button", { name: "Go back" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("button", { name: "Plum", exact: true }),
  ).toBeFocused();

  await page.getByRole("button", { name: "Delete theme Plum" }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Delete theme Plum" })
    .click();
  await expect(body).not.toHaveCSS("background-color", "rgb(32, 0, 32)");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});
