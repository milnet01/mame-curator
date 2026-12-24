import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { ArrowReorderList } from "../ArrowReorderList";

// DS04 T3.1: removed redundant `afterEach(() => cleanup())` — vitest
// `globals: true` enables RTL's auto-cleanup.

describe("ArrowReorderList", () => {
  it("exposes the list with the supplied ariaLabel and renders items in order", () => {
    render(
      <ArrowReorderList
        ariaLabel="Region priority"
        items={["us", "eu", "jp"]}
        onChange={() => {}}
      />,
    );
    const list = screen.getByRole("list", { name: "Region priority" });
    const items = within(list).getAllByRole("listitem");
    expect(items).toHaveLength(3);
    expect(within(items[0]).getByText("us")).toBeInTheDocument();
    expect(within(items[1]).getByText("eu")).toBeInTheDocument();
    expect(within(items[2]).getByText("jp")).toBeInTheDocument();
  });

  it("moves an item down when its Down button is clicked", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <ArrowReorderList
        ariaLabel="Region priority"
        items={["us", "eu", "jp"]}
        onChange={onChange}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Move us down" }));
    expect(onChange).toHaveBeenCalledWith(["eu", "us", "jp"]);
  });

  it("moves an item up when its Up button is clicked", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <ArrowReorderList
        ariaLabel="Region priority"
        items={["us", "eu", "jp"]}
        onChange={onChange}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Move jp up" }));
    expect(onChange).toHaveBeenCalledWith(["us", "jp", "eu"]);
  });

  it("disables the Up button on the first item", () => {
    render(
      <ArrowReorderList
        ariaLabel="Region priority"
        items={["us", "eu", "jp"]}
        onChange={() => {}}
      />,
    );
    expect(screen.getByRole("button", { name: "Move us up" })).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Move eu up" }),
    ).not.toBeDisabled();
  });

  it("disables the Down button on the last item", () => {
    render(
      <ArrowReorderList
        ariaLabel="Region priority"
        items={["us", "eu", "jp"]}
        onChange={() => {}}
      />,
    );
    expect(screen.getByRole("button", { name: "Move jp down" })).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Move eu down" }),
    ).not.toBeDisabled();
  });

  it("reorders downward via ArrowDown when an item is focused", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <ArrowReorderList
        ariaLabel="Region priority"
        items={["us", "eu", "jp"]}
        onChange={onChange}
      />,
    );
    const items = screen.getAllByRole("listitem");
    items[0].focus();
    await user.keyboard("{ArrowDown}");
    expect(onChange).toHaveBeenCalledWith(["eu", "us", "jp"]);
  });

  it("reorders upward via ArrowUp when an item is focused", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <ArrowReorderList
        ariaLabel="Region priority"
        items={["us", "eu", "jp"]}
        onChange={onChange}
      />,
    );
    const items = screen.getAllByRole("listitem");
    items[2].focus();
    await user.keyboard("{ArrowUp}");
    expect(onChange).toHaveBeenCalledWith(["us", "jp", "eu"]);
  });

  it("ignores ArrowUp on the first item (no onChange)", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <ArrowReorderList
        ariaLabel="Region priority"
        items={["us", "eu", "jp"]}
        onChange={onChange}
      />,
    );
    const items = screen.getAllByRole("listitem");
    items[0].focus();
    await user.keyboard("{ArrowUp}");
    expect(onChange).not.toHaveBeenCalled();
  });

  it("ignores ArrowDown on the last item (no onChange)", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <ArrowReorderList
        ariaLabel="Region priority"
        items={["us", "eu", "jp"]}
        onChange={onChange}
      />,
    );
    const items = screen.getAllByRole("listitem");
    items[2].focus();
    await user.keyboard("{ArrowDown}");
    expect(onChange).not.toHaveBeenCalled();
  });

  it("renders an empty list without crashing", () => {
    render(
      <ArrowReorderList
        ariaLabel="Region priority"
        items={[]}
        onChange={() => {}}
      />,
    );
    expect(
      screen.getByRole("list", { name: "Region priority" }),
    ).toBeInTheDocument();
    expect(screen.queryAllByRole("listitem")).toHaveLength(0);
  });

  it("announces moves via an aria-live region (FP13 § D2)", async () => {
    const user = userEvent.setup();
    render(
      <ArrowReorderList
        ariaLabel="Region priority"
        items={["us", "eu", "jp"]}
        onChange={() => {}}
      />,
    );
    const status = screen.getByRole("status");
    expect(status).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Move us down" }));
    expect(status).toHaveTextContent(/Moved us to position 2 of 3/i);
  });
});

function Stateful() {
  const [items, setItems] = useState(["us", "eu", "jp"]);
  return (
    <ArrowReorderList
      ariaLabel="Region priority"
      items={items}
      onChange={setItems}
    />
  );
}

describe("ArrowReorderList keyboard focus", () => {
  it.each([
    ["Move eu up", "eu"],
    ["Move eu down", "eu"],
  ])("keeps focus on the row when %s reaches an end", async (name, item) => {
    const user = userEvent.setup();
    render(<Stateful />);
    await user.click(screen.getByRole("button", { name }));
    expect(screen.getByText(item).closest("li")).toHaveFocus();
  });
});

// mame-curator-1305: WCAG 2.5.8 asks for 24px, which is size-6 at any of the
// app's text sizes.
describe("ArrowReorderList button size", () => {
  it("gives each reorder button a 24px target", () => {
    render(
      <ArrowReorderList
        ariaLabel="Region priority"
        items={["us", "eu"]}
        onChange={() => {}}
      />,
    );
    for (const button of screen.getAllByRole("button")) {
      expect(button).toHaveClass("size-6");
    }
  });
});
