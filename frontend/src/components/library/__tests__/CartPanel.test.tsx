import { useState } from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { strings } from "@/strings";
import { CartPanel } from "@/components/library/CartPanel";

const items = [
  { shortName: "pacman" },
  { shortName: "1942", chosenVariant: "1942j" },
];

describe("CartPanel", () => {
  it("does not render when open=false", () => {
    render(
      <CartPanel
        open={false}
        items={items}
        onRemove={() => {}}
        onClearAll={() => {}}
      />,
    );
    expect(screen.queryByText(/pacman/)).not.toBeInTheDocument();
  });

  it("renders one row per cart item when open=true", () => {
    render(
      <CartPanel
        open={true}
        items={items}
        onRemove={() => {}}
        onClearAll={() => {}}
      />,
    );
    expect(screen.getByText("pacman")).toBeInTheDocument();
    expect(screen.getByText("1942")).toBeInTheDocument();
  });

  it("shows variant badge when chosenVariant is set", () => {
    render(
      <CartPanel
        open={true}
        items={items}
        onRemove={() => {}}
        onClearAll={() => {}}
      />,
    );
    expect(screen.getByText("⇄ 1942j")).toBeInTheDocument();
  });

  it("emits onRemove(shortName) when ✕ is clicked", async () => {
    const user = userEvent.setup();
    const onRemove = vi.fn();
    render(
      <CartPanel
        open={true}
        items={items}
        onRemove={onRemove}
        onClearAll={() => {}}
      />,
    );
    await user.click(screen.getByRole("button", { name: /remove pacman/i }));
    expect(onRemove).toHaveBeenCalledWith("pacman");
  });

  it("emits onClearAll when Clear all is clicked", async () => {
    const user = userEvent.setup();
    const onClearAll = vi.fn();
    render(
      <CartPanel
        open={true}
        items={items}
        onRemove={() => {}}
        onClearAll={onClearAll}
      />,
    );
    await user.click(screen.getByRole("button", { name: /clear all/i }));
    expect(onClearAll).toHaveBeenCalled();
  });
});

// mame-curator-1305: a removal takes the button that had focus.
describe("CartPanel focus after a removal", () => {
  function Cart() {
    const [list, setList] = useState(items);
    return (
      <>
        <CartPanel
          open
          items={list}
          onRemove={(name) =>
            setList((all) => all.filter((i) => i.shortName !== name))
          }
          onClearAll={() => {}}
        />
        <button type="button" onClick={() => setList([])}>
          empty it
        </button>
      </>
    );
  }

  it("goes to the next row, then to the empty panel", async () => {
    const user = userEvent.setup();
    render(<Cart />);
    const remove = (name: string) =>
      screen.getByRole("button", {
        name: strings.library.cart.removeFromCart(name),
      });
    await user.click(remove("pacman"));
    expect(remove("1942")).toHaveFocus();
    await user.click(remove("1942"));
    expect(screen.getByRole("region")).toHaveFocus();
  });

  it("goes to the panel when the whole cart is cleared", async () => {
    const user = userEvent.setup();
    render(<Cart />);
    await user.click(screen.getByRole("button", { name: "empty it" }));
    expect(screen.getByRole("region")).toHaveFocus();
  });
});
