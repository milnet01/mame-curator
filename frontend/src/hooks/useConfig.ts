import {
  useMutation,
  useMutationState,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import { apiRequest } from "@/api/client";
import {
  AppConfigResponseSchema,
  ConfigExportBundleSchema,
  SnapshotsListingSchema,
  type AppConfigResponse,
  type ConfigExportBundle,
  type SnapshotsListing,
} from "@/api/types";
import { toast } from "sonner";
import { toastApiError } from "@/lib/apiErrorToast";
import { strings } from "@/strings";
import { useApiQuery } from "./useApi";
import { MEDIA_SOURCES_KEY } from "./useMediaSources";

/** The scope every `useConfigPatch` save is made in. */
export const CONFIG_SAVE_SCOPE = "config-patch";

const KEY = ["config"] as const;
const SNAPSHOTS_KEY = ["config", "snapshots"] as const;

type ConfigSection =
  "paths" | "server" | "filters" | "media" | "ui" | "updates" | "fs";

/**
 * A PATCH body: in each section, only the settings that change. The server
 * merges it key by key, so a key left out keeps the value it has there, even
 * one saved after this page last read the config (mame-curator-1248 CR-10-1).
 */
export type ConfigPatch = {
  [S in ConfigSection]?: Partial<AppConfigResponse[S]>;
};

function applyPatch(
  config: AppConfigResponse,
  patch: ConfigPatch,
): AppConfigResponse {
  const changed = Object.entries(patch) as [ConfigSection, object][];
  return {
    ...config,
    ...Object.fromEntries(
      changed.map(([name, keys]) => [name, { ...config[name], ...keys }]),
    ),
  };
}

/**
 * `saved` with every settings save still under way laid over it, in the order
 * made. A control that sends a whole list builds it from this, so a second
 * change made before the first is saved keeps the first. A save that fails
 * drops out, so the saved value shows again (mame-curator-1303).
 */
export function useConfigWithPending(
  saved: AppConfigResponse | undefined,
): AppConfigResponse | undefined {
  const pending = useMutationState({
    filters: {
      status: "pending",
      predicate: ({ options }) => options.scope?.id === CONFIG_SAVE_SCOPE,
    },
    select: (mutation) => mutation.state.variables as ConfigPatch,
  });
  return saved && pending.reduce(applyPatch, saved);
}

/**
 * Reload everything the filters decide: the games, the Library's facets, the
 * stats and every version list (mame-curator-1248 CR-08-1). Run after any save
 * that changes the filters, the session in use or the games' order.
 */
export function reloadFilterResults(qc: QueryClient): Promise<unknown> {
  return Promise.all(
    [["games"], ["library"], ["stats"], ["alternatives"]].map((queryKey) =>
      qc.invalidateQueries({ queryKey }),
    ),
  );
}

/** How long a save stays busy waiting for the page to catch up. */
export const REFRESH_LIMIT_MS = 30_000;

/**
 * mame-curator-1145 §4.3: every answer the page holds, except the one update
 * check a session makes, which can wait on the network. Queries on screen are
 * refetched now and the others when next viewed. Settles when they are fresh or
 * at the limit, so one hung request cannot hold a caller for ever.
 */
export async function refreshEverything(qc: QueryClient): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, REFRESH_LIMIT_MS);
  });
  try {
    await Promise.race([
      qc.invalidateQueries({
        predicate: ({ queryKey: [area, name] }) =>
          !(area === "updates" && name === "startup"),
      }),
      limit,
    ]);
  } finally {
    clearTimeout(timer);
  }
}

/** Paths the server reads again on a save, changing the games
 *  (mame-curator-1257, and the game list since mame-curator-1261). */
const REFERENCE_PATHS = [
  "source_dat",
  "listxml",
  "catver",
  "languages",
  "bestgames",
  "mature",
  "series",
] as const;

/** Cancels first, or an older answer still on its way overwrites this one. */
async function storeReply(qc: QueryClient, next: AppConfigResponse) {
  await qc.cancelQueries({ queryKey: KEY, exact: true });
  qc.setQueryData(KEY, next);
}

export function useConfig() {
  return useApiQuery<AppConfigResponse>(
    KEY,
    "/api/config",
    AppConfigResponseSchema,
  );
}

/** `quiet`: the caller says the outcome itself, so no toast repeats it. */
export function useConfigPatch({ quiet = false }: { quiet?: boolean } = {}) {
  const qc = useQueryClient();
  return useMutation({
    // Saves go one at a time, in the order made, from every caller, so the
    // server keeps the latest choice and the last reply stored is the newest
    // (mame-curator-1281).
    scope: { id: CONFIG_SAVE_SCOPE },
    mutationFn: (patch: ConfigPatch) =>
      apiRequest<AppConfigResponse>("/api/config", AppConfigResponseSchema, {
        method: "PATCH",
        body: patch,
      }),
    onSuccess: async (next, patch) => {
      await storeReply(qc, next);
      // The configured paths are allowed roots themselves, so a paths save
      // changes which grants can be removed.
      if (patch.paths) {
        void qc.invalidateQueries({ queryKey: ["fs", "allowed-roots"] });
      }
      // A new sort orders the games again (mame-curator-1249).
      if (patch.filters || patch.ui?.default_sort !== undefined) {
        void reloadFilterResults(qc);
      }
      // The Media tab reads each source's in_chain from readiness, so a
      // picture-settings save reloads it (mame-curator-1273).
      if (patch.media) {
        void qc.invalidateQueries({ queryKey: MEDIA_SOURCES_KEY });
      }
      // Each PATCH writes a fresh snapshot server-side (R15 contract);
      // invalidate so the Snapshots tab reflects the new entry on next read.
      qc.invalidateQueries({ queryKey: SNAPSHOTS_KEY });
      // mame-curator-1038: settings save as you edit, so say it happened.
      // One fixed id, so a burst of edits updates a single toast.
      if (!quiet) {
        toast.success(strings.settings.saved, {
          id: "config-saved",
          duration: 1500,
        });
      }
      // mame-curator-1145 §4.3: a save that ended setup mode changed every
      // answer the page holds. Waiting keeps the mutation pending until they
      // are fresh. The reply says so, because a cached answer can be out of date.
      // A new game list, listxml or reference INI is read by the save, so the
      // same holds.
      const newReference = REFERENCE_PATHS.some(
        (name) => patch.paths?.[name] !== undefined,
      );
      if (next.setup_ended || newReference) await refreshEverything(qc);
    },
    onError: (err) => {
      if (!quiet) toastApiError(err);
    },
  });
}

export function useSnapshots() {
  return useApiQuery<SnapshotsListing>(
    SNAPSHOTS_KEY,
    "/api/config/snapshots",
    SnapshotsListingSchema,
  );
}

export function useSnapshotRestore() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiRequest<AppConfigResponse>(
        `/api/config/snapshots/${encodeURIComponent(id)}/restore`,
        AppConfigResponseSchema,
        { method: "POST" },
      ),
    // mame-curator-1145 INV-15: a restore replaces most of what the page holds.
    onSuccess: async (next) => {
      await storeReply(qc, next);
      await refreshEverything(qc);
    },
    onError: toastApiError,
  });
}

// R18 export + R19 import: the server (`api/routes/backup.py`) takes and
// returns the whole `ConfigExportBundle` as JSON.
export function useConfigExport() {
  return useMutation({
    mutationFn: () =>
      apiRequest<ConfigExportBundle>(
        "/api/config/export",
        ConfigExportBundleSchema,
        { method: "POST" },
      ),
  });
}

export function useConfigImport() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (bundle: ConfigExportBundle) =>
      apiRequest<AppConfigResponse>(
        "/api/config/import",
        AppConfigResponseSchema,
        { method: "POST", body: bundle },
      ),
    // mame-curator-1145 INV-15: an import replaces most of what the page holds.
    onSuccess: async (next) => {
      await storeReply(qc, next);
      await refreshEverything(qc);
    },
  });
}
