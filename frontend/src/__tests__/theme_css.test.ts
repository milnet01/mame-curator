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
import css from "../index.css?raw";

const source = css.replace(/\/\*[\s\S]*?\*\//g, "");

/** The CSS Tailwind makes for one `dark:` class under index.css's variant. */
async function compiledDarkStyle(): Promise<string> {
  const variant = /@custom-variant\s+dark\s[^;]*;/.exec(source)?.[0] ?? "";
  const compiler = await compile(`${variant}\n@tailwind utilities;`);
  return compiler.build([["dark", "underline"].join(":")]);
}

/** WCAG relative luminance of an `oklch(L C H)` colour, clipped to sRGB. */
function luminance(value: string): number {
  const match = /^oklch\(([\d.]+) ([\d.]+) ([\d.]+)\)$/.exec(value);
  if (!match) throw new Error(`not an opaque oklch colour: ${value}`);
  const [L, C, H] = match.slice(1).map(Number);
  const a = C * Math.cos((H * Math.PI) / 180);
  const b = C * Math.sin((H * Math.PI) / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const clip = (channel: number) => Math.min(1, Math.max(0, channel));
  return (
    0.2126 * clip(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s) +
    0.7152 * clip(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s) +
    0.0722 * clip(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s)
  );
}

function contrast(first: string, second: string): number {
  const [light, dim] = [luminance(first), luminance(second)].sort(
    (x, y) => y - x,
  );
  return (light + 0.05) / (dim + 0.05);
}

/** The value a theme's block in index.css gives one colour. */
function themeColour(theme: string, name: string): string {
  const block = new RegExp(`\\[data-theme="${theme}"\\]\\s*\\{([^}]*)\\}`).exec(
    source,
  )?.[1];
  const value = new RegExp(`--${name}:\\s*([^;]+);`).exec(block ?? "")?.[1];
  if (!value) throw new Error(`no --${name} in the ${theme} theme`);
  return value.trim();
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

const THEMES = ["dark", "light", "double_dragon", "pacman", "sf2", "neogeo"];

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
    const ratio = contrast(themeColour(theme, text), themeColour(theme, on));
    expect(ratio).toBeGreaterThanOrEqual(4.5);
  });
});
