import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/api/client";
import {
  DryRunReportSchema,
  type CopyJobRequest,
  type DryRunReport,
} from "@/api/types";

/**
 * POST /api/copy/dry-run: what a copy would do, without copying.
 *
 * The server (``api/routes/copy.py``) takes a ``CopyJobRequest``
 * (``selected_names`` + conflict strategy + per-name append decisions)
 * and returns a ``DryRunReport`` with counts (selected / bios /
 * bios_missing_source / missing_source / already_copied / new / not_in_playlist)
 * and summary (dest_writable /
 * free_space_gap_bytes / existing_playlist).
 *
 * The Library sends the cart's games; the guide sends the games it chose.
 */
export function useDryRun() {
  return useMutation({
    mutationFn: (req: CopyJobRequest) =>
      apiRequest<DryRunReport>("/api/copy/dry-run", DryRunReportSchema, {
        method: "POST",
        body: req,
      }),
  });
}
