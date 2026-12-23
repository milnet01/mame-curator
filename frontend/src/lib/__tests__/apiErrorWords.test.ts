/** mame-curator-1291: a refusal says what to do next, not the server's own detail. */
import { expect, it } from "vitest";
import { ApiError } from "@/api/client";
import { strings } from "@/strings";
import { apiErrorDetail, apiErrorMessage } from "../apiErrorToast";

const refusal = (code: string, status: number) =>
  new ApiError({ code, detail: "developer text", fields: [] }, status);

it.each([
  ["fs_too_wide", 403, /choose .*folder/i],
  ["activity_unreadable", 502, /activity\.jsonl.*try again/i],
])("%s is told in plain words, with a next step", (code, status, words) => {
  expect(apiErrorMessage(refusal(code, status))).toMatch(words);
});

it("a request that never got an answer is not told in the browser's own words", () => {
  const { networkBody, byCode } = strings.errors;
  expect(apiErrorDetail(refusal("network", -1), "fallback")).toBe(networkBody);
  expect(apiErrorDetail(refusal("response_not_json", 200), "fallback")).toBe(
    byCode.response_not_json,
  );
  // The server's own refusal keeps its words.
  expect(apiErrorDetail(refusal("internal", 500), "")).toBe("developer text");
});
