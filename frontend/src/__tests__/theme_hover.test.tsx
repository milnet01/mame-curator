/**
 * mame-curator-1305 — words stay readable under the pointer. A hover fill
 * changes what text is drawn on, and text with a colour of its own does not
 * follow it. jsdom draws nothing, so the colours are worked out from the
 * classes each element is given.
 */
import { createRef } from "react";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";

import { AppShell } from "@/components/layout/AppShell";
import { ThemePreviewBar } from "@/components/layout/ThemePreviewBar";
import type { ThemePreview } from "@/hooks/useThemePreview";
import { makeSavedTheme } from "@/components/layout/__tests__/_themeFixtures";
import { strings } from "@/strings";
import { contrastIn, THEMES } from "@/test/themeColours";

const COLOURS = "(background|foreground|[a-z]+-foreground|accent|muted)";

/** The last class of one element that matches, as tailwind-merge leaves it. */
function last(element: Element, pattern: RegExp): RegExpExecArray | null {
  return (
    [...element.classList]
      .map((name) => pattern.exec(name))
      .filter((match) => match !== null)
      .at(-1) ?? null
  );
}

/** The nearest of `element` and those around it, up to `button`, that has
 *  either pattern, the hover one first. */
function hovered(
  element: Element,
  button: Element,
  onHover: RegExp,
  atRest: RegExp,
): RegExpExecArray {
  for (let at: Element | null = element; at; at = at.parentElement) {
    const match = last(at, onHover) ?? last(at, atRest);
    if (match) return match;
    if (at === button) break;
  }
  throw new Error(`no colour class on ${element.textContent}`);
}

/** The words of a button under the pointer, against what they are drawn on. */
function hoverContrast(theme: string, words: Element, button: Element) {
  const text = hovered(
    words,
    button,
    new RegExp(`^(?:group-)?hover:text-${COLOURS}$`),
    new RegExp(`^text-${COLOURS}$`),
  );
  // A button with no text colour of its own takes the page's.
  const fill = hovered(
    words,
    button,
    new RegExp(`^(?:group-)?hover:bg-${COLOURS}(?:/(\\d+))?$`),
    new RegExp(`^bg-${COLOURS}(?:/(\\d+))?$`),
  );
  return contrastIn(theme, text[1], fill[1], Number(fill[2] ?? 100) / 100);
}

describe("the header's search button, under the pointer", () => {
  it.each(THEMES)("reads at 4.5:1 or better in %s", (theme) => {
    render(
      <MemoryRouter>
        <AppShell cartCount={0} onCmdK={() => {}} onOpenCart={() => {}}>
          <p>page</p>
        </AppShell>
      </MemoryRouter>,
    );
    const words = screen.getByText(strings.nav.commandPalette);
    const button = words.closest("button")!;
    const key = button.querySelector("kbd")!;
    // The page's text colour, which the words take where they set none.
    button.parentElement!.classList.add("text-foreground");
    for (const part of [words, key]) {
      expect(hoverContrast(theme, part, button)).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe("the theme preview bar's Keep button, under the pointer", () => {
  it("reads at 4.5:1 or better", () => {
    const preview: ThemePreview = {
      theme: makeSavedTheme("a".repeat(16), "Neon").theme,
      warnings: [],
      replaces: false,
      source: { text: "the file" },
    };
    render(
      <ThemePreviewBar
        ref={createRef<HTMLDivElement>()}
        preview={preview}
        keeping={false}
        onKeep={() => {}}
        onGoBack={() => {}}
      />,
    );
    const keep = screen.getByRole("button", {
      name: strings.themeFiles.preview.keep,
    });
    // The bar is always drawn in the light theme.
    expect(hoverContrast("light", keep, keep)).toBeGreaterThanOrEqual(4.5);
  });
});
