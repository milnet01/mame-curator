/** mame-curator-1291: sizes in the guide use one kind of decimal point. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { strings } from "@/strings";

afterEach(() => vi.restoreAllMocks());

describe("the guide's sizes", () => {
  it("follow the browser's locale in GB as in MB", () => {
    vi.spyOn(Number.prototype, "toLocaleString").mockImplementation(function (
      this: number,
      _locale?: Intl.LocalesArgument,
      options?: Intl.NumberFormatOptions,
    ) {
      return new Intl.NumberFormat("de-DE", options).format(Number(this));
    });
    expect(strings.guide.size(1000 * 1024 ** 2)).toBe("1.000 MB");
    expect(strings.guide.size(1.5 * 1024 ** 3)).toBe("1,5 GB");
    expect(strings.guide.size(2 * 1024 ** 3)).toBe("2,0 GB");
  });
});
