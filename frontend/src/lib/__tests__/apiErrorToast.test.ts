import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/api/client";
import { strings } from "@/strings";
import {
  _apiErrorToastDedupSizeForTests,
  _resetApiErrorToastDedupForTests,
  apiErrorMessage,
  ERROR_TOAST,
  toastApiError,
} from "../apiErrorToast";

vi.mock("sonner", () => ({
  toast: {
    error: vi.fn(),
  },
}));

import { toast } from "sonner";

beforeEach(() => {
  vi.mocked(toast.error).mockClear();
  _resetApiErrorToastDedupForTests();
});

afterEach(() => {
  vi.useRealTimers();
});

const rejected = (fields: { loc: string; msg: string; type: string }[]) =>
  new ApiError({ code: "config_invalid", detail: "raw", fields }, 422);

describe("apiErrorMessage: a refused setting", () => {
  it("names the path the server refused, in plain words", () => {
    expect(
      apiErrorMessage(
        rejected([
          {
            loc: "paths.retroarch_playlist",
            msg: "parent directory does not exist",
            type: "path_not_found",
          },
          {
            loc: "paths.dest_roms",
            msg: "path does not exist",
            type: "path_not_found",
          },
        ]),
      ),
    ).toBe(
      `${strings.errors.rejectedPath["paths.retroarch_playlist"]} ${strings.errors.rejectedPath["paths.dest_roms"]}`,
    );
  });

  it("shows the API's own message for any other refusal", () => {
    expect(
      apiErrorMessage(
        rejected([
          { loc: "paths.dest_roms", msg: "not a string", type: "string_type" },
        ]),
      ),
    ).toBe("not a string");
  });

  it("promises nothing below itself when no field came with it", () => {
    expect(apiErrorMessage(rejected([]))).toBe(
      strings.errors.byCode.config_invalid,
    );
    expect(strings.errors.byCode.config_invalid).not.toMatch(/below/);
  });

  it("toasts the same words", () => {
    const err = rejected([
      { loc: "paths.dest_roms", msg: "gone", type: "path_not_found" },
    ]);
    toastApiError(err);
    expect(vi.mocked(toast.error)).toHaveBeenCalledWith(
      apiErrorMessage(err),
      expect.objectContaining(ERROR_TOAST),
    );
  });
});

describe("apiErrorMessage: a folder outside what the app may use", () => {
  it("points to the Browse button Settings has, not a control it lacks", () => {
    const words = apiErrorMessage(
      new ApiError({ code: "fs_sandboxed", detail: "raw", fields: [] }, 403),
    );
    expect(words).toContain(strings.settings.fsBrowserBrowse);
    expect(words).not.toContain("Settings → Paths");
  });
});

describe("toastApiError", () => {
  it("uses byCode-friendly copy when ApiError.code is mapped", () => {
    toastApiError(
      new ApiError(
        { code: "session_name_invalid", detail: "raw", fields: [] },
        422,
      ),
    );
    expect(vi.mocked(toast.error)).toHaveBeenCalledWith(
      expect.stringContaining("Session names must start"),
      expect.objectContaining(ERROR_TOAST),
    );
  });

  it("falls back to ApiError.detail when code is unmapped", () => {
    toastApiError(
      new ApiError(
        { code: "unmapped_test_code", detail: "detail-text", fields: [] },
        500,
      ),
    );
    expect(vi.mocked(toast.error)).toHaveBeenCalledWith(
      "detail-text",
      expect.objectContaining(ERROR_TOAST),
    );
  });

  it('uses networkTitle + body for ApiError code "network"', () => {
    toastApiError(
      new ApiError({ code: "network", detail: "fetch failed", fields: [] }, -1),
    );
    expect(vi.mocked(toast.error)).toHaveBeenCalledWith(
      expect.stringContaining("Connection problem"),
      expect.objectContaining({ description: expect.any(String) }),
    );
  });

  it("uses genericTitle on non-ApiError throw", () => {
    toastApiError(new Error("boom"));
    expect(vi.mocked(toast.error)).toHaveBeenCalledWith(
      expect.stringContaining("Something went wrong"),
      expect.objectContaining(ERROR_TOAST),
    );
  });

  // FP25-G: cold-start outage burst suppression
  it("FP25-G: dedups identical ApiError bursts within the 1500 ms window", () => {
    const err = new ApiError(
      { code: "network", detail: "fetch failed", fields: [] },
      -1,
    );
    // 9-call burst (mimics LibraryPage cold-start fan-out).
    for (let i = 0; i < 9; i++) toastApiError(err);
    expect(vi.mocked(toast.error)).toHaveBeenCalledTimes(1);
  });

  it("FP25-G: re-toasts identical ApiError after the dedup window expires", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-05-11T12:00:00Z"));
    const err = new ApiError(
      { code: "session_name_invalid", detail: "raw", fields: [] },
      422,
    );
    toastApiError(err);
    expect(vi.mocked(toast.error)).toHaveBeenCalledTimes(1);

    // Advance > 1500 ms — the next call must toast again.
    vi.setSystemTime(new Date("2026-05-11T12:00:02Z"));
    toastApiError(err);
    expect(vi.mocked(toast.error)).toHaveBeenCalledTimes(2);
  });

  it("FP25-G: distinct (code, detail) pairs are NOT collapsed", () => {
    toastApiError(
      new ApiError(
        { code: "session_name_invalid", detail: "raw-1", fields: [] },
        422,
      ),
    );
    toastApiError(
      new ApiError(
        { code: "override_not_found", detail: "raw-2", fields: [] },
        404,
      ),
    );
    // Two different (code, detail) keys → two toasts.
    expect(vi.mocked(toast.error)).toHaveBeenCalledTimes(2);
  });

  it("FP25-G: non-ApiError generic burst collapses to one toast", () => {
    for (let i = 0; i < 5; i++) toastApiError(new Error(`boom-${i}`));
    expect(vi.mocked(toast.error)).toHaveBeenCalledTimes(1);
  });
});

describe("apiErrorMessage: a copy refused over names", () => {
  it("says which names the library no longer holds", () => {
    const err = new ApiError(
      {
        code: "copy_names_unknown",
        detail: "raw",
        fields: [
          { loc: "selected_names", msg: "gone1", type: "unknown_game" },
          { loc: "selected_names", msg: "gone2", type: "unknown_game" },
        ],
      },
      422,
    );

    expect(apiErrorMessage(err)).toBe(
      `${strings.errors.byCode.copy_names_unknown} gone1, gone2`,
    );
  });
});

// mame-curator-1282 (RC30-08-6): an error's words can carry a path or a
// name, so the memory of recent errors drops what is past its window.
describe("toastApiError: its memory of recent errors", () => {
  it("forgets errors older than the window", () => {
    vi.useFakeTimers();
    const fail = (detail: string) =>
      toastApiError(new ApiError({ code: "boom", detail, fields: [] }, 500));
    for (const detail of ["a", "b", "c"]) fail(detail);
    expect(_apiErrorToastDedupSizeForTests()).toBe(3);
    vi.advanceTimersByTime(2_000);
    fail("d");
    expect(_apiErrorToastDedupSizeForTests()).toBe(1);
  });
});
