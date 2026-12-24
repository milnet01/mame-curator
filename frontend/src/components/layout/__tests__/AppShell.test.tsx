import { describe, it, expect, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { AppShell } from "@/components/layout/AppShell";
import { DEFAULT_TEXT_SIZE, TEXT_SIZE_KEY } from "@/lib/textSize";
import { strings } from "@/strings";
import css from "@/index.css?raw";

function renderShell(
  props: Partial<React.ComponentProps<typeof AppShell>> = {},
  initialPath = "/",
) {
  const defaults: React.ComponentProps<typeof AppShell> = {
    children: <div>content</div>,
    cartCount: 0,
    onCmdK: () => {},
    onOpenCart: () => {},
  };
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <AppShell {...defaults} {...props} />
    </MemoryRouter>,
  );
}

describe("AppShell", () => {
  it("shows the app name without taking the page's one top-level heading", () => {
    renderShell();
    expect(screen.getByText(strings.app.name)).toBeInTheDocument();
    expect(screen.queryByRole("heading", { level: 1 })).not.toBeInTheDocument();
  });

  // FP24-C: the Cart entry in the navbar must NOT be a NavLink to "/" —
  // when it was, both Library and Cart highlighted simultaneously on
  // home and clicking re-navigated home with no panel toggle. The Cart
  // entry is now a button that fires onOpenCart().
  it("renders Cart as a button, not a navigation link", () => {
    renderShell({ cartCount: 3 });
    const cart = screen.getByRole("button", { name: /cart/i });
    // DS04 T3.7 + R1c: dropped the redundant `cart.getAttribute('href')`
    // check. `getByRole('button')` already proves the element is a
    // <button>, and `href` is inert on <button> elements, so the prior
    // assertion was tautological.
    expect(cart.tagName).toBe("BUTTON");
  });

  it("fires onOpenCart when the Cart button is clicked", async () => {
    const user = userEvent.setup();
    const onOpenCart = vi.fn();
    renderShell({ cartCount: 0, onOpenCart });
    await user.click(screen.getByRole("button", { name: /cart/i }));
    expect(onOpenCart).toHaveBeenCalledTimes(1);
  });

  it("Cart and Library do not both appear active on /", () => {
    renderShell({ cartCount: 1 }, "/");
    // DS04 T3.8: assert on `aria-current="page"` — the semantically
    // correct active-link signal — instead of the Tailwind
    // `font-medium` class (implementation detail; a future style
    // refactor could swap the visual indicator without breaking the
    // a11y contract).
    const library = screen.getByRole("link", { name: /library/i });
    expect(library.getAttribute("aria-current")).toBe("page");
    const cart = screen.getByRole("button", { name: /cart/i });
    expect(cart.getAttribute("aria-current")).not.toBe("page");
  });

  // mame-curator-1144: the size is the user's to change on every page.
  it("offers a labelled text size control that applies and remembers the size", async () => {
    const user = userEvent.setup();
    renderShell();
    const control = screen.getByRole("combobox", {
      name: strings.guide.textSize.label,
    });
    expect(control).toHaveValue(DEFAULT_TEXT_SIZE);

    await user.selectOptions(control, "largest");

    expect(localStorage.getItem(TEXT_SIZE_KEY)).toBe("largest");
    expect(document.documentElement.style.fontSize).toBe("200%");
    localStorage.clear();
    document.documentElement.style.fontSize = "";
  });

  // mame-curator-1291
  it("shows a text size chosen in another tab", () => {
    renderShell();
    localStorage.setItem(TEXT_SIZE_KEY, "largest");
    act(() => {
      window.dispatchEvent(new StorageEvent("storage", { key: TEXT_SIZE_KEY }));
    });
    expect(
      screen.getByRole("combobox", { name: strings.guide.textSize.label }),
    ).toHaveValue("largest");
    localStorage.clear();
    document.documentElement.style.fontSize = "";
  });

  it("keeps showing the chosen text size when storage is blocked", async () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("blocked", "SecurityError");
    });
    const user = userEvent.setup();
    renderShell();
    const control = screen.getByRole("combobox", {
      name: strings.guide.textSize.label,
    });
    await user.selectOptions(control, "larger");
    expect(control).toHaveValue("larger");
    vi.restoreAllMocks();
    document.documentElement.style.fontSize = "";
  });

  // DS02 C2 — the <main> landmark must carry an aria-label so screen
  // readers announce something more useful than "main, region". Per
  // spec the value lives at `strings.a11y.mainLandmark`; the assertion
  // anchors on the rendered text rather than the catalogue path so a
  // future namespace move (e.g. landmarks/) does not break the test.
  it('main landmark has aria-label "Main content"', () => {
    renderShell();
    const main = screen.getByRole("main");
    expect(main.getAttribute("aria-label")).toMatch(/main content/i);
  });

  // mame-curator-1210: at 320px (about 400% zoom) the search button, which
  // could not shrink, made the page 406px wide, and the header took most of
  // a short window while <main> scrolled on its own below it.
  describe("at high zoom (mame-curator-1210)", () => {
    const search = () =>
      screen.getByRole("button", { name: strings.nav.commandPalette });

    it("the search button keeps its name and shows only its icon on a narrow window", () => {
      renderShell();
      // Off screen, not `hidden`: its words are the button's only name.
      const label = screen.getByText(strings.nav.commandPalette);
      expect(label).toHaveClass("max-sm:sr-only");
      expect(search()).not.toHaveAttribute("aria-label");
      expect(search().querySelector("kbd")).toHaveClass("hidden", "sm:inline");
    });

    it("the search button can shrink and wrap where its words show", () => {
      renderShell();
      expect(search()).toHaveClass("min-w-0", "shrink", "whitespace-normal");
      expect(search()).not.toHaveClass("shrink-0", "whitespace-nowrap");
    });

    it("the page scrolls as a whole on a small window, and <main> only on a roomy one", () => {
      renderShell();
      const main = screen.getByRole("main");
      expect(main).toHaveClass("roomy:overflow-auto");
      expect(main).not.toHaveClass("overflow-auto");
      expect(main.parentElement).toHaveClass("min-h-screen", "roomy:h-screen");
      expect(main.parentElement).not.toHaveClass("h-screen");
      expect(css).toMatch(
        /@custom-variant roomy \(@media \(min-width: 40rem\) and \(min-height: 30rem\)\);/,
      );
    });
  });
});
