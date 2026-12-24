import { Suspense, useMemo, useState } from "react";
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router";
import { QueryClientProvider } from "@tanstack/react-query";
import { createAppQueryClient } from "@/lib/queryClient";
import { AppShell } from "@/components/layout/AppShell";
import { AppToaster } from "@/components/layout/AppToaster";
import { ThemeProvider } from "@/components/layout/ThemeProvider";
import { ErrorBoundary } from "@/components/layout/ErrorBoundary";
import { LoadingStatus } from "@/components/layout/LoadingStatus";
import { CmdKPalette, type CmdKItem } from "@/components/CmdKPalette";
import { useConfig } from "@/hooks/useConfig";
import { useHelpIndex } from "@/hooks/useHelp";
import { useCart } from "@/hooks/useCart";
import { useKeyboard } from "@/hooks/useKeyboard";
import { isGuideSeen } from "@/lib/guideState";
import { usePageTitle } from "@/lib/pageTitle";
import { UpdateStartupToast } from "@/components/UpdateStartupToast";
import { PAGES } from "@/components/layout/pages";
import { strings } from "@/strings";
import { ActivityRoute } from "@/routes/ActivityRoute";
import { HelpRoute } from "@/routes/HelpRoute";
import {
  FixVersionRoute,
  GuidePage,
  LibraryPage,
  SettingsGuidePage,
  SetupAgainPage,
} from "@/routes/lazyPages";
import { SessionsRoute } from "@/routes/SessionsRoute";
import { SettingsRoute } from "@/routes/SettingsRoute";
import { StatsRoute } from "@/routes/StatsRoute";

const queryClient = createAppQueryClient();

const PALETTE_ITEMS: CmdKItem[] = PAGES.map((page) => ({
  id: `go-${page.id}`,
  section: "actions",
  label: page.goTo,
  value: `nav:${page.path}`,
}));

export function ShellWithPalette() {
  const [paletteOpen, setPaletteOpen] = useState(false);
  // FP24-C: cart-expanded state lives at the shell level so the AppShell's
  // Cart button can open the panel from any route, not just /.
  const [cartExpanded, setCartExpanded] = useState(false);
  const config = useConfig();
  const cart = useCart();
  const navigate = useNavigate();
  const location = useLocation();
  usePageTitle(location.pathname);
  // mame-curator-1144: the guide opens by itself only on this load's first
  // visit to /, so every later move to /, including leaving the guide, stays.
  const [guideDue, setGuideDue] = useState(
    () => location.pathname === "/" && !isGuideSeen(),
  );
  if (guideDue && location.pathname !== "/") setGuideDue(false);

  useKeyboard([
    {
      combo: "k",
      meta: true,
      handler: (e) => {
        e.preventDefault();
        setPaletteOpen((o) => !o);
      },
    },
    {
      // FP27 A6b: focus the library search input. `id="filters-search"`
      // lives on the library FiltersSidebar. The binding fires globally;
      // preventDefault is hoisted to the first line so Firefox's
      // typeahead-find ("quick find on /") never wins regardless of
      // whether the search input is mounted. Off-route the focus call
      // no-ops silently — wiring "navigate-to-library-then-focus" is a
      // post-v1 enhancement (see FP27 spec § A6b "off-route behavior").
      combo: "/",
      handler: (e) => {
        e.preventDefault();
        const el = document.getElementById("filters-search");
        if (el instanceof HTMLInputElement) {
          el.focus();
          el.select();
        }
      },
    },
  ]);

  // P07 § E: merge bundled help-topic items into the palette so users
  // can search by topic title (e.g. "playlist conflicts") and jump
  // straight to that page. Topics arrive from /api/help/index — the
  // palette stays usable without them.
  const helpIndex = useHelpIndex();
  const paletteItems = useMemo<CmdKItem[]>(() => {
    const helpItems: CmdKItem[] = (helpIndex.data?.topics ?? []).map((t) => ({
      id: `help-${t.slug}`,
      section: "help",
      label: t.title,
      value: `nav:/help?topic=${encodeURIComponent(t.slug)}`,
      hint: strings.cmdK.sections.help,
    }));
    return [...PALETTE_ITEMS, ...helpItems];
  }, [helpIndex.data]);

  const handleSelect = (value: string) => {
    if (value.startsWith("nav:")) {
      // FP11 § A1: SPA navigation via react-router's `useNavigate`.
      navigate(value.slice(4));
    }
  };

  return (
    <ThemeProvider>
      <AppShell
        cartCount={cart.items.length}
        onCmdK={() => setPaletteOpen(true)}
        onOpenCart={() => {
          setCartExpanded(true);
          if (location.pathname !== "/") navigate("/");
        }}
      >
        {/* FP11 § B12: route-level ErrorBoundary, resets on pathname
            change so a per-page crash doesn't survive a navigation
            recovery click. Drawer- and modal-level boundaries live at
            their consumer sites (LibraryPage's drawer, CopyModal). */}
        <ErrorBoundary
          resetKey={location.pathname}
          onReload={() => window.location.reload()}
        >
          <Suspense
            fallback={
              <LoadingStatus message={strings.loading.generic} padding="p-8" />
            }
          >
            {/* Each page in components/layout/pages.ts needs its Route here.
                The containers in routes/ own the data-fetching hooks: each
                hands the result to its page, and shows a failure in the
                page's place (FP11 § B8). */}
            <Routes>
              <Route
                path="/"
                element={
                  guideDue ? (
                    <Navigate to="/start" replace />
                  ) : (
                    <LibraryPage
                      cart={cart}
                      cartExpanded={cartExpanded}
                      onCartExpandedChange={setCartExpanded}
                    />
                  )
                }
              />
              <Route path="/start" element={<GuidePage />} />
              <Route
                path="/fix/:shortName"
                element={<FixVersionRoute cart={cart} />}
              />
              <Route path="/sessions" element={<SessionsRoute />} />
              <Route path="/activity" element={<ActivityRoute />} />
              <Route path="/stats" element={<StatsRoute />} />
              <Route path="/settings" element={<SettingsRoute />} />
              <Route path="/settings/guide" element={<SettingsGuidePage />} />
              <Route path="/settings/setup" element={<SetupAgainPage />} />
              <Route path="/help" element={<HelpRoute />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </ErrorBoundary>
      </AppShell>

      {/* CmdKPalette and the toasts run as siblings to the shell so a
          route crash doesn't lock out the keyboard nav. Each has its own
          ErrorBoundary, so a palette or toast crash stays contained. */}
      <ErrorBoundary>
        <CmdKPalette
          open={paletteOpen}
          onOpenChange={setPaletteOpen}
          items={paletteItems}
          onSelect={handleSelect}
        />
      </ErrorBoundary>

      <ErrorBoundary>
        <AppToaster />
        <UpdateStartupToast
          enabled={config.data?.updates.check_on_startup ?? false}
        />
      </ErrorBoundary>
    </ThemeProvider>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <ShellWithPalette />
      </BrowserRouter>
    </QueryClientProvider>
  );
}
