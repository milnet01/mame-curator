/**
 * mame-curator-1292 INV-1 and INV-2 — colours follow the app's theme.
 *
 * Tailwind's own `dark:` follows the computer's light or dark setting, so a
 * light theme on a computer set to dark got the dark styles. The red button
 * ignored its theme's text colour and faded its fill. jsdom draws no colours,
 * so these compile and read the stylesheet. Class names are put together from
 * parts so Tailwind's source scan does not add them to the app's CSS.
 */
import { compile } from "tailwindcss";
import { describe, expect, it } from "vitest";
import { buttonVariants } from "@/components/ui/button";
import { contrastIn, source, THEMES } from "@/test/themeColours";

/** The CSS Tailwind makes for one `dark:` class under index.css's variant. */
async function compiledDarkStyle(): Promise<string> {
  const variant = /@custom-variant\s+dark\s[^;]*;/.exec(source)?.[0] ?? "";
  const compiler = await compile(`${variant}\n@tailwind utilities;`);
  return compiler.build([["dark", "underline"].join(":")]);
}

describe("dark styles (mame-curator-1292 INV-1)", () => {
  it("depend on data-theme, never on the computer's setting", async () => {
    const compiled = await compiledDarkStyle();
    expect(compiled).toContain('[data-theme="light"]');
    expect(compiled).not.toContain("prefers-color-scheme");
  });

  it("reach every dark theme and nothing inside a light part", () => {
    const selector = /@custom-variant\s+dark\s+\(&(.*)\);/.exec(source)?.[1];
    const page = document.implementation.createHTMLDocument();
    page.body.innerHTML = '<p></p><div data-theme="light"><b></b></div>';
    const reached = (theme: string | null, tag: string) => {
      if (theme === null) page.documentElement.removeAttribute("data-theme");
      else page.documentElement.setAttribute("data-theme", theme);
      return page.querySelector(tag)?.matches(`*${selector}`);
    };
    expect(reached(null, "p")).toBe(true);
    expect(reached("neogeo", "p")).toBe(true);
    expect(reached("neogeo", "b")).toBe(false);
    expect(reached("light", "p")).toBe(false);
  });
});

describe("outline and ghost buttons under the pointer", () => {
  it("keep the theme's own hover fill, which its hover text is made for", () => {
    for (const variant of ["outline", "ghost"] as const) {
      const classes = buttonVariants({ variant }).split(" ");
      expect(classes).toContain("hover:bg-accent");
      expect(classes).toContain("hover:text-accent-foreground");
      expect(
        classes.filter((name) => name.startsWith(["dark", "hover:"].join(":"))),
      ).toEqual([]);
    }
  });
});

/** [text, what it is drawn on], as the app's pages use them. */
const READ_TOGETHER = [
  ["foreground", "background"],
  ["primary-foreground", "primary"],
  ["secondary-foreground", "secondary"],
  ["accent-foreground", "accent"],
  ["destructive-foreground", "destructive"],
  // Failure messages, on the page and in cards and dialogs.
  ["destructive", "background"],
  ["destructive", "card"],
  ["destructive", "popover"],
  ["muted-foreground", "background"],
  ["muted-foreground", "card"],
  ["muted-foreground", "muted"],
];

describe("the red button and the other colours (mame-curator-1292 INV-2, 1296)", () => {
  it("draws the theme's text colour on the unfaded red", () => {
    const classes = buttonVariants({ variant: "destructive" }).split(" ");
    expect(classes).toContain("bg-destructive");
    expect(classes).toContain("text-destructive-foreground");
    expect(classes).not.toContain(["text", "white"].join("-"));
    expect(
      classes.filter((name) => name.endsWith("bg-destructive/" + "60")),
    ).toEqual([]);
  });

  it.each(
    THEMES.flatMap((theme) => READ_TOGETHER.map((pair) => [theme, ...pair])),
  )("in %s, %s reads at 4.5:1 or better on %s", (theme, text, on) => {
    expect(contrastIn(theme, text, on)).toBeGreaterThanOrEqual(4.5);
  });
});
