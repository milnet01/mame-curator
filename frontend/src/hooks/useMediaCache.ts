import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/api/client";
import {
  MediaCacheClearedSchema,
  MediaCacheUsageSchema,
  type MediaCacheCleared,
  type MediaCacheUsage,
} from "@/api/types";
import { useApiQuery } from "./useApi";

const KEY = ["media", "cache"] as const;
const URL = "/api/media/cache";

/**
 * mame-curator-1260: how much the app has downloaded. `cacheDir` is the saved
 * setting, in the key so a new folder is measured at once. Never fresh, since
 * every picture shown can add a file. Silent: the section says a failure.
 */
export function useMediaCacheUsage(cacheDir: string) {
  return useApiQuery<MediaCacheUsage>(
    [...KEY, cacheDir],
    URL,
    MediaCacheUsageSchema,
    { staleTime: 0, meta: { silent: true } },
  );
}

/** Deletes the downloaded files. The section says the outcome, so no toast. */
export function useClearMediaCache() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiRequest<MediaCacheCleared>(URL, MediaCacheClearedSchema, {
        method: "DELETE",
      }),
    // Settled, not succeeded: a clear that broke off may have deleted some.
    onSettled: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}
