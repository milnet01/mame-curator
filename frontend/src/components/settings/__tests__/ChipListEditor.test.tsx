import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { ChipListEditor } from "../ChipListEditor";

// DS04 T3.1: removed redundant `afterEach(() => cleanup())` — vitest
// `globals: true` enables RTL's auto-cleanup.

describe("ChipListEditor", () => {
  it("renders one chip per value with a remove-button accessible name", () => {
    render(
      <ChipListEditor
        ariaLabel="Drop genres"
        value={["shooter", "puzzle", "racing"]}
        onChange={() => {}}
        addPlaceholder="Add genre…"
      />,
    );

    expect(
      screen.getByRole("list", { name: "Drop genres" }),
    ).toBeInTheDocument();
    // One remove button per chip.
    expect(
      screen.getByRole("button", { name: "Remove shooter from Drop genres" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Remove puzzle from Drop genres" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Remove racing from Drop genres" }),
    ).toBeInTheDocument();
  });

  it("renders the supplied placeholder on the trailing input", () => {
    render(
      <ChipListEditor
        ariaLabel="Drop genres"
        value={[]}
        onChange={() => {}}
        addPlaceholder="Add genre…"
      />,
    );
    expect(screen.getByPlaceholderText("Add genre…")).toBeInTheDocument();
  });

  it("adds a chip on Enter and clears the input", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <ChipListEditor
        ariaLabel="Drop genres"
        value={["shooter"]}
        onChange={onChange}
        addPlaceholder="Add genre…"
      />,
    );

    const input = screen.getByPlaceholderText("Add genre…");
    await user.type(input, "puzzle{Enter}");

    expect(onChange).toHaveBeenCalledWith(["shooter", "puzzle"]);
    expect(input).toHaveValue("");
  });

  it("removes the clicked chip via its remove button", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <ChipListEditor
        ariaLabel="Drop genres"
        value={["shooter", "puzzle", "racing"]}
        onChange={onChange}
        addPlaceholder="Add genre…"
      />,
    );

    await user.click(
      screen.getByRole("button", { name: "Remove puzzle from Drop genres" }),
    );

    expect(onChange).toHaveBeenCalledWith(["shooter", "racing"]);
  });

  it("removes the last chip on Backspace when the input is empty", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <ChipListEditor
        ariaLabel="Drop genres"
        value={["shooter", "puzzle"]}
        onChange={onChange}
        addPlaceholder="Add genre…"
      />,
    );

    const input = screen.getByPlaceholderText("Add genre…");
    input.focus();
    await user.keyboard("{Backspace}");

    expect(onChange).toHaveBeenCalledWith(["shooter"]);
  });

  it("does NOT remove on Backspace when the input has text", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <ChipListEditor
        ariaLabel="Drop genres"
        value={["shooter"]}
        onChange={onChange}
        addPlaceholder="Add genre…"
      />,
    );

    const input = screen.getByPlaceholderText("Add genre…");
    await user.type(input, "p{Backspace}");

    expect(onChange).not.toHaveBeenCalled();
  });

  it("splits a comma-separated paste into multiple chips", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <ChipListEditor
        ariaLabel="Drop genres"
        value={["shooter"]}
        onChange={onChange}
        addPlaceholder="Add genre…"
      />,
    );

    const input = screen.getByPlaceholderText("Add genre…");
    input.focus();
    await user.paste("puzzle, racing,  fighting");

    expect(onChange).toHaveBeenCalledWith([
      "shooter",
      "puzzle",
      "racing",
      "fighting",
    ]);
  });

  it("trims whitespace and ignores empty add attempts", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <ChipListEditor
        ariaLabel="Drop genres"
        value={[]}
        onChange={onChange}
        addPlaceholder="Add genre…"
      />,
    );

    const input = screen.getByPlaceholderText("Add genre…");
    await user.type(input, "   {Enter}");
    expect(onChange).not.toHaveBeenCalled();

    await user.type(input, "  shooter  {Enter}");
    expect(onChange).toHaveBeenLastCalledWith(["shooter"]);
  });

  it("dedupes — adding an existing value is a no-op", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <ChipListEditor
        ariaLabel="Drop genres"
        value={["shooter"]}
        onChange={onChange}
        addPlaceholder="Add genre…"
      />,
    );

    const input = screen.getByPlaceholderText("Add genre…");
    await user.type(input, "shooter{Enter}");

    expect(onChange).not.toHaveBeenCalled();
    expect(input).toHaveValue("");
  });

  it("renders chips in the listitem role", () => {
    render(
      <ChipListEditor
        ariaLabel="Drop genres"
        value={["shooter", "puzzle"]}
        onChange={() => {}}
        addPlaceholder="Add genre…"
      />,
    );

    const list = screen.getByRole("list", { name: "Drop genres" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(2);
  });
});

function Stateful({ initial }: { initial: string[] }) {
  const [value, setValue] = useState(initial);
  return (
    <ChipListEditor
      ariaLabel="Drop genres"
      value={value}
      onChange={setValue}
      addPlaceholder="Add genre…"
    />
  );
}

describe("ChipListEditor keyboard focus and announcements", () => {
  const remove = (item: string) =>
    screen.getByRole("button", { name: `Remove ${item} from Drop genres` });

  it("moves focus to the next chip after removing one", async () => {
    const user = userEvent.setup();
    render(<Stateful initial={["shooter", "puzzle", "racing"]} />);
    await user.click(remove("puzzle"));
    expect(remove("racing")).toHaveFocus();
    await user.click(remove("racing"));
    expect(remove("shooter")).toHaveFocus();
  });

  it("moves focus to the input when no chip is left", async () => {
    const user = userEvent.setup();
    render(<Stateful initial={["shooter"]} />);
    await user.click(remove("shooter"));
    expect(screen.getByPlaceholderText("Add genre…")).toHaveFocus();
  });

  it("announces a chip removed with Backspace", async () => {
    const user = userEvent.setup();
    render(<Stateful initial={["shooter", "puzzle"]} />);
    screen.getByPlaceholderText("Add genre…").focus();
    await user.keyboard("{Backspace}");
    expect(screen.getByRole("status")).toHaveTextContent(
      "Removed puzzle from Drop genres.",
    );
  });
});
