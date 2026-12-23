/**
 * mame-curator-1291 (13.2): a copy running on the server is taken up even when
 * the first check for it fails, so it is never left with no controls.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { toast } from "sonner";

import { http, HttpResponse, server } from "@/test/handlers";
import { makeClientWrapper } from "@/test/renderWithClient";
import { strings } from "@/strings";
import { RETAKE_RETRY_MS, useCopySession } from "../useCopySession";

vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));

class MockEventSource {
  static CLOSED = 2;
  readyState = 1;
  close() {
    this.readyState = MockEventSource.CLOSED;
  }
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.stubGlobal("EventSource", MockEventSource);
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.mocked(toast.error).mockClear();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** Fails the first `failures` checks, then reports a running copy. */
function serveCurrent(failures: number) {
  const asked = { times: 0 };
  server.use(
    http.get("/api/copy/current", () => {
      asked.times += 1;
      if (asked.times <= failures) {
        return HttpResponse.json(
          { code: "boom", detail: "restarting", fields: [] },
          { status: 500 },
        );
      }
      return HttpResponse.json({
        job_id: "job-left",
        state: "running",
        started_at: "2026-12-04T09:00:00Z",
        files_done: 1,
        files_total: 4,
        bytes_done: 10,
        bytes_total: 40,
      });
    }),
  );
  return asked;
}

const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

describe("useCopySession when the check for a running copy fails", () => {
  it("says so once, and asks again until it is answered", async () => {
    const asked = serveCurrent(2);
    const { result } = renderHook(() => useCopySession(), {
      wrapper: makeClientWrapper(),
    });
    await vi.waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        strings.copy.checkFailed,
        expect.anything(),
      ),
    );
    expect(result.current.state).toBeNull();
    await wait(RETAKE_RETRY_MS);
    await vi.waitFor(() => expect(asked.times).toBe(2));
    await wait(RETAKE_RETRY_MS);
    await vi.waitFor(() =>
      expect(result.current.state?.jobId).toBe("job-left"),
    );
    expect(toast.error).toHaveBeenCalledOnce();
  });

  it("stops asking once the page has gone", async () => {
    const asked = serveCurrent(Infinity);
    const { unmount } = renderHook(() => useCopySession(), {
      wrapper: makeClientWrapper(),
    });
    await vi.waitFor(() => expect(toast.error).toHaveBeenCalled());
    unmount();
    await wait(RETAKE_RETRY_MS * 3);
    expect(asked.times).toBe(1);
  });
});
