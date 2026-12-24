import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { AlternativesDrawer } from "@/components/alternatives/AlternativesDrawer";
import { LibraryCartArea } from "@/components/library/LibraryCartArea";
import { LibraryFullHeader } from "@/components/library/LibraryFullHeader";
import { LibraryGamesState } from "@/components/library/LibraryGamesState";
import { LibraryGrid } from "@/components/library/LibraryGrid";
import { ListxmlBanner } from "@/components/library/ListxmlBanner";
import { FiltersSidebar } from "@/components/library/FiltersSidebar";
import { SimpleLibraryBar } from "@/components/library/SimpleLibraryBar";
import { CopyModal } from "@/components/library/CopyModal";
import { DryRunModal } from "@/components/library/DryRunModal";
import { OnboardingBanner } from "@/components/library/OnboardingBanner";
import { FeaturedTilesRow } from "@/components/library/FeaturedTilesRow";
import { ErrorBoundary } from "@/components/layout/ErrorBoundary";
import { type UseCartResult } from "@/hooks/useCart";
import { toastApiError } from "@/lib/apiErrorToast";
import { loadFailed } from "@/lib/queryFailure";
import { cn } from "@/lib/utils";
import { strings } from "@/strings";
import { DEFAULT_FILTERS } from "./libraryPageHelpers";
import { useCopyWindow } from "./useCopyWindow";
import { useLibraryController } from "./useLibraryController";
import { useLibraryViewSwitch } from "./useLibraryViewSwitch";
import { useSetupCheckHold } from "./useSetupCheckHold";

interface LibraryPageProps {
  cart: UseCartResult;
  // FP24-C: cart panel state is owned by ShellWithPalette so the navbar
  // Cart button can open the panel from any route.
  cartExpanded: boolean;
  onCartExpandedChange: (next: boolean) => void;
}

export function LibraryPage({
  cart,
  cartExpanded,
  onCartExpandedChange,
}: LibraryPageProps) {
  // mame-curator-1077: all non-render logic lives in useLibraryController
  // (state, data hooks, derived values, handlers, effects). The JSX
  // below is intentionally kept in this file so the source-text
  // structural tests keep asserting against the page's rendered shape.
  const {
    filters,
    setFilters,
    openedShortName,
    setOpenedShortName,
    dryRunReport,
    setDryRunReport,
    activeTileId,
    walkthrough,
    setWalkthrough,
    reviewState,
    setReviewState,
    clearReviewState,
    config,
    facets,
    activeSession,
    alternatives,
    versionChoice,
    launch,
    setupCheck,
    copyLocked,
    copySession,
    layout,
    query,
    cards,
    total,
    hasMore,
    loadMore,
    tileCounts,
    openedWinner,
    games,
    handleLayout,
    handleTileSelect,
    clearFilters,
    handleBulkAdd,
    bulkAdding,
    handleToggleCart,
    handleDryRun,
    handleCopy,
    handleSaveSession,
    fromGuide,
  } = useLibraryController(cart);
  const copyWindow = useCopyWindow(
    copySession.state,
    copySession.reset,
    copySession.retake,
  );

  // mame-curator-1209: arriving from the guide, focus the heading, so a screen
  // reader says where the user is and a magnifier moves to the top. Otherwise
  // focus was left on the page.
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (fromGuide) headingRef.current?.focus();
  }, [fromGuide]);

  // mame-curator-1144: the simple view shows search, games and the copy bar.
  const { simple, changeView, viewButtonRef } = useLibraryViewSwitch();

  const filtersOn = JSON.stringify(filters) !== JSON.stringify(DEFAULT_FILTERS);
  const setupHold = useSetupCheckHold(setupCheck);
  const listxmlBanner = !setupCheck.data?.setup_required && (
    <ListxmlBanner
      exists={setupCheck.data?.reference_files.listxml.exists}
      cloneofMapSize={setupCheck.data?.cloneof_map_size}
    />
  );
  // The button pressed goes with the empty grid, so focus moves to the heading.
  const resetFilters = () => {
    clearFilters();
    headingRef.current?.focus();
  };

  return (
    <div
      className={cn(
        // mame-curator-1210: where the page scrolls as a whole, <main> has no
        // height to fill, so the Library takes one window's. mame-curator-1218:
        // there, full view stacks the filters above the rest and grows with
        // them instead, so it is no wider than the window.
        "grid roomy:h-full",
        simple
          ? "h-screen grid-cols-1"
          : "min-h-screen grid-cols-1 roomy:min-h-0 roomy:grid-cols-[16rem_1fr]",
        // An open cart must not squeeze the games to nothing; #main scrolls.
        cartExpanded
          ? "grid-rows-[auto_minmax(60vh,1fr)_auto]"
          : "grid-rows-[auto_1fr_auto]",
      )}
    >
      <h1 ref={headingRef} tabIndex={-1} className="sr-only">
        {strings.nav.library}
      </h1>
      {simple ? (
        <SimpleLibraryBar
          search={filters.search}
          onSearch={(search) => setFilters((prev) => ({ ...prev, search }))}
          filtersOn={filtersOn}
          onClearFilters={clearFilters}
          total={games.data ? total : null}
          onMoreOptions={() => changeView("full")}
          viewButtonRef={viewButtonRef}
        />
      ) : (
        <aside
          aria-label={strings.a11y.filtersLandmark}
          className="row-span-2 overflow-y-auto"
        >
          <FiltersSidebar
            value={filters}
            onChange={setFilters}
            onSaveSession={handleSaveSession}
            facets={facets.data}
          />
        </aside>
      )}

      {!simple && (
        <LibraryFullHeader
          activeSession={activeSession}
          query={query}
          total={games.data ? total : null}
          walkthrough={walkthrough}
          onWalkthroughChange={setWalkthrough}
          layout={layout}
          onLayoutChange={handleLayout}
          onFewerOptions={() => changeView("simple")}
          viewButtonRef={viewButtonRef}
        />
      )}

      {/* mame-curator-1144: this area scrolls, and the grid keeps a minimum
          height, so at large text sizes the bars above cannot crush it to
          nothing. mame-curator-1223: where the page scrolls as a whole, full
          view's area does not scroll on its own; only the game list does. */}
      <div
        className={cn(
          "flex flex-col",
          simple
            ? "overflow-x-hidden overflow-y-auto"
            : "overflow-x-clip roomy:overflow-x-hidden roomy:overflow-y-auto",
        )}
      >
        {!simple && (
          <>
            <OnboardingBanner cartHasItems={cart.items.length > 0} />
            <FeaturedTilesRow
              counts={tileCounts}
              activeTileId={activeTileId}
              onTileSelect={handleTileSelect}
            />
          </>
        )}
        {!setupHold.late && listxmlBanner}
        <ErrorBoundary>
          <LibraryGamesState games={games} holding={setupHold.holding}>
            <LibraryGrid
              cards={cards}
              layout={simple ? "covers" : layout}
              cardsPerRowHint={config.data?.ui.cards_per_row_hint}
              showAlternatives={config.data?.ui.show_alternatives_indicator}
              isInCart={(s) => cart.has(s)}
              onToggleCart={handleToggleCart}
              onOpen={(card) => setOpenedShortName(card.short_name)}
              focusCard={versionChoice.focusCard}
              onFocusCardTaken={versionChoice.clearFocusCard}
              hasMore={hasMore}
              onLoadMore={loadMore}
              // Simple view's bar has its own Clear filters.
              onResetFilters={filtersOn && !simple ? resetFilters : undefined}
              setupRequired={setupCheck.data?.setup_required}
              reviewState={reviewState.data}
              // mame-curator-1156: simple view hides the walkthrough
              // switch, so it does not leave walkthrough on behind it.
              walkthrough={walkthrough && !simple}
              onSetReviewState={(shortName, state) =>
                setReviewState.mutate({ short_name: shortName, state })
              }
              onClearReviewState={(shortName) =>
                clearReviewState.mutate(shortName)
              }
            />
          </LibraryGamesState>
        </ErrorBoundary>
        {/* Answered after the games showed: below them, so they stay put. */}
        {setupHold.late && listxmlBanner}
      </div>

      {openedWinner && (
        <ErrorBoundary
          resetKey={openedShortName}
          title={strings.errors.alternativesFailed}
        >
          <AlternativesDrawer
            open={openedShortName !== null}
            onOpenChange={(o) => !o && setOpenedShortName(null)}
            winner={openedWinner}
            parent={alternatives.data?.parent}
            alternatives={alternatives.data?.items ?? []}
            loading={alternatives.isPending}
            // mame-curator-1107: the Retry button stays up through its refetch.
            error={loadFailed(alternatives)}
            onRetry={() => alternatives.refetch()}
            retrying={alternatives.isFetching}
            onOverride={(req) => {
              // P15 § 5.2: the family list goes too, for cart variant tracking.
              if (alternatives.data) {
                versionChoice.chooseVersion(req, alternatives.data);
              }
            }}
            onLaunch={(short) => {
              launch.mutate(short, {
                onSuccess: () =>
                  toast.success(strings.alternatives.launchSuccess(short)),
                onError: toastApiError,
              });
            }}
            launching={launch.isPending}
            retroarchConfigured={setupCheck.data?.retroarch_configured}
            reviewState={reviewState.data}
            onSetReviewState={(shortName, state) =>
              setReviewState.mutate({ short_name: shortName, state })
            }
            onClearReviewState={(shortName) =>
              clearReviewState.mutate(shortName)
            }
          />
        </ErrorBoundary>
      )}

      {dryRunReport && (
        <DryRunModal
          open={true}
          onOpenChange={(open) => !open && setDryRunReport(null)}
          report={dryRunReport}
          onConfirm={() => {
            setDryRunReport(null);
            handleCopy();
          }}
        />
      )}

      {copySession.state && (
        <ErrorBoundary title={strings.errors.copyModalFailed}>
          <CopyModal
            open={!copyWindow.hidden}
            onOpenChange={(open) => !open && copyWindow.close()}
            state={copySession.state}
            onPause={copySession.pause}
            onResume={copySession.resume}
            onAbort={copySession.abort}
          />
        </ErrorBoundary>
      )}

      <LibraryCartArea
        cart={cart}
        expanded={cartExpanded}
        onExpandedChange={onCartExpandedChange}
        simple={simple}
        bulkAddTotal={activeTileId !== null ? total : null}
        onBulkAdd={handleBulkAdd}
        bulkAdding={bulkAdding}
        onDryRun={handleDryRun}
        onCopy={handleCopy}
        copyDisabled={copyLocked}
        onShowCopy={copyWindow.hidden ? copyWindow.show : undefined}
      />
    </div>
  );
}
