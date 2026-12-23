import { expect, test } from "@playwright/test";

/**
 * A Help page looks like a page: headings, lists, and no text cut off, at the
 * largest text size too. The unit tests load no CSS, so only a browser sees it.
 */
test("a Help page has headings and lists, and fits a narrow window", async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem("mame-curator:text-size:v1", "largest");
  });
  await page.setViewportSize({ width: 800, height: 600 });
  await page.goto("/help?topic=06-themes");

  const body = page.getByRole("article");
  const heading = body.getByRole("heading", { name: "Making your own" });
  await expect(heading).toHaveCSS("font-size", "40px");
  await expect(body.getByRole("paragraph").first()).toHaveCSS(
    "font-size",
    "32px",
  );
  await expect(body.locator("ol").first()).toHaveCSS(
    "list-style-type",
    "decimal",
  );
  await expect(body.locator("ul").first()).toHaveCSS("list-style-type", "disc");

  const cutOff = await body.evaluate(
    (element) =>
      [...element.querySelectorAll("*")].filter(
        (child) => child.getBoundingClientRect().right > window.innerWidth,
      ).length,
  );
  expect(cutOff).toBe(0);
});
