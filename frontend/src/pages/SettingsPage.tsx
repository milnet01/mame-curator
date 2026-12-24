import { useSearchParams } from "react-router";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { GuideAction } from "@/components/guide/GuideAction";
import { AboutTab } from "@/components/settings/AboutTab";
import { BackupTab } from "@/components/settings/BackupTab";
import { FiltersTab } from "@/components/settings/FiltersTab";
import { MediaTab } from "@/components/settings/MediaTab";
import { PathsTab } from "@/components/settings/PathsTab";
import { PickerTab } from "@/components/settings/PickerTab";
import { SnapshotsTab } from "@/components/settings/SnapshotsTab";
import { UiTab } from "@/components/settings/UiTab";
import {
  UpdatesTab,
  type UpdateActions,
} from "@/components/settings/UpdatesTab";
import type { ConfigPatch } from "@/hooks/useConfig";
import { strings } from "@/strings";
import type {
  AppConfigResponse,
  AppUpdateInfo,
  ConfigExportBundle,
  SetupCheck,
  Snapshot,
} from "@/api/types";
import { YEAR_MAX, YEAR_MIN } from "@/lib/yearRange";

type FilterCfg = AppConfigResponse["filters"];
type UiCfg = AppConfigResponse["ui"];
type UpdatesCfg = AppConfigResponse["updates"];
const SECTION_KEYS = [
  "paths",
  "filters",
  "picker",
  "ui",
  "updates",
  "media",
  "snapshots",
  "backup",
  "about",
] as const;

interface SettingsPageProps {
  config: AppConfigResponse;
  onPatch: (patch: ConfigPatch) => void;
  onSnapshotRestore: (id: string) => void;
  /** R36 update-check payload — when present, drives the Updates banner. */
  updateInfo?: AppUpdateInfo;
  /** mame-curator-1010 — the Updates tab's actions; absent, it shows the
      banner and settings only. */
  updateActions?: UpdateActions;
  /** R35 setup-check payload — when present, drives the Setup banner. */
  setupInfo?: SetupCheck;
  /** FP12 § I — R16 snapshot listing. Defaults to empty for callers that
      haven't wired the hook yet (e.g. pre-cluster-I tests). */
  snapshots?: readonly Snapshot[];
  snapshotsLoading?: boolean;
  snapshotsError?: string | null;
  /** FP20-J — surfaces a failed restore mutation as a persistent
      alert above the snapshot list (the toastApiError flash already
      fires; this is the inline counterpart so the failure stays
      visible after the toast dismisses). */
  snapshotRestoreError?: string | null;
  snapshotRestoring?: boolean;
  snapshotRestored?: boolean;
  /** FP12 § J — Backup tab callbacks. No-op defaults so callers without
      export/import wiring still compile. */
  onBackupExport?: () => void;
  onBackupImport?: (bundle: ConfigExportBundle) => void;
  backupError?: string | null;
  backupImporting?: boolean;
  backupImported?: boolean;
}

export function SettingsPage({
  config,
  onPatch,
  onSnapshotRestore,
  updateInfo,
  updateActions,
  setupInfo,
  snapshots = [],
  snapshotsLoading = false,
  snapshotsError = null,
  snapshotRestoreError = null,
  snapshotRestoring = false,
  snapshotRestored = false,
  onBackupExport = () => {},
  onBackupImport = () => {},
  backupError = null,
  backupImporting = false,
  backupImported = false,
}: SettingsPageProps) {
  const updateUi = <K extends keyof UiCfg>(key: K, value: UiCfg[K]) => {
    onPatch({ ui: { [key]: value } });
  };
  // FP12 § A: generic so chip-list (string[]) and toggle (boolean) fields
  // share one helper. P06's original boolean-only signature blocked the
  // list editors; per-key inference keeps callers type-safe.
  const updateFilters = <K extends keyof FilterCfg>(
    key: K,
    value: FilterCfg[K],
  ) => {
    onPatch({ filters: { [key]: value } });
  };
  const updateMedia = <K extends keyof AppConfigResponse["media"]>(
    key: K,
    value: AppConfigResponse["media"][K],
  ) => {
    onPatch({ media: { [key]: value } });
  };
  const updatePaths = <K extends keyof AppConfigResponse["paths"]>(
    key: K,
    value: AppConfigResponse["paths"][K],
  ) => {
    onPatch({ paths: { [key]: value } });
  };
  const updateUpdates = <K extends keyof UpdatesCfg>(
    key: K,
    value: UpdatesCfg[K],
  ) => {
    onPatch({ updates: { [key]: value } });
  };

  // DS02 D1 — Settings active-tab persists in the URL `?tab=…` so
  // deep-linking + browser-back move between tabs. The URL is the
  // source of truth; we read from it on every render and write to it
  // via setSearchParams when the user clicks a new tab. Default tab
  // (`paths`) holds when the param is absent or names an unknown
  // section.
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get("tab");
  const activeTab =
    requestedTab !== null &&
    (SECTION_KEYS as readonly string[]).includes(requestedTab)
      ? requestedTab
      : "paths";
  const setActiveTab = (next: string) => {
    const params = new URLSearchParams(searchParams);
    if (next === "paths") {
      // Keep the default tab implicit in the URL — drop the ?tab=
      // param so the address bar stays clean when the user returns
      // to the default tab.
      params.delete("tab");
    } else {
      params.set("tab", next);
    }
    setSearchParams(params, { replace: false });
  };

  return (
    <section className="flex flex-col gap-4 p-4">
      <h1 className="text-2xl font-semibold">{strings.settings.pageTitle}</h1>
      {/* mame-curator-1147: the guided path first; the tabs stay below. */}
      <GuideAction primary to="/settings/guide">
        {strings.guide.settings.entry}
      </GuideAction>
      <GuideAction to="/settings/setup">
        {strings.guide.setupAgain.entry}
      </GuideAction>

      {/* FP11 § B3 + FP16 § C: read-only Setup banner driven by R35.
          FP16 enriches the original binary "ready / incomplete" with
          a per-INI status line so the user can tell at a glance
          whether `mame-curator refresh-inis` has run successfully. */}
      {setupInfo && (
        <div
          role="status"
          className="flex flex-col gap-1 rounded border border-muted bg-muted/30 px-3 py-2 text-sm"
        >
          <span>
            {setupInfo.config_present
              ? strings.settings.banners.setupReady
              : strings.settings.banners.setupIncomplete}
          </span>
          {(() => {
            // FP18 § B: count all 5 INIs that refresh-inis ships by default
            // (mature.ini was added in v1.0.1 once we discovered AntoPISA
            // hosts it at catver.ini/mature.ini).
            const ref = setupInfo.reference_files;
            const required = [
              { name: "catver.ini", present: ref.catver.loaded },
              { name: "languages.ini", present: ref.languages.loaded },
              { name: "bestgames.ini", present: ref.bestgames.loaded },
              { name: "series.ini", present: ref.series.loaded },
              { name: "mature.ini", present: ref.mature.loaded },
            ];
            const missing = required.filter((r) => !r.present);
            const presentCount = required.length - missing.length;
            return (
              <span className="text-xs text-muted-foreground">
                {strings.settings.banners.iniStatusLine(
                  presentCount,
                  required.length,
                  missing.map((r) => r.name),
                )}
              </span>
            );
          })()}
          {/* FP22-C: RetroArch status mirrors the INI line so the user
              sees their launch readiness without clicking through to
              Paths. paired with the gated Launch button (FP22-B). */}
          <span className="text-xs text-muted-foreground">
            {setupInfo.retroarch_configured
              ? strings.settings.banners.retroarchConfigured
              : strings.settings.banners.retroarchNotConfigured}
          </span>
        </div>
      )}

      {/* FP13 § A4: surface `restart_required` so server-bind changes
          (host/port) don't silently take effect only after restart. In setup
          mode it means a save left the games unloaded (mame-curator-1145). */}
      {config.restart_required && (
        <p
          role="status"
          className="rounded border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm"
        >
          {setupInfo?.setup_required
            ? strings.settings.banners.gamesNotLoaded
            : strings.settings.banners.restartRequired}
        </p>
      )}

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        {/* Wraps: at the largest text one row is wider than the window. */}
        <TabsList className="max-w-full flex-wrap justify-start group-data-[orientation=horizontal]/tabs:h-auto">
          {SECTION_KEYS.map((key) => (
            <TabsTrigger key={key} value={key}>
              {strings.settings.sections[key]}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="paths" className="flex flex-col gap-3">
          <PathsTab
            paths={config.paths}
            onChange={updatePaths}
            listxmlBuild={setupInfo?.listxml_build}
          />
        </TabsContent>

        <TabsContent value="filters" className="flex flex-col gap-2">
          <FiltersTab
            filters={config.filters}
            onChange={updateFilters}
            minYear={YEAR_MIN}
            maxYear={YEAR_MAX}
          />
        </TabsContent>

        <TabsContent value="picker" className="flex flex-col gap-2">
          <PickerTab filters={config.filters} onChange={updateFilters} />
        </TabsContent>

        <TabsContent value="ui" className="flex flex-col gap-2">
          <UiTab ui={config.ui} onChange={updateUi} />
        </TabsContent>

        <TabsContent value="updates" className="flex flex-col gap-2">
          <UpdatesTab
            updates={config.updates}
            onChange={updateUpdates}
            updateInfo={updateInfo}
            actions={updateActions}
          />
        </TabsContent>

        <TabsContent value="media" className="flex flex-col gap-2">
          <MediaTab media={config.media} onChange={updateMedia} />
        </TabsContent>

        <TabsContent value="snapshots" className="flex flex-col gap-2">
          <p className="text-sm text-muted-foreground">
            {strings.settings.backupBlurb}
          </p>
          <SnapshotsTab
            snapshots={snapshots}
            loading={snapshotsLoading}
            error={snapshotsError}
            restoreError={snapshotRestoreError}
            restoring={snapshotRestoring}
            restored={snapshotRestored}
            onRestore={onSnapshotRestore}
          />
        </TabsContent>

        <TabsContent value="backup" className="flex flex-col gap-2">
          <BackupTab
            onExport={onBackupExport}
            onImport={onBackupImport}
            error={backupError}
            importing={backupImporting}
            imported={backupImported}
          />
        </TabsContent>

        <TabsContent value="about">
          <AboutTab version={setupInfo?.app_version} />
        </TabsContent>
      </Tabs>
    </section>
  );
}
