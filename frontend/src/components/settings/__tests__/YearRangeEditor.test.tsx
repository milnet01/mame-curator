import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { YearRangeEditor } from "../YearRangeEditor";

// DS04 T3.1: removed redundant `afterEach(() => cleanup())` — vitest
// `globals: true` enables RTL's auto-cleanup.

const bounds = { minYear: 1971, maxYear: 2026 };

describe("YearRangeEditor", () => {
  it("renders both fields with current values when set", () => {
    render(
      <YearRangeEditor
        before={1990}
        after={2010}
        onBeforeChange={() => {}}
        onAfterChange={() => {}}
        {...bounds}
      />,
    );
    expect(screen.getByLabelText("Drop games before year")).toHaveValue(1990);
    expect(screen.getByLabelText("Drop games after year")).toHaveValue(2010);
  });

  it("disables both inputs when both values are null", () => {
    render(
      <YearRangeEditor
        before={null}
        after={null}
        onBeforeChange={() => {}}
        onAfterChange={() => {}}
        {...bounds}
      />,
    );
    expect(screen.getByLabelText("Drop games before year")).toBeDisabled();
    expect(screen.getByLabelText("Drop games after year")).toBeDisabled();
  });

  it("exposes both bounds switches via role=switch", () => {
    render(
      <YearRangeEditor
        before={null}
        after={null}
        onBeforeChange={() => {}}
        onAfterChange={() => {}}
        {...bounds}
      />,
    );
    const switches = screen.getAllByRole("switch");
    expect(switches).toHaveLength(2);
    expect(switches[0]).toHaveAttribute("aria-checked", "false");
  });

  it("fires onBeforeChange with the typed year", () => {
    const onBeforeChange = vi.fn();
    render(
      <YearRangeEditor
        before={1990}
        after={null}
        onBeforeChange={onBeforeChange}
        onAfterChange={() => {}}
        {...bounds}
      />,
    );
    const input = screen.getByLabelText("Drop games before year");
    // mame-curator-1074: fireEvent.change is deliberately retained over
    // user.clear()+user.type(). It atomically sets the controlled number
    // input's value in one onChange; user.type('2000') would fire onChange
    // per keystroke ('2','20','200','2000'), so toHaveBeenLastCalledWith(2000)
    // would assert against an intermediate-keystroke parse, not the final
    // value. This is the canonical RTL idiom for controlled inputs. The year
    // saves when the field is left (mame-curator-1248), hence the blur.
    fireEvent.change(input, { target: { value: "2000" } });
    fireEvent.blur(input);
    expect(onBeforeChange).toHaveBeenLastCalledWith(2000);
  });

  it("fires onBeforeChange(null) when the before-switch is toggled off", async () => {
    const user = userEvent.setup();
    const onBeforeChange = vi.fn();
    render(
      <YearRangeEditor
        before={1990}
        after={null}
        onBeforeChange={onBeforeChange}
        onAfterChange={() => {}}
        {...bounds}
      />,
    );
    const switches = screen.getAllByRole("switch");
    await user.click(switches[0]);
    expect(onBeforeChange).toHaveBeenCalledWith(null);
  });

  it("fires onBeforeChange(minYear) when the before-switch is toggled on", async () => {
    const user = userEvent.setup();
    const onBeforeChange = vi.fn();
    render(
      <YearRangeEditor
        before={null}
        after={null}
        onBeforeChange={onBeforeChange}
        onAfterChange={() => {}}
        {...bounds}
      />,
    );
    const switches = screen.getAllByRole("switch");
    await user.click(switches[0]);
    expect(onBeforeChange).toHaveBeenCalledWith(1971);
  });

  it("fires onAfterChange(maxYear) when the after-switch is toggled on", async () => {
    const user = userEvent.setup();
    const onAfterChange = vi.fn();
    render(
      <YearRangeEditor
        before={null}
        after={null}
        onBeforeChange={() => {}}
        onAfterChange={onAfterChange}
        {...bounds}
      />,
    );
    const switches = screen.getAllByRole("switch");
    await user.click(switches[1]);
    expect(onAfterChange).toHaveBeenCalledWith(2026);
  });

  // mame-curator-1248 (CR-10-2): a year is saved once, when typing ends. It
  // used to be clamped and saved on every key, so "1985" could not be typed.
  it("saves a typed year once, when the field is left", async () => {
    const user = userEvent.setup();
    const onBeforeChange = vi.fn();
    render(
      <YearRangeEditor
        before={1990}
        after={null}
        onBeforeChange={onBeforeChange}
        onAfterChange={() => {}}
        {...bounds}
      />,
    );
    const input = screen.getByLabelText("Drop games before year");
    await user.tripleClick(input);
    await user.keyboard("1985");
    expect(input).toHaveValue(1985);
    expect(onBeforeChange).not.toHaveBeenCalled();
    await user.tab();
    expect(onBeforeChange.mock.calls).toEqual([[1985]]);
  });

  it("saves a typed year on Enter, clamped to the bounds", async () => {
    const user = userEvent.setup();
    const onAfterChange = vi.fn();
    render(
      <YearRangeEditor
        before={null}
        after={2000}
        onBeforeChange={() => {}}
        onAfterChange={onAfterChange}
        {...bounds}
      />,
    );
    const input = screen.getByLabelText("Drop games after year");
    await user.tripleClick(input);
    await user.keyboard("9999{Enter}");
    expect(onAfterChange.mock.calls).toEqual([[2026]]);
  });

  it("sets min and max attributes on both inputs", () => {
    render(
      <YearRangeEditor
        before={1990}
        after={2010}
        onBeforeChange={() => {}}
        onAfterChange={() => {}}
        {...bounds}
      />,
    );
    const before = screen.getByLabelText("Drop games before year");
    const after = screen.getByLabelText("Drop games after year");
    expect(before).toHaveAttribute("min", "1971");
    expect(before).toHaveAttribute("max", "2026");
    expect(after).toHaveAttribute("min", "1971");
    expect(after).toHaveAttribute("max", "2026");
  });

  it("emits null when an enabled input is cleared", () => {
    const onBeforeChange = vi.fn();
    render(
      <YearRangeEditor
        before={1990}
        after={null}
        onBeforeChange={onBeforeChange}
        onAfterChange={() => {}}
        {...bounds}
      />,
    );
    const input = screen.getByLabelText("Drop games before year");
    // mame-curator-1074: fireEvent.change retained (see the typed-year test
    // above) — clearing a controlled input is a single atomic value change.
    fireEvent.change(input, { target: { value: "" } });
    fireEvent.blur(input);
    expect(onBeforeChange).toHaveBeenLastCalledWith(null);
  });

  // mame-curator-1283 (RC30-10-4): a number field reports "" for text it
  // cannot read; that is not the user emptying it, so the filter stays on.
  it("keeps the filter on when the box holds text that is not a number", () => {
    const onBeforeChange = vi.fn();
    render(
      <YearRangeEditor
        before={1990}
        after={null}
        onBeforeChange={onBeforeChange}
        onAfterChange={() => {}}
        {...bounds}
      />,
    );
    const input = screen.getByLabelText("Drop games before year");
    Object.defineProperty(input, "validity", { value: { badInput: true } });
    fireEvent.change(input, { target: { value: "" } });
    fireEvent.blur(input);
    expect(onBeforeChange).not.toHaveBeenCalled();
    expect(input).toHaveValue(1990);
  });
});
