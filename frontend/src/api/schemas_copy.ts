/**
 * Runtime checks for a copy, its history and the activity log.
 * `schemas.ts` says how they are used.
 */
import { z } from "zod";

import { zDateTime } from "./schemas_datetime";

export const ConflictStrategySchema = z.enum(["APPEND", "OVERWRITE", "CANCEL"]);

export const AppendDecisionKindSchema = z.enum([
  "KEEP_EXISTING",
  "REPLACE",
  "REPLACE_AND_RECYCLE",
]);

export const AppendDecisionSchema = z
  .object({
    kind: AppendDecisionKindSchema,
    replaces: z.string().nullable(),
  })
  .strict();

export const CopyReportStatusSchema = z.enum([
  "OK",
  "CANCELLED",
  "CANCELLED_PLAYLIST_CONFLICT",
  "PARTIAL_FAILURE",
  "ERROR",
]);

export const CopyJobRequestSchema = z
  .object({
    selected_names: z.array(z.string()),
    conflict_strategy: ConflictStrategySchema,
    append_decisions: z.record(z.string(), AppendDecisionSchema),
  })
  .strict();

export const DryRunReportSchema = z
  .object({
    counts: z.record(z.string(), z.number().int()),
    summary: z.record(z.string(), z.unknown()),
  })
  .strict();

export const JobAcceptedSchema = z.object({ job_id: z.string() }).strict();

export const JobStateSchema = z.enum([
  "running",
  "paused",
  "terminating",
  "finished",
  "aborted",
]);

export const JobStatusSchema = z
  .object({
    job_id: z.string(),
    state: JobStateSchema,
    started_at: zDateTime,
    files_done: z.number().int(),
    files_total: z.number().int(),
    bytes_done: z.number().int(),
    bytes_total: z.number().int(),
  })
  .strict();

export const JobEventNameSchema = z.enum([
  "job_started",
  "file_started",
  "file_progress",
  "file_finished",
  "paused",
  "resumed",
  "bios_warning",
  "job_finished",
  "job_aborted",
]);

export const JobEventSchema = z
  .object({
    event: JobEventNameSchema,
    payload: z.record(z.string(), z.unknown()),
    ts: zDateTime,
  })
  .strict();

export const CopyAbortRequestSchema = z
  .object({ recycle_partial: z.boolean() })
  .strict();

export const HistoryItemSchema = z
  .object({
    job_id: z.string(),
    started_at: zDateTime,
    finished_at: zDateTime,
    status: CopyReportStatusSchema,
    succeeded: z.number().int(),
    failed: z.number().int(),
    bytes_copied: z.number().int(),
  })
  .strict();

export const HistoryListingSchema = z
  .object({
    items: z.array(HistoryItemSchema),
    page: z.number().int(),
    page_size: z.number().int(),
    total: z.number().int(),
  })
  .strict();

export const CopyNameSchema = z
  .object({
    short_name: z.string(),
    role: z.enum(["winner", "bios"]),
    status: z.enum([
      "SUCCEEDED",
      "SKIPPED_IDEMPOTENT",
      "SKIPPED_MISSING_SOURCE",
      "SKIPPED_EXISTING_VERSION",
      "FAILED",
    ]),
    error: z.string().nullable(),
  })
  .strict();

export const CopyNamesSchema = z
  .object({
    skipped: z.array(CopyNameSchema),
    failed: z.array(CopyNameSchema),
  })
  .strict();

export const ActivityPageSchema = z
  .object({
    items: z.array(z.record(z.string(), z.unknown())),
    page: z.number().int(),
    page_size: z.number().int(),
    total: z.number().int(),
  })
  .strict();
