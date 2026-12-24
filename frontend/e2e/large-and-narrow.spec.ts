/**
 * INV-10: at the largest text size, nothing scrolls sideways and no card
 * title is cut off by its row. The same holds in a window 320px wide.
 */
import { expect, test, type Page } from "@playwright/test";
import { SEEN, VIEW, SIZE, localStorageState } from "./guideFixtures";

async function expectNoSidewaysScroll(page: Page, selector: string) {
  const [scrollWidth, clientWidth] = await page
    .locator(selector)
    .first()
    .evaluate((el) => [el.scrollWidth, el.clientWidth]);
  expect(scrollWidth, `${selector} scrolls sideways`).toBeLessThanOrEqual(
    clientWidth,
  );
}

async function rowHeight(page: Page) {
  const row = page.locator('[data-testid="library-grid"] [role="row"]').first();
  await expect(row).toBeVisible();
  return row.evaluate((el) => el.getBoundingClientRect().height);
}

/** Every visible card's text must end inside the card's own row. */
async function expectTitlesInsideRows(page: Page) {
  const { read, cut } = await page
    .locator('[data-testid="library-grid"] [role="gridcell"]')
    .evaluateAll((cells) => {
      let read = 0;
      const cut = cells.flatMap((cell) => {
        const row = cell.closest('[role="row"]')!.getBoundingClientRect();
        const texts = [...cell.querySelectorAll("h3, h4, p, span")].filter(
          (el) => (el.textContent ?? "").trim() !== "",
        );
        read += texts.length;
        return texts
          .filter((el) => el.getBoundingClientRect().bottom > row.bottom + 0.5)
          .map((el) => el.textContent);
      });
      return { read, cut };
    });
  expect(read, "card texts looked at").toBeGreaterThan(0);
  expect(cut, "text cut off by its row").toEqual([]);
}

for (const view of ["simple", "full"] as const) {
  test.describe(`INV-10: the ${view} Library at the largest size`, () => {
    test.use({
      viewport: { width: 1280, height: 800 },
      storageState: localStorageState({
        [SEEN]: "true",
        [VIEW]: view,
        [SIZE]: "largest",
      }),
    });

    test("scrolls one way only, and rows hold their titles", async ({
      page,
    }) => {
      await page.goto("/");
      await expect(page.getByTestId("library-grid")).toBeVisible();
      const atLargest = await rowHeight(page);

      await expectNoSidewaysScroll(page, "#main");
      await expectNoSidewaysScroll(page, "header");
      await expectNoSidewaysScroll(page, '[data-testid="library-grid"]');
      await expectTitlesInsideRows(page);

      await page.getByLabel("Text size").selectOption("normal");
      await expect.poll(() => rowHeight(page)).toBeCloseTo(atLargest / 2, 0);
    });
  });
}

test.describe("mame-curator-1305: a dialog in a small window", () => {
  test.use({
    viewport: { width: 640, height: 360 },
    storageState: localStorageState({
      [SEEN]: "true",
      [SIZE]: "largest",
      "mame-curator:cart:v1": JSON.stringify([{ shortName: "pacman" }]),
    }),
  });

  test("scrolls, so its last button can be reached", async ({ page }) => {
    await page.route("**/api/copy/dry-run", (route) =>
      route.fulfill({ json: { counts: { new: 1 }, summary: {} } }),
    );
    await page.goto("/");
    await page.getByRole("button", { name: "Dry-run" }).click();
    const preview = page.getByRole("dialog", { name: /dry-run preview/i });
    await expect(preview).toBeVisible();
    const copy = preview.getByRole("button", { name: "Copy", exact: true });
    await copy.scrollIntoViewIfNeeded();
    await expect(copy).toBeInViewport({ ratio: 1 });
  });
});

test.describe("INV-10: the guide at the largest size", () => {
  test.use({
    viewport: { width: 1280, height: 800 },
    storageState: localStorageState({ [SEEN]: "true", [SIZE]: "largest" }),
  });

  test("scrolls one way only", async ({ page }) => {
    await page.goto("/start");
    await expect(page.getByTestId("guide-step")).toBeVisible();
    await expectNoSidewaysScroll(page, "#main");
    await expectNoSidewaysScroll(page, "header");
    await page.getByRole("button", { name: "A ready-made group" }).click();
    await expect(
      page.getByRole("heading", { name: "Which group?" }),
    ).toBeFocused();
    await expectNoSidewaysScroll(page, "#main");
  });
});

test.describe("mame-curator-1210: at 320px, about 400% zoom", () => {
  test.use({
    viewport: { width: 320, height: 400 },
    storageState: localStorageState({ [SEEN]: "true", [VIEW]: "simple" }),
  });

  test("the page scrolls down as a whole, never sideways", async ({ page }) => {
    for (const route of ["/start", "/"]) {
      await page.goto(route);
      await expect(page.locator("#main")).not.toBeEmpty();
      const mainScrolls = await page
        .locator("#main")
        .evaluate((el) => getComputedStyle(el).overflowY);
      expect(mainScrolls, `${route}: <main> scrolls on its own`).toBe(
        "visible",
      );
    }
    // The Library's own check is mame-curator-1213's, below.
    await page.goto("/start");
    await expect(page.getByTestId("guide-step")).toBeVisible();
    await expectNoSidewaysScroll(page, "html");
    await expect(
      page.getByRole("button", { name: "Go to a page or help topic" }),
    ).toBeVisible();

    // The Library is one window tall, so its game list has room to fill.
    await page.goto("/");
    const grid = page.getByTestId("library-grid");
    await expect(grid).toBeVisible();
    const height = await grid.evaluate((el) => el.clientHeight);
    expect(height).toBeGreaterThanOrEqual(400 * 0.6 - 1);
  });
});

test.describe("mame-curator-1213: the Library at 320px", () => {
  test.use({
    viewport: { width: 320, height: 400 },
    storageState: localStorageState({
      [SEEN]: "true",
      [VIEW]: "simple",
      // A game in the cart, so the cart bar shows its longest words.
      "mame-curator:cart:v1": JSON.stringify([{ shortName: "pacman" }]),
    }),
  });

  test("the search box and the cart bar fit the window", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByTestId("simple-library-bar")).toBeVisible();
    await expect(page.getByTestId("library-grid")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Copy", exact: true }),
    ).toBeVisible();
    await expectNoSidewaysScroll(page, "html");
  });
});

test.describe("mame-curator-1218: the full Library at 320px", () => {
  test.use({
    viewport: { width: 320, height: 400 },
    storageState: localStorageState({ [SEEN]: "true", [VIEW]: "full" }),
  });

  test("the top bar fits the window, with every control on it", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.getByTestId("library-grid")).toBeVisible();
    const fewer = page.getByRole("button", { name: "Fewer options" });
    const header = page.locator("header", { has: fewer });
    await expect(fewer).toBeVisible();
    await expect(page.getByTestId("library-walkthrough-toggle")).toBeVisible();
    const box = await header.boundingBox();
    expect(box, "the top bar is on the page").not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(320);
    await expectNoSidewaysScroll(page, "html");

    // Stacked, not squeezed: the page scrolls down to the end of the
    // filters, and the game list keeps room to show games.
    const lastFilter = page.getByRole("button", { name: "Save as session" });
    await lastFilter.scrollIntoViewIfNeeded();
    await expect(lastFilter).toBeInViewport();
    const grid = page.getByTestId("library-grid");
    await grid.scrollIntoViewIfNeeded();
    const height = await grid.evaluate((el) => el.clientHeight);
    expect(height).toBeGreaterThanOrEqual(400 * 0.6 - 1);
    const firstGame = grid.getByRole("button", { name: /Pac-Man/ }).first();
    await firstGame.scrollIntoViewIfNeeded();
    await expect(firstGame).toBeInViewport();
  });

  test("mame-curator-1223: only the game list scrolls inside the page, and it fits the window", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.getByTestId("library-grid")).toBeVisible();
    // Every box below <html> that scrolls up and down on its own.
    const scrollers = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>("body *")]
        .filter((el) => {
          const y = getComputedStyle(el).overflowY;
          return (
            (y === "auto" || y === "scroll") &&
            el.scrollHeight > el.clientHeight + 1
          );
        })
        .map((el) => ({
          what:
            el.dataset.testid ??
            `${el.tagName.toLowerCase()}.${el.className}`.slice(0, 80),
          height: el.clientHeight,
        })),
    );
    expect(scrollers.map((s) => s.what)).toEqual(["library-grid"]);
    expect(scrollers[0].height).toBeLessThanOrEqual(400);
  });
});
