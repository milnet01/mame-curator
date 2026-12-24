import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";

/**
 * mame-curator-1296 — axe-core's WCAG A and AA rules, on every main page.
 * local-CI.sh runs frontend/e2e before every push; by hand: `cd frontend && npm
 * run build && npm run e2e`.
 *
 * Only colour differs between the themes, so the dark theme gets every rule
 * and each other theme gets the contrast rule.
 */
const WCAG_A_AND_AA = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
const OTHER_THEMES = ["light", "double_dragon", "pacman", "sf2", "neogeo"];

const SESSION = {
  include_genres: ["Maze"],
  include_publishers: ["Namco"],
  include_developers: [],
  include_year_range: [1980, 1989],
};

/**
 * These buttons hold a title and more words about it. The title is the label
 * and names them, and a tile's other words are its description. Axe wants
 * every word inside to be in the name, which would read all of it out each time.
 */
const NAMED_BY_TITLE =
  /aria-labelledby="gamecard-title-|aria-describedby="tile-/;

/** Saved sessions and one finished copy, so those pages have rows to check. */
async function fillThePages(page: Page) {
  await page.route("**/api/sessions", (route) =>
    route.fulfill({
      json: { active: "mazes", sessions: { mazes: SESSION, others: SESSION } },
    }),
  );
  await page.route("**/api/activity*", (route) =>
    route.fulfill({
      json: {
        items: [
          {
            timestamp: "2026-12-01T10:00:00Z",
            event_type: "copy_finished",
            summary: "Copied 2 games",
          },
        ],
        page: 1,
        page_size: 50,
        total: 60,
      },
    }),
  );
}

/** The app as a new user meets it: no game list loaded yet. */
async function startInSetup(page: Page) {
  await page.route("**/api/setup/check", async (route) => {
    const answer = await route.fetch();
    await route.fulfill({
      json: { ...(await answer.json()), setup_required: true },
    });
  });
}

async function expectNoViolations(page: Page, theme: string, scan: AxeBuilder) {
  const { violations, passes } = await scan.analyze();
  // An empty page would pass too.
  expect(passes.length, `axe checked nothing in ${theme}`).toBeGreaterThan(0);
  const found = violations.flatMap((rule) =>
    rule.nodes
      .filter(
        (node) =>
          rule.id !== "label-content-name-mismatch" ||
          !NAMED_BY_TITLE.test(node.html),
      )
      .map(
        (node) =>
          `${theme}: ${rule.id} at ${node.target.join(" ")}\n${node.failureSummary}`,
      ),
  );
  expect(found, found.join("\n\n")).toEqual([]);
}

const heading = (name: string) => (page: Page) =>
  page.getByRole("heading", { name, exact: true });

const PAGES: {
  name: string;
  path: string;
  /** Shown once the page has loaded what it draws. */
  ready: (page: Page) => Locator;
  prepare?: (page: Page) => Promise<void>;
}[] = [
  {
    name: "the Library",
    path: "/",
    ready: (page) => page.getByRole("gridcell").first(),
  },
  {
    name: "Sessions",
    path: "/sessions",
    ready: (page) => page.getByRole("button", { name: "Activate others" }),
  },
  {
    name: "Activity",
    path: "/activity",
    ready: (page) => page.getByText("Copied 2 games"),
  },
  { name: "Stats", path: "/stats", ready: heading("Stats") },
  { name: "Settings", path: "/settings", ready: heading("Settings") },
  {
    name: "Help",
    path: "/help?topic=01-getting-started",
    ready: (page) => page.getByRole("article").getByRole("paragraph").first(),
  },
  {
    name: "the guide",
    path: "/start",
    ready: heading("Which games would you like?"),
  },
  {
    name: "first-time setup",
    path: "/start",
    ready: heading("Where are your MAME games?"),
    prepare: startInSetup,
  },
];

for (const { name, path, ready, prepare } of PAGES) {
  test(`${name} breaks no WCAG A or AA rule, in any theme`, async ({
    page,
  }) => {
    // One page load and six scans, on a machine that may be busy.
    test.setTimeout(120_000);
    await fillThePages(page);
    await prepare?.(page);
    await page.goto(path);
    await expect(ready(page)).toBeVisible();
    // A colour still fading in would be measured halfway.
    await page.addStyleTag({
      content: "* { transition: none !important; animation: none !important; }",
    });

    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expectNoViolations(
      page,
      "dark",
      new AxeBuilder({ page }).withTags(WCAG_A_AND_AA),
    );
    for (const theme of OTHER_THEMES) {
      await page.evaluate((id) => {
        document.documentElement.dataset.theme = id;
      }, theme);
      await expectNoViolations(
        page,
        theme,
        new AxeBuilder({ page }).withRules(["color-contrast"]),
      );
    }
  });
}
