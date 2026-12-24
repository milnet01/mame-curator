/**
 * A stand-in for the copy's event stream, and a server that accepts every order.
 */
import { afterEach, beforeEach, expect, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { server, http, HttpResponse } from "@/test/handlers";
import { makeClientWrapper } from "@/test/renderWithClient";
import { useCopySession } from "../useCopySession";

// jsdom has no native EventSource.
export class MockEventSource {
  static CONNECTING = 0;
  static OPEN = 1;
  static CLOSED = 2;
  static instances: MockEventSource[] = [];
  url: string;
  onmessage: ((ev: MessageEvent) => void) | null = null;
  onerror: ((ev: Event) => void) | null = null;
  onopen: ((ev: Event) => void) | null = null;
  closed = false;
  readyState = MockEventSource.OPEN;

  constructor(url: string) {
    this.url = url;
    MockEventSource.instances.push(this);
  }

  emit(data: unknown) {
    this.onmessage?.(
      new MessageEvent("message", { data: JSON.stringify(data) }),
    );
  }

  // Helpers for FP24-I (transient drop) and FP24-K (parse error).
  emitRaw(raw: string) {
    this.onmessage?.(new MessageEvent("message", { data: raw }));
  }
  emitTransientError() {
    // Browser EventSource keeps readyState at CONNECTING during retry.
    this.readyState = MockEventSource.CONNECTING;
    this.onerror?.(new Event("error"));
  }
  emitTerminalError() {
    this.readyState = MockEventSource.CLOSED;
    this.onerror?.(new Event("error"));
  }
  emitOpen() {
    this.readyState = MockEventSource.OPEN;
    this.onopen?.(new Event("open"));
  }

  close() {
    this.closed = true;
    this.readyState = MockEventSource.CLOSED;
  }
}

export const renderWithClient = makeClientWrapper;

export async function startedSession(wrapper = renderWithClient()) {
  const hook = renderHook(() => useCopySession(), { wrapper });
  act(() => {
    hook.result.current.start({
      selected_names: ["pacman"],
      conflict_strategy: "CANCEL",
      append_decisions: {},
    });
  });
  await waitFor(() => expect(MockEventSource.instances).toHaveLength(1));
  const es = MockEventSource.instances[0];
  const send = (event: string, payload: Record<string, unknown> = {}) =>
    act(() => es.emit({ event, payload, ts: new Date().toISOString() }));
  send("job_started", { files_total: 2, bytes_total: 2048 });
  return { ...hook, es, send };
}

export const failingControl = (path: string) =>
  server.use(
    http.post(path, () =>
      HttpResponse.json(
        { code: "job_not_found", detail: "no active copy job" },
        { status: 404 },
      ),
    ),
  );

export function serveCopySession() {
  beforeEach(() => {
    vi.stubGlobal("EventSource", MockEventSource);
    MockEventSource.instances = [];

    server.use(
      http.post("/api/copy/start", () =>
        HttpResponse.json({ job_id: "job-123" }),
      ),
      http.post("/api/copy/pause", () =>
        HttpResponse.json({
          job_id: "job-123",
          state: "paused",
          started_at: "2026-05-07T20:00:00Z",
          files_done: 0,
          files_total: 1,
          bytes_done: 0,
          bytes_total: 1024,
        }),
      ),
      http.post("/api/copy/resume", () =>
        HttpResponse.json({
          job_id: "job-123",
          state: "running",
          started_at: "2026-05-07T20:00:00Z",
          files_done: 0,
          files_total: 1,
          bytes_done: 0,
          bytes_total: 1024,
        }),
      ),
      http.post("/api/copy/abort", () =>
        HttpResponse.json({
          job_id: "job-123",
          state: "terminating",
          started_at: "2026-05-07T20:00:00Z",
          files_done: 0,
          files_total: 1,
          bytes_done: 0,
          bytes_total: 1024,
        }),
      ),
    );
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
}
