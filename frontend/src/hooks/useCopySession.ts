import { useCallback, useEffect, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/api/client";
import { JobEndWarningsSchema } from "@/api/jobEndWarnings";
import { apiErrorMessage, toastError } from "@/lib/apiErrorToast";
import { strings } from "@/strings";
import {
  JobAcceptedSchema,
  JobStatusSchema,
  type CopyJobRequest,
  type JobAccepted,
  type JobStatus,
  type JobEventName,
} from "@/api/types";
import type { CopyModalState } from "@/components/library/CopyModal";

interface JobEventMsg {
  event: JobEventName;
  payload: Record<string, unknown>;
  ts: string;
}

/** The warnings an end event carries; none if it has no such list. */
function endWarnings(payload: Record<string, unknown>) {
  return JobEndWarningsSchema.safeParse(payload).data;
}

/** How long after a failed check for a running copy the next one is made. */
export const RETAKE_RETRY_MS = 5_000;

/** A job as it starts, before the stream says anything. */
function newJob(jobId: string): CopyModalState {
  return {
    jobId,
    state: "running",
    filesDone: 0,
    filesTotal: 0,
    bytesDone: 0,
    bytesTotal: 0,
    currentFile: "",
    warnings: [],
  };
}

/**
 * P15 § 4.3.3 — drives CopyModal's state from /api/copy/start +
 * /api/copy/status SSE stream.
 *
 * Event shape mirrors src/mame_curator/api/schemas.py JobEvent:
 *   { event: <literal>, payload: dict, ts: ISO8601 }
 *
 * FP27 A4: there is no /api/copy/resolve-conflict endpoint, and a conflict
 * never becomes an SSE event: the start's 409 is the only signal.
 *
 * SSE source torn down on terminal state, reset(), or unmount.
 *
 * `unsettledJob` names a job whose end this page still has to hear of, though
 * it may have ended while the page was closed (mame-curator-1304). It must not
 * change from one render to the next.
 */
export function useCopySession(unsettledJob?: () => string | null) {
  const [state, setState] = useState<CopyModalState | null>(null);
  const esRef = useRef<EventSource | null>(null);
  // FP24-J: unmounted flag so onSuccess returning AFTER an unmount
  // doesn't open an orphan stream we can't close.
  const cancelledRef = useRef(false);
  const retryTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const closeStream = useCallback(() => {
    esRef.current?.close();
    esRef.current = null;
  }, []);

  // Tear down SSE on unmount. StrictMode's rehearsal unmounts and remounts,
  // so the mount has to clear the flag again.
  useEffect(() => {
    cancelledRef.current = false;
    return () => {
      cancelledRef.current = true;
      clearTimeout(retryTimer.current);
      closeStream();
    };
  }, [closeStream]);

  // Opens the status stream; a subscriber gets the job's history first. With
  // `wanted`, nothing shows unless the history is that job's.
  const openStream = useCallback(
    (wanted?: string) => {
      const es = new EventSource("/api/copy/status");
      es.onmessage = (ev: MessageEvent) => {
        // FP24-K: malformed SSE data must not crash the hook (React
        // doesn't catch synchronous exceptions inside event-handler
        // listeners).
        let parsed: JobEventMsg | null;
        try {
          parsed = JSON.parse(ev.data as string) as JobEventMsg | null;
        } catch (err) {
          console.warn("useCopySession: discarded malformed SSE event", err);
          return;
        }
        if (!parsed?.payload) {
          console.warn("useCopySession: discarded malformed SSE event", parsed);
          return;
        }
        const msg = parsed;
        // The server streams the current or last job, which after a restart or a
        // copy from another tab is not the one followed here.
        const streamed =
          msg.event === "job_started"
            ? (msg.payload.job_id as string | undefined)
            : undefined;
        if (wanted !== undefined && streamed !== undefined) {
          if (streamed !== wanted) {
            closeStream();
            return;
          }
          setState((current) => current ?? newJob(wanted));
        }
        setState((current) => {
          if (!current) return current;
          // None of another job's events may be taken for this one's.
          if (streamed !== undefined && streamed !== current.jobId) {
            closeStream();
            return { ...current, connection: "lost" };
          }
          const prev = current.connection
            ? { ...current, connection: undefined }
            : current;
          switch (msg.event) {
            case "job_started":
              // A reconnect replays history from here, so this is no state
              // change, and the warnings are about to be sent again.
              return {
                ...prev,
                warnings: [],
                filesTotal:
                  (msg.payload.files_total as number | undefined) ??
                  prev.filesTotal,
                bytesTotal:
                  (msg.payload.bytes_total as number | undefined) ??
                  prev.bytesTotal,
              };
            case "file_started":
              return {
                ...prev,
                currentFile:
                  (msg.payload.short_name as string | undefined) ??
                  (msg.payload.name as string | undefined) ??
                  prev.currentFile,
              };
            case "file_progress":
              return {
                ...prev,
                filesDone:
                  (msg.payload.files_done as number | undefined) ??
                  prev.filesDone,
                bytesDone:
                  (msg.payload.bytes_done as number | undefined) ??
                  prev.bytesDone,
              };
            // A replay's paused or resumed cannot undo an accepted abort.
            case "paused":
              return prev.state === "terminating"
                ? prev
                : { ...prev, state: "paused" };
            case "resumed":
              return prev.state === "terminating"
                ? prev
                : { ...prev, state: "running" };
            case "bios_warning":
              return {
                ...prev,
                // mame-curator-1110: the server sends {name, kind, count}
                // (api/jobs.py JobManager.start), never a message.
                warnings: [
                  ...prev.warnings,
                  // One event for each kind of problem: the first game and how many.
                  Number(msg.payload.count ?? 1) > 1
                    ? strings.copy.biosUnknownFor(Number(msg.payload.count))
                    : strings.copy.biosWarning(
                        String(msg.payload.name ?? "?"),
                        String(msg.payload.kind ?? "unknown"),
                      ),
                ],
              };
            case "job_finished":
              closeStream();
              return {
                ...prev,
                state: "finished",
                finishedStatus: msg.payload.status as string | undefined,
                biosMissing: msg.payload.bios_missing as number | undefined,
                gamesMissing: msg.payload.games_missing as number | undefined,
                endWarnings: endWarnings(msg.payload),
              };
            case "job_aborted":
              closeStream();
              return {
                ...prev,
                state: "aborted",
                abortReason: msg.payload.reason as string | undefined,
                endWarnings: endWarnings(msg.payload),
              };
            case "file_finished":
              // mame-curator-1103: the server's job-wide count, not a local
              // tally, so a reconnect replay cannot double-count.
              return {
                ...prev,
                filesDone:
                  (msg.payload.files_done as number | undefined) ??
                  prev.filesDone,
              };
            default:
              return prev;
          }
        });
      };
      // FP24-I: only close on a terminal failure (readyState===CLOSED).
      // Browsers auto-reconnect on transient drops with readyState
      // back at CONNECTING; closing in that state defeats reconnect.
      es.onerror = () => {
        const closed = es.readyState === EventSource.CLOSED;
        if (closed) closeStream();
        setState(
          (prev) =>
            prev && { ...prev, connection: closed ? "lost" : "reconnecting" },
        );
      };
      es.onopen = () => {
        setState((prev) => prev && { ...prev, connection: undefined });
      };
      esRef.current = es;
    },
    [closeStream],
  );

  // mame-curator-1158: a copy left running or paused, by the top menu or
  // Back, is still on the server. Take it up again, so its Pause, Resume and
  // Stop are back; a copy started meanwhile keeps its own state.
  // A failed check is made again until it is answered, or a copy still running
  // would be left with no controls.
  const retake = useCallback(() => {
    const ask = (repeat: boolean) => {
      apiRequest<JobStatus | null>(
        "/api/copy/current",
        JobStatusSchema.nullable(),
      )
        .then((job) => {
          if (cancelledRef.current || esRef.current) return;
          if (!job) {
            const wanted = unsettledJob?.();
            if (wanted) openStream(wanted);
            return;
          }
          if (job.state === "finished" || job.state === "aborted") return;
          setState(
            (prev) =>
              prev ?? {
                jobId: job.job_id,
                state: job.state,
                filesDone: job.files_done,
                filesTotal: job.files_total,
                bytesDone: job.bytes_done,
                bytesTotal: job.bytes_total,
                currentFile: "",
                warnings: [],
              },
          );
          openStream();
        })
        .catch((err: unknown) => {
          console.warn("useCopySession: could not ask for a running copy", err);
          if (cancelledRef.current || esRef.current) return;
          if (!repeat) toastError(strings.copy.checkFailed);
          clearTimeout(retryTimer.current);
          retryTimer.current = setTimeout(() => ask(true), RETAKE_RETRY_MS);
        });
    };
    ask(false);
  }, [openStream, unsettledJob]);
  useEffect(retake, [retake]);

  const controlFailed = (words: string, err: unknown) =>
    setState(
      (prev) =>
        prev && {
          ...prev,
          controlError: `${words} ${apiErrorMessage(err)}`,
        },
    );
  const clearControlError = () =>
    setState((prev) => prev && { ...prev, controlError: undefined });

  const startMutation = useMutation({
    mutationFn: (req: CopyJobRequest) =>
      apiRequest<JobAccepted>("/api/copy/start", JobAcceptedSchema, {
        method: "POST",
        body: req,
      }),
    onSuccess: (data) => {
      // FP24-J: bail if the consumer unmounted during the start mutation
      // in flight; opening a fresh EventSource would leak it past the
      // component lifecycle.
      if (cancelledRef.current) return;
      // FP24-H: a second start() before the first stream terminates
      // must close the orphan stream so it doesn't keep dispatching
      // events into a hook whose state has moved on.
      closeStream();
      setState(newJob(data.job_id));
      openStream();
    },
  });

  const pauseMutation = useMutation({
    mutationFn: () =>
      apiRequest<JobStatus>("/api/copy/pause", JobStatusSchema, {
        method: "POST",
      }),
    onMutate: clearControlError,
    onError: (err) => controlFailed(strings.copy.pauseFailed, err),
  });

  const resumeMutation = useMutation({
    mutationFn: () =>
      apiRequest<JobStatus>("/api/copy/resume", JobStatusSchema, {
        method: "POST",
      }),
    onMutate: clearControlError,
    onError: (err) => controlFailed(strings.copy.resumeFailed, err),
  });

  const abortMutation = useMutation({
    mutationFn: (req: { recycle_partial: boolean }) =>
      apiRequest<JobStatus>("/api/copy/abort", JobStatusSchema, {
        method: "POST",
        body: req,
      }),
    onMutate: clearControlError,
    onError: (err) => controlFailed(strings.copy.abortFailed, err),
    // No event says this, and the job may have ended before the reply came.
    onSuccess: () =>
      setState((prev) =>
        prev?.state === "running" || prev?.state === "paused"
          ? { ...prev, state: "terminating" }
          : prev,
      ),
  });

  const reset = useCallback(() => {
    closeStream();
    setState(null);
  }, [closeStream]);

  return {
    state,
    start: startMutation.mutate,
    /** As `start`, but its promise settles even after the page has gone. */
    startAsync: startMutation.mutateAsync,
    isStarting: startMutation.isPending,
    pause: pauseMutation.mutate,
    resume: resumeMutation.mutate,
    abort: abortMutation.mutate,
    reset,
    /** Asks for a copy still on the server and takes it up (mame-curator-1282). */
    retake,
  };
}
