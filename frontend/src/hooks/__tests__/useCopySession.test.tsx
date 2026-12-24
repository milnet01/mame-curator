/**
 * A copy followed from its start to its end over the event stream.
 */
import { describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { useCopySession } from "../useCopySession";
import { strings } from "@/strings";
import {
  MockEventSource,
  renderWithClient,
  serveCopySession,
} from "./_copySessionFixtures";

serveCopySession();

describe("useCopySession", () => {
  it("starts in null state", () => {
    const { result } = renderHook(() => useCopySession(), {
      wrapper: renderWithClient(),
    });
    expect(result.current.state).toBeNull();
  });

  it("after start() + job_started SSE event, state.jobId and state.state populate", async () => {
    const { result } = renderHook(() => useCopySession(), {
      wrapper: renderWithClient(),
    });
    act(() => {
      result.current.start({
        selected_names: ["pacman"],
        conflict_strategy: "CANCEL",
        append_decisions: {},
      });
    });
    await waitFor(() => expect(MockEventSource.instances).toHaveLength(1));
    act(() => {
      MockEventSource.instances[0].emit({
        event: "job_started",
        payload: { files_total: 1, bytes_total: 1024 },
        ts: new Date().toISOString(),
      });
    });
    await waitFor(() => {
      expect(result.current.state?.jobId).toBe("job-123");
      expect(result.current.state?.state).toBe("running");
      expect(result.current.state?.filesTotal).toBe(1);
    });
  });

  it("file_started + file_progress events update currentFile and filesDone", async () => {
    const { result } = renderHook(() => useCopySession(), {
      wrapper: renderWithClient(),
    });
    act(() => {
      result.current.start({
        selected_names: ["pacman"],
        conflict_strategy: "CANCEL",
        append_decisions: {},
      });
    });
    await waitFor(() => expect(MockEventSource.instances).toHaveLength(1));
    act(() => {
      const es = MockEventSource.instances[0];
      es.emit({
        event: "job_started",
        payload: { files_total: 1, bytes_total: 1024 },
        ts: new Date().toISOString(),
      });
      es.emit({
        event: "file_started",
        payload: { short_name: "pacman" },
        ts: new Date().toISOString(),
      });
      es.emit({
        event: "file_progress",
        payload: { files_done: 1, bytes_done: 1024 },
        ts: new Date().toISOString(),
      });
    });
    await waitFor(() => {
      expect(result.current.state?.filesDone).toBe(1);
      expect(result.current.state?.currentFile).toBe("pacman");
    });
  });

  // mame-curator-1103 F1: file_finished must count toward filesDone by
  // READING payload.files_done, not by incrementing a local per-event
  // counter. Investigation: "useCopySession never counts done files.
  // file_progress carries no files_done, and the hook ignores
  // file_finished." Pre-fix, `case 'file_finished':` falls through to
  // `default: return prev` — the event is silently dropped and filesDone
  // never advances on it.
  //
  // The second file_finished jumps files_done straight from 1 to 3 (not
  // to 2) on purpose: an SSE reconnect replays history, and a fix that
  // increments a local counter once per received file_finished event
  // (instead of adopting the payload's own running count) would
  // double-count on replay and diverge from the server's true total.
  // Asserting filesDone === 3 after a payload of files_done: 3 catches
  // that route; asserting === 2 after two events would not.
  it("file_finished event with files_done sets state.filesDone (mame-curator-1103 F1)", async () => {
    const { result } = renderHook(() => useCopySession(), {
      wrapper: renderWithClient(),
    });
    act(() => {
      result.current.start({
        selected_names: ["pacman"],
        conflict_strategy: "CANCEL",
        append_decisions: {},
      });
    });
    await waitFor(() => expect(MockEventSource.instances).toHaveLength(1));
    const es = MockEventSource.instances[0];
    act(() => {
      es.emit({
        event: "job_started",
        payload: { files_total: 3, bytes_total: 1024 },
        ts: new Date().toISOString(),
      });
      es.emit({
        event: "file_finished",
        payload: { short_name: "pacman", files_done: 1, bytes: 1024 },
        ts: new Date().toISOString(),
      });
    });
    await waitFor(() => {
      expect(result.current.state?.filesDone).toBe(1);
    });
    act(() => {
      es.emit({
        event: "file_finished",
        payload: { short_name: "galaga", files_done: 3, bytes: 1024 },
        ts: new Date().toISOString(),
      });
    });
    await waitFor(() => {
      expect(result.current.state?.filesDone).toBe(3);
    });
  });

  // mame-curator-1110: the server sends bios_warning as {name, kind, count}
  // (api/jobs.py JobManager.start). Pre-fix the hook read payload.message,
  // which never exists, so every warning rendered as a bare "BIOS warning".
  it("bios_warning names the machine and the reason (mame-curator-1110)", async () => {
    const { result } = renderHook(() => useCopySession(), {
      wrapper: renderWithClient(),
    });
    act(() => {
      result.current.start({
        selected_names: ["sf2"],
        conflict_strategy: "CANCEL",
        append_decisions: {},
      });
    });
    await waitFor(() => expect(MockEventSource.instances).toHaveLength(1));
    const es = MockEventSource.instances[0];
    act(() => {
      es.emit({
        event: "bios_warning",
        payload: { name: "sf2", kind: "missing_from_listxml" },
        ts: new Date().toISOString(),
      });
    });
    await waitFor(() => {
      expect(result.current.state?.warnings).toEqual([
        strings.copy.biosWarning("sf2", "missing_from_listxml"),
      ]);
    });
    expect(result.current.state?.warnings[0]).toContain("sf2");
  });

  it("keeps the count of BIOS files job_finished says were missing", async () => {
    const { result } = renderHook(() => useCopySession(), {
      wrapper: renderWithClient(),
    });
    act(() => {
      result.current.start({
        selected_names: ["sf2"],
        conflict_strategy: "CANCEL",
        append_decisions: {},
      });
    });
    await waitFor(() => expect(MockEventSource.instances).toHaveLength(1));
    act(() => {
      MockEventSource.instances[0].emit({
        event: "job_finished",
        payload: { status: "OK", bios_missing: 2 },
        ts: new Date().toISOString(),
      });
    });
    await waitFor(() => expect(result.current.state?.biosMissing).toBe(2));
  });

  it("keeps the count of games job_finished says were missing", async () => {
    // mame-curator-1164: a skipped game still ends OK, so only this says so.
    const { result } = renderHook(() => useCopySession(), {
      wrapper: renderWithClient(),
    });
    act(() => {
      result.current.start({
        selected_names: ["sf2"],
        conflict_strategy: "CANCEL",
        append_decisions: {},
      });
    });
    await waitFor(() => expect(MockEventSource.instances).toHaveLength(1));
    act(() => {
      MockEventSource.instances[0].emit({
        event: "job_finished",
        payload: { status: "OK", bios_missing: 0, games_missing: 3 },
        ts: new Date().toISOString(),
      });
    });
    await waitFor(() => expect(result.current.state?.gamesMissing).toBe(3));
  });

  it("job_finished closes the SSE source and flips state to finished", async () => {
    const { result } = renderHook(() => useCopySession(), {
      wrapper: renderWithClient(),
    });
    act(() => {
      result.current.start({
        selected_names: ["pacman"],
        conflict_strategy: "CANCEL",
        append_decisions: {},
      });
    });
    await waitFor(() => expect(MockEventSource.instances).toHaveLength(1));
    const es = MockEventSource.instances[0];
    act(() => {
      es.emit({
        event: "job_finished",
        payload: {},
        ts: new Date().toISOString(),
      });
    });
    await waitFor(() => {
      expect(result.current.state?.state).toBe("finished");
      expect(es.closed).toBe(true);
    });
  });

  it("reset() clears state and closes any open SSE", async () => {
    const { result } = renderHook(() => useCopySession(), {
      wrapper: renderWithClient(),
    });
    act(() => {
      result.current.start({
        selected_names: ["pacman"],
        conflict_strategy: "CANCEL",
        append_decisions: {},
      });
    });
    await waitFor(() => expect(MockEventSource.instances).toHaveLength(1));
    act(() => result.current.reset());
    expect(result.current.state).toBeNull();
    expect(MockEventSource.instances[0].closed).toBe(true);
  });

  // FP24-H: a second start() call before the first stream terminates
  // must close the orphan stream so it doesn't keep dispatching events
  // into a hook whose state has moved on.
  it("a second start() closes the previous stream", async () => {
    const { result } = renderHook(() => useCopySession(), {
      wrapper: renderWithClient(),
    });
    act(() => {
      result.current.start({
        selected_names: ["a"],
        conflict_strategy: "CANCEL",
        append_decisions: {},
      });
    });
    await waitFor(() => expect(MockEventSource.instances).toHaveLength(1));
    act(() => {
      result.current.start({
        selected_names: ["b"],
        conflict_strategy: "CANCEL",
        append_decisions: {},
      });
    });
    await waitFor(() => expect(MockEventSource.instances).toHaveLength(2));
    expect(MockEventSource.instances[0].closed).toBe(true);
  });

  // FP24-I: onerror with a transient (CONNECTING) readyState means the
  // browser is auto-reconnecting; we must not unconditionally close.
  it("transient SSE error does NOT close the stream", async () => {
    const { result } = renderHook(() => useCopySession(), {
      wrapper: renderWithClient(),
    });
    act(() => {
      result.current.start({
        selected_names: ["pacman"],
        conflict_strategy: "CANCEL",
        append_decisions: {},
      });
    });
    await waitFor(() => expect(MockEventSource.instances).toHaveLength(1));
    const es = MockEventSource.instances[0];
    act(() => es.emitTransientError());
    expect(es.closed).toBe(false);
  });

  it("terminal SSE error (readyState=CLOSED) closes the stream", async () => {
    const { result } = renderHook(() => useCopySession(), {
      wrapper: renderWithClient(),
    });
    act(() => {
      result.current.start({
        selected_names: ["pacman"],
        conflict_strategy: "CANCEL",
        append_decisions: {},
      });
    });
    await waitFor(() => expect(MockEventSource.instances).toHaveLength(1));
    const es = MockEventSource.instances[0];
    act(() => es.emitTerminalError());
    expect(es.closed).toBe(true);
  });

  // FP24-K: malformed SSE data must not crash the hook.
  it("malformed SSE payload is logged and discarded, hook state intact", async () => {
    const consoleWarn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const { result } = renderHook(() => useCopySession(), {
        wrapper: renderWithClient(),
      });
      act(() => {
        result.current.start({
          selected_names: ["pacman"],
          conflict_strategy: "CANCEL",
          append_decisions: {},
        });
      });
      await waitFor(() => expect(MockEventSource.instances).toHaveLength(1));
      const es = MockEventSource.instances[0];
      // FP31: emit job_started first so `state.state === 'running'` is
      // the established precondition, not an implicit side effect of
      // `start()`. The malformed-payload contract is then unambiguous:
      // a bad message after a real running state must not flip state to
      // null / 'idle' / 'errored'.
      act(() =>
        es.emit({
          event: "job_started",
          payload: {
            job_id: "j1",
            files_total: 1,
            bytes_total: 1024,
            started_at: new Date().toISOString(),
          },
          ts: new Date().toISOString(),
        }),
      );
      await waitFor(() => expect(result.current.state?.state).toBe("running"));
      // Send raw garbage that JSON.parse throws on
      act(() => es.emitRaw("{not_json"));
      // State stays running (it never crashed)
      expect(result.current.state?.state).toBe("running");
      expect(consoleWarn).toHaveBeenCalled();
    } finally {
      consoleWarn.mockRestore();
    }
  });
});
