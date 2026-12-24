import { useSyncExternalStore, type ReactNode } from "react";
import { NavLink } from "react-router";
import { MoreHorizontal, Search, ShoppingCart } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import {
  TEXT_SIZES,
  setTextSize,
  shownTextSize,
  subscribeTextSize,
  type TextSize,
} from "@/lib/textSize";
import { cn } from "@/lib/utils";
import { strings } from "@/strings";
import { LoadingAnnouncer } from "./LoadingAnnouncer";
import { PAGES } from "./pages";

interface AppShellProps {
  children: ReactNode;
  cartCount: number;
  onCmdK: () => void;
  onOpenCart: () => void;
}

const PRIMARY = PAGES.filter((page) => page.menu === "header");
const MORE = PAGES.filter((page) => page.menu === "more");

// FP24-C: the Cart entry was a NavLink to="/" so on Library it lit up
// active simultaneously with Library and clicking re-navigated home
// with no panel toggle. It is now a button that fires onOpenCart so
// the parent shell can open the cart panel from any route.
export function AppShell({
  children,
  cartCount,
  onCmdK,
  onOpenCart,
}: AppShellProps) {
  // Subscribed, so a size chosen in another tab shows here too.
  const textSize = useSyncExternalStore(subscribeTextSize, shownTextSize);
  return (
    // mame-curator-1210: on a small window (high zoom) the page scrolls as a
    // whole, so the header scrolls away; only a roomy one holds the header
    // still and scrolls <main>. `roomy` is defined in index.css.
    <div className="grid min-h-screen grid-rows-[auto_1fr] bg-background text-foreground roomy:h-screen">
      {/* DS02 C1 — WCAG skip-link. Visually hidden by default; revealed
          on keyboard focus via the sr-only / focus:not-sr-only pair so
          Tab-key users hit it first and can jump past the nav. */}
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded focus:bg-primary focus:px-3 focus:py-1 focus:text-primary-foreground"
      >
        {strings.a11y.skipToMain}
      </a>
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b px-4 py-2">
        <p className="text-lg font-semibold">{strings.app.name}</p>
        <nav className="flex flex-wrap items-center gap-1 text-sm">
          {PRIMARY.map(({ path, label, icon: Icon, end }) => (
            <NavLink
              key={path}
              to={path}
              end={end}
              className={({ isActive }) =>
                cn(
                  "flex items-center gap-2 rounded px-2 py-1.5 hover:bg-muted",
                  isActive && "bg-muted font-medium",
                )
              }
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              {label}
            </NavLink>
          ))}
          <button
            type="button"
            onClick={onOpenCart}
            className="flex items-center gap-2 rounded px-2 py-1.5 hover:bg-muted"
            aria-label={strings.nav.cart(cartCount)}
          >
            <ShoppingCart className="h-4 w-4" aria-hidden="true" />
            {cartCount}
          </button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                aria-label={strings.nav.more}
                className="gap-2"
              >
                <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
                {strings.nav.more}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-48">
              {MORE.map(({ path, label, icon: Icon }) => (
                <DropdownMenuItem key={path} asChild>
                  <NavLink
                    to={path}
                    className={({ isActive }) =>
                      cn(
                        "flex items-center gap-2 rounded px-2 py-1.5",
                        isActive && "bg-muted font-medium",
                      )
                    }
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    {label}
                  </NavLink>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </nav>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 text-sm">
            {strings.guide.textSize.label}
            <select
              value={textSize}
              onChange={(e) => setTextSize(e.target.value as TextSize)}
              className="rounded border bg-background px-2 py-1"
            >
              {(Object.keys(TEXT_SIZES) as TextSize[]).map((size) => (
                <option key={size} value={size}>
                  {strings.guide.textSize.options[size]}
                </option>
              ))}
            </select>
          </label>
          {/* mame-curator-1210: it could not shrink, and made a narrow page
              scroll sideways. Narrow, it is an icon with the same name;
              wider, its words wrap. */}
          <Button
            variant="outline"
            size="sm"
            onClick={onCmdK}
            aria-keyshortcuts="Control+K Meta+K"
            className="group h-auto min-h-8 min-w-0 shrink gap-2 whitespace-normal text-left"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
            {/* mame-curator-1305: the hover fill is the accent, which some
                themes make as light as the muted text. The key below keeps
                its own fill, so it keeps the page's text colour. */}
            <span className="text-xs text-muted-foreground group-hover:text-accent-foreground max-sm:sr-only">
              {strings.nav.commandPalette}
            </span>
            <kbd
              aria-hidden="true"
              className="ml-auto hidden rounded border bg-muted px-1 py-0.5 text-[0.625rem] font-mono text-foreground sm:inline"
            >
              {/* useKeyboard's `meta:true` takes Cmd or Ctrl on any
                  platform; the label shows the key this platform's
                  users expect. */}
              {typeof navigator !== "undefined" &&
              /Mac|iPhone|iPad/i.test(navigator.platform)
                ? strings.cmdK.shortcutMac
                : strings.cmdK.shortcutOther}
            </kbd>
          </Button>
        </div>
      </header>
      <main
        id="main"
        tabIndex={-1}
        aria-label={strings.a11y.mainLandmark}
        className="scroll-pb-[var(--theme-bar,0px)] pb-[var(--theme-bar,0px)] roomy:overflow-auto"
      >
        <LoadingAnnouncer>{children}</LoadingAnnouncer>
      </main>
    </div>
  );
}
