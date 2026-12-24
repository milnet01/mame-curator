/**
 * mame-curator-1144 — the guide in a real browser. local-CI.sh runs
 * frontend/e2e before every push; by hand: `cd frontend && npm run build && npm
 * run e2e`.
 *
 * INV-6: a repeat copy adds to the existing playlist. The fixture's ROM
 * folders are empty stubs, so this seeds a zip per winner and an old playlist.
 */
import { expect, test, type Page, type Request } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { keepCompilations, keepLanguages } from "./guideSteps";
import {
  e2eData,
  sourceRoms,
  destRoms,
  playlist,
  SEEN,
  localStorageState,
} from "./guideFixtures";

test.describe("INV-6: a repeat copy", () => {
  test.use({ storageState: localStorageState({}) });

  let seeded: string[] = [];

  test.afterEach(() => {
    for (const name of seeded) {
      fs.rmSync(path.join(sourceRoms, `${name}.zip`), { force: true });
      fs.rmSync(path.join(destRoms, `${name}.zip`), { force: true });
    }
    fs.rmSync(playlist, { force: true });
  });

  test("adds to the existing playlist and keeps its old entry", async ({
    page,
    request,
  }) => {
    const games = await (
      await request.get("/api/games?page=1&page_size=500")
    ).json();
    seeded = games.items.map((g: { short_name: string }) => g.short_name);
    expect(seeded.length).toBeGreaterThan(0);
    fs.mkdirSync(destRoms, { recursive: true });
    for (const name of seeded) {
      fs.writeFileSync(path.join(sourceRoms, `${name}.zip`), name);
    }
    fs.writeFileSync(
      playlist,
      JSON.stringify({
        items: [{ path: "/roms/oldgame.zip", label: "Old Game" }],
      }),
    );

    await page.goto("/");
    await expect(page).toHaveURL(/\/start$/);
    await page
      .getByRole("button", { name: "The best version of every game" })
      .click();
    await keepCompilations(page);
    await keepLanguages(page);
    await page.getByRole("button", { name: "Copy these" }).click();
    await page.getByRole("button", { name: "Yes, copy here" }).click();
    await expect(
      page.getByText("These will be added to your existing game list."),
    ).toBeVisible();
    await page.getByRole("button", { name: "Start copying" }).click();
    await expect(
      page.getByRole("heading", { name: "Your games are copied." }),
    ).toBeVisible({ timeout: 15_000 });

    const items: { path: string }[] = JSON.parse(
      fs.readFileSync(playlist, "utf-8"),
    ).items;
    const paths = items.map((i) => i.path);
    expect(paths.some((p) => p.endsWith("oldgame.zip"))).toBe(true);
    for (const name of seeded) {
      expect(paths.some((p) => p.endsWith(`${name}.zip`))).toBe(true);
    }
  });
});

/** Holds matching requests until the returned function is called. */
async function holdRoute(page: Page, match: (url: URL) => boolean) {
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(
    (url) => match(url),
    async (route) => {
      await held;
      await route.continue().catch(() => {});
    },
  );
  return release;
}

const listFetch = (url: URL) =>
  url.pathname === "/api/games" && url.searchParams.get("page_size") === "500";

const countFetch = (url: URL) =>
  url.pathname === "/api/games" && url.searchParams.get("page_size") === "1";

/** The text of each element that gains focus from now on. */
async function recordFocus(page: Page) {
  await page.evaluate(() => {
    const heard: string[] = [];
    (window as unknown as { heard: string[] }).heard = heard;
    document.addEventListener("focusin", (e) =>
      heard.push((e.target as HTMLElement).textContent ?? ""),
    );
  });
  return () =>
    page.evaluate(() => (window as unknown as { heard: string[] }).heard);
}

test.describe("the guide is honest and audible", () => {
  test.use({ storageState: localStorageState({ [SEEN]: "true" }) });

  test("INV-2: a heading that changes gets a real focus event", async ({
    page,
  }) => {
    const release = await holdRoute(page, countFetch);
    await page.goto("/start");
    await expect(
      page.getByRole("heading", { name: "Which games would you like?" }),
    ).toBeFocused();
    await page
      .getByRole("button", { name: "The best version of every game" })
      .click();
    await keepCompilations(page);
    await keepLanguages(page);
    const counting = page.getByRole("heading", {
      name: "Counting the games…",
    });
    await expect(counting).toBeFocused();
    const heard = await recordFocus(page);

    release();

    const found = page.getByRole("heading", { name: /^This finds/ });
    await expect(found).toBeFocused();
    expect(await heard()).toEqual([await found.textContent()]);
  });

  test("INV-5: Back during the name fetch sticks", async ({ page }) => {
    const release = await holdRoute(page, listFetch);
    await page.goto("/start");
    await page
      .getByRole("button", { name: "The best version of every game" })
      .click();
    await keepCompilations(page);
    await keepLanguages(page);
    // Finished if the reply arrives, failed if Back gave the request up.
    const ended = new Promise<void>((resolve) => {
      const done = (request: Request) => {
        if (listFetch(new URL(request.url()))) resolve();
      };
      page.on("requestfinished", done);
      page.on("requestfailed", done);
    });
    await page.getByRole("button", { name: "Copy these" }).click();
    await page.getByRole("button", { name: "Back" }).click();
    const previous = page.getByRole("heading", {
      name: "Which languages can you read?",
    });
    await expect(previous).toBeFocused();

    release();
    await ended;
    // Time for the page to act on the reply and draw.
    await page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve)),
        ),
    );

    await expect(previous).toBeFocused();
  });

  test("the Check report is heard, and a failed start keeps its place", async ({
    page,
  }) => {
    let finishDryRun = () => {};
    const dryRunHeld = new Promise<void>((resolve) => {
      finishDryRun = resolve;
    });
    await page.route("**/api/copy/dry-run", async (route) => {
      await dryRunHeld;
      await route.fulfill({
        json: {
          counts: {
            selected: 2,
            bios: 3,
            bios_missing_source: 1,
            missing_source: 0,
            already_copied: 0,
            new: 2,
          },
          summary: {
            dest_writable: true,
            free_space_gap_bytes: 1000,
            existing_playlist: false,
          },
        },
      });
    });
    let finishStart = () => {};
    const startHeld = new Promise<void>((resolve) => {
      finishStart = resolve;
    });
    await page.route("**/api/copy/start", async (route) => {
      await startHeld;
      await route.fulfill({
        status: 500,
        json: { code: "boom", detail: "it broke", fields: [] },
      });
    });

    await page.goto("/start");
    await page
      .getByRole("button", { name: "The best version of every game" })
      .click();
    await keepCompilations(page);
    await keepLanguages(page);
    await page.getByRole("button", { name: "Copy these" }).click();
    await page.getByRole("button", { name: "Yes, copy here" }).click();
    await expect(
      page.getByRole("heading", { name: "Checking your folders…" }),
    ).toBeFocused();
    // The step's own region, not the shell's loading announcer.
    const report = page.getByTestId("guide-step").getByRole("status");
    await expect(report).toBeEmpty();
    const heard = await recordFocus(page);

    finishDryRun();

    await expect(
      page.getByRole("heading", { name: "Ready to copy?" }),
    ).toBeFocused();
    expect(await heard()).toEqual(["Ready to copy?"]);
    await expect(report).toContainText("2 BIOS files these games need will");
    await expect(report).toContainText(
      "1 BIOS file these games need is not in your ROM folder",
    );

    const start = page.getByRole("button", { name: "Start copying" });
    await start.focus();
    await page.keyboard.press("Enter");
    await expect(start).toBeDisabled();
    await expect(report).toContainText("Starting the copy…");
    await expect(page.getByRole("button", { name: "Back" })).toHaveCount(0);

    finishStart();

    await expect(page.getByRole("alert")).toContainText("it broke");
    await expect(start).toBeEnabled();
    await expect(start).toBeFocused();
    await expect(page.getByRole("button", { name: "Back" })).toBeVisible();
  });
});

test.describe("mame-curator-1216: Hide compilations?", () => {
  test.use({ storageState: localStorageState({ [SEEN]: "true" }) });

  const fixtureConfig = path.resolve(e2eData, "../config.yaml");
  let original = "";

  test.beforeEach(() => {
    original = fs.readFileSync(fixtureConfig, "utf-8");
  });

  // The answer is saved to the served config, so put the server and the
  // file back as they were.
  test.afterEach(async ({ request }) => {
    const config = await (await request.get("/api/config")).json();
    const restored = await request.patch("/api/config", {
      data: { filters: { ...config.filters, drop_multigame: false } },
    });
    expect(restored.ok()).toBe(true);
    fs.writeFileSync(fixtureConfig, original);
  });

  test("the answer is saved, and the guide counts on", async ({
    page,
    request,
  }) => {
    await page.goto("/start");
    await page
      .getByRole("button", { name: "The best version of every game" })
      .click();
    await expect(
      page.getByRole("heading", { name: "Hide compilations?" }),
    ).toBeFocused();
    await expect(page.getByText("Step 2 of 7")).toBeVisible();
    await expect(
      page.getByRole("button", { name: /^No, keep them/ }),
    ).toContainText("In use now");

    await page.getByRole("button", { name: /^Yes, hide them/ }).click();
    await keepLanguages(page);

    await expect(
      page.getByRole("heading", { name: /^This finds/ }),
    ).toBeFocused();
    await expect(page.getByText("Step 4 of 7")).toBeVisible();
    const config = await (await request.get("/api/config")).json();
    expect(config.filters.drop_multigame).toBe(true);
  });
});

test.describe("mame-curator-1217: Which languages can you read?", () => {
  test.use({ storageState: localStorageState({ [SEEN]: "true" }) });

  const fixtureConfig = path.resolve(e2eData, "../config.yaml");
  let original = "";

  // The fixture has no languages.ini, so the list is empty; a kept language
  // is set first, so "Keep every language" has something to save.
  test.beforeEach(async ({ request }) => {
    original = fs.readFileSync(fixtureConfig, "utf-8");
    const config = await (await request.get("/api/config")).json();
    await request.patch("/api/config", {
      data: { filters: { ...config.filters, keep_languages: ["English"] } },
    });
  });

  test.afterEach(async ({ request }) => {
    const config = await (await request.get("/api/config")).json();
    const restored = await request.patch("/api/config", {
      data: { filters: { ...config.filters, keep_languages: [] } },
    });
    expect(restored.ok()).toBe(true);
    fs.writeFileSync(fixtureConfig, original);
  });

  test("Keep every language is saved, and the guide counts on", async ({
    page,
    request,
  }) => {
    await page.goto("/start");
    await page
      .getByRole("button", { name: "The best version of every game" })
      .click();
    await keepCompilations(page);
    await expect(
      page.getByRole("heading", { name: "Which languages can you read?" }),
    ).toBeFocused();
    await expect(page.getByText("Step 3 of 7")).toBeVisible();
    await expect(
      page.getByText("No languages are listed, so every language is kept."),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: /^Keep every language/ }),
    ).not.toContainText("In use now");

    await keepLanguages(page);

    await expect(
      page.getByRole("heading", { name: /^This finds/ }),
    ).toBeFocused();
    await expect(page.getByText("Step 4 of 7")).toBeVisible();
    const config = await (await request.get("/api/config")).json();
    expect(config.filters.keep_languages).toEqual([]);
  });
});
