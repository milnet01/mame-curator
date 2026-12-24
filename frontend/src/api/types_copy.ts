/**
 * API types for a copy, its history and the activity log.
 * `types.ts` says how they are kept true.
 */

export type ConflictStrategy = "APPEND" | "OVERWRITE" | "CANCEL";

export type AppendDecisionKind =
  "KEEP_EXISTING" | "REPLACE" | "REPLACE_AND_RECYCLE";

export interface AppendDecision {
  kind: AppendDecisionKind;
  replaces: string | null;
}

export type CopyReportStatus =
  | "OK"
  | "CANCELLED"
  | "CANCELLED_PLAYLIST_CONFLICT"
  | "PARTIAL_FAILURE"
  | "ERROR";

export interface CopyJobRequest {
  selected_names: string[];
  conflict_strategy: ConflictStrategy;
  append_decisions: Record<string, AppendDecision>;
}

export interface DryRunReport {
  counts: Record<string, number>;
  summary: Record<string, unknown>;
}

export interface JobAccepted {
  job_id: string;
}

export type JobState =
  "running" | "paused" | "terminating" | "finished" | "aborted";

export interface JobStatus {
  job_id: string;
  state: JobState;
  started_at: Date;
  files_done: number;
  files_total: number;
  bytes_done: number;
  bytes_total: number;
}

export type JobEventName =
  | "job_started"
  | "file_started"
  | "file_progress"
  | "file_finished"
  | "paused"
  | "resumed"
  | "bios_warning"
  | "job_finished"
  | "job_aborted";

export interface JobEvent {
  event: JobEventName;
  payload: Record<string, unknown>;
  ts: Date;
}

export interface CopyAbortRequest {
  recycle_partial: boolean;
}

export interface HistoryItem {
  job_id: string;
  started_at: Date;
  finished_at: Date;
  status: CopyReportStatus;
  succeeded: number;
  failed: number;
  bytes_copied: number;
}

export interface HistoryListing {
  items: HistoryItem[];
  page: number;
  page_size: number;
  total: number;
}

export type CopyOutcomeStatus =
  | "SUCCEEDED"
  | "SKIPPED_IDEMPOTENT"
  | "SKIPPED_MISSING_SOURCE"
  | "SKIPPED_EXISTING_VERSION"
  | "FAILED";

/** mame-curator-1199: one name behind a copy's skipped or failed count. */
export interface CopyName {
  short_name: string;
  role: "winner" | "bios";
  status: CopyOutcomeStatus;
  error: string | null;
}

export interface CopyNames {
  skipped: CopyName[];
  failed: CopyName[];
}

export interface ActivityPage {
  items: Record<string, unknown>[];
  page: number;
  page_size: number;
  total: number;
}
