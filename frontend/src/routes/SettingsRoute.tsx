import { useState } from "react";
import { useSearchParams } from "react-router";
import { LoadingStatus } from "@/components/layout/LoadingStatus";
import { RouteLoadError } from "@/components/layout/RouteLoadError";
import {
  useConfig,
  useConfigExport,
  useConfigImport,
  useConfigPatch,
  useConfigWithPending,
  useSnapshotRestore,
  useSnapshots,
} from "@/hooks/useConfig";
import { useSetupCheck } from "@/hooks/useSetupCheck";
import { apiErrorDetail } from "@/lib/apiErrorToast";
import { loadFailed } from "@/lib/queryFailure";
import {
  useIniApply,
  useIniPreview,
  useUpdateApply,
  useUpdateRollback,
  useUpdatesCheck,
  useUpdatesRefresh,
} from "@/hooks/useUpdates";
import { strings } from "@/strings";
import type { ConfigExportBundle } from "@/api/types";
import { ApiError } from "@/api/client";
import { SettingsPage } from "./lazyPages";

// FP12 § I + § J: SettingsRoute owns the settings-page hooks (config +
// snapshots + restore + export + import) so the SettingsPage stays
// pure-prop. Mirrors the FP11 § B8 container pattern used by Sessions /
// Activity / Stats / Help.
export function SettingsRoute() {
  const config = useConfig();
  const configPatch = useConfigPatch();
  // What the page shows, and builds the next change from.
  const shownConfig = useConfigWithPending(config.data);
  const snapshots = useSnapshots();
  const restore = useSnapshotRestore();
  const exportConfig = useConfigExport();
  const importConfig = useConfigImport();
  // FP16 § C: surface SetupCheck so the Setup banner can show per-INI
  // status (the user has no other way to tell whether refresh-inis
  // ever ran successfully).
  const setupCheck = useSetupCheck();
  // mame-curator-1010: the Updates tab's check and actions. The check runs
  // when the Updates tab opens, not on every Settings visit.
  const [settingsParams] = useSearchParams();
  const updatesCheck = useUpdatesCheck(settingsParams.get("tab") === "updates");
  const updatesRefresh = useUpdatesRefresh();
  const updateApply = useUpdateApply();
  const updateRollback = useUpdateRollback();
  const iniPreview = useIniPreview();
  const iniApply = useIniApply();
  const [backupError, setBackupError] = useState<string | null>(null);

  const handleExport = async () => {
    setBackupError(null);
    try {
      const bundle = await exportConfig.mutateAsync();
      const blob = new Blob([JSON.stringify(bundle, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      // Named by the user's own date and time, to the second.
      const now = new Date();
      const two = (n: number) => String(n).padStart(2, "0");
      const ts = [
        now.getFullYear(),
        two(now.getMonth() + 1),
        two(now.getDate()),
        two(now.getHours()),
        two(now.getMinutes()),
        two(now.getSeconds()),
      ].join("-");
      const a = document.createElement("a");
      a.href = url;
      a.download = `mame-curator-config-${ts}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setBackupError(apiErrorDetail(err, strings.settings.backupExportError));
    }
  };

  // FP13 § B1: BackupTab now pre-validates (size + JSON parse + schema) and
  // hands us a typed bundle, so this handler is the mutate-only step.
  const handleImport = async (bundle: ConfigExportBundle) => {
    setBackupError(null);
    try {
      await importConfig.mutateAsync(bundle);
    } catch (err) {
      setBackupError(apiErrorDetail(err, strings.settings.backupImportError));
    }
  };

  if (!config.data && loadFailed(config)) {
    return (
      <RouteLoadError
        message={strings.settings.loadError}
        onRetry={() => void config.refetch()}
        retrying={config.isFetching}
      />
    );
  }
  if (!shownConfig) {
    return <LoadingStatus message={strings.loading.settings} />;
  }

  return (
    <SettingsPage
      config={shownConfig}
      onPatch={(patch) => configPatch.mutate(patch)}
      snapshots={snapshots.data?.items ?? []}
      snapshotsLoading={snapshots.isLoading}
      snapshotsError={
        snapshots.error ? strings.settings.snapshotsLoadError : null
      }
      // The last restore failure stays on the page after its toast has
      // gone. `useMutation` clears `error` on `mutate()`.
      snapshotRestoreError={
        restore.error
          ? apiErrorDetail(restore.error, strings.settings.snapshotRestoreError)
          : null
      }
      onSnapshotRestore={(id) => restore.mutate(id)}
      snapshotRestoring={restore.isPending}
      snapshotRestored={restore.isSuccess}
      onBackupExport={handleExport}
      onBackupImport={handleImport}
      backupError={backupError}
      backupImporting={importConfig.isPending}
      backupImported={importConfig.isSuccess}
      setupInfo={setupCheck.data}
      updateInfo={updatesCheck.data?.app}
      updateActions={{
        onCheckNow: () => updatesRefresh.mutate(),
        checking: updatesRefresh.isPending || updatesCheck.isFetching,
        checkFailed: updatesCheck.isError && !updatesRefresh.isSuccess,
        // Each action clears the other's result, so no message outlives
        // the action it describes.
        onApply: () => {
          updateRollback.reset();
          updateApply.mutate();
        },
        applying: updateApply.isPending,
        applyResult: updateApply.data,
        applyErrorCode:
          updateApply.error instanceof ApiError
            ? updateApply.error.code
            : undefined,
        onRollback: () => {
          updateApply.reset();
          updateRollback.mutate();
        },
        rollingBack: updateRollback.isPending,
        rollbackResult: updateRollback.data,
        onIniPreview: () => {
          iniApply.reset();
          iniPreview.mutate();
        },
        iniPreviewing: iniPreview.isPending,
        iniPreview: iniPreview.data,
        onIniApply: () => iniApply.mutate(),
        iniApplying: iniApply.isPending,
        iniApplied: iniApply.isSuccess,
      }}
    />
  );
}
