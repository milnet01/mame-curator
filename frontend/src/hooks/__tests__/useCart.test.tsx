import { renderHook, act } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useCart, CART_STORAGE_KEY, MAX_CART_SIZE } from "@/hooks/useCart";

describe("useCart", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  // FP31: restore any spy left over from the storage-failure tests so a
  // crashing test body cannot poison `Storage.prototype.setItem` for the
  // next test. Previously the two storage-failure tests used `try/finally`
  // with direct prototype reassignment; vi.spyOn + restoreAllMocks is the
  // safer idiom — Vitest restores even on uncaught rejections in act().
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("starts empty", () => {
    const { result } = renderHook(() => useCart());
    expect(result.current.items).toEqual([]);
  });

  it("add() appends a CartItem and persists across remounts", () => {
    const { result, rerender } = renderHook(() => useCart());
    act(() => result.current.add("pacman"));
    expect(result.current.items).toEqual([{ shortName: "pacman" }]);

    rerender();
    expect(result.current.items).toEqual([{ shortName: "pacman" }]);

    // Fresh mount reads from localStorage
    const { result: fresh } = renderHook(() => useCart());
    expect(fresh.current.items).toEqual([{ shortName: "pacman" }]);
  });

  it("add() is idempotent — duplicate shortName does not appear twice", () => {
    const { result } = renderHook(() => useCart());
    act(() => result.current.add("pacman"));
    act(() => result.current.add("pacman"));
    expect(result.current.items).toHaveLength(1);
  });

  it("has() reflects membership", () => {
    const { result } = renderHook(() => useCart());
    expect(result.current.has("pacman")).toBe(false);
    act(() => result.current.add("pacman"));
    expect(result.current.has("pacman")).toBe(true);
  });

  it("remove() drops the item", () => {
    const { result } = renderHook(() => useCart());
    act(() => result.current.add("pacman"));
    act(() => result.current.remove("pacman"));
    expect(result.current.items).toEqual([]);
  });

  it("addAll() merges, dedupes, preserves existing order", () => {
    const { result } = renderHook(() => useCart());
    act(() => result.current.add("pacman"));
    act(() => result.current.addAll(["pacmanf", "pacman", "1942"]));
    expect(result.current.items.map((i) => i.shortName)).toEqual([
      "pacman",
      "pacmanf",
      "1942",
    ]);
  });

  it("addAll() truncates at MAX_CART_SIZE", () => {
    const { result } = renderHook(() => useCart());
    const huge = Array.from({ length: MAX_CART_SIZE + 100 }, (_, i) => `g${i}`);
    act(() => result.current.addAll(huge));
    expect(result.current.items).toHaveLength(MAX_CART_SIZE);
  });

  // FP24-S: addAll must report how many items were actually added vs
  // dropped to truncation so the caller can fire maxCartReachedToast.
  it("addAll() returns {added, truncated} so callers can toast", () => {
    const { result } = renderHook(() => useCart());
    let report = { added: -1, truncated: -1 };
    act(() => {
      report = result.current.addAll(
        Array.from({ length: MAX_CART_SIZE + 7 }, (_, i) => `g${i}`),
      );
    });
    expect(report.added).toBe(MAX_CART_SIZE);
    expect(report.truncated).toBe(7);
  });

  it("addAll() reports truncated:0 when within bounds", () => {
    const { result } = renderHook(() => useCart());
    let report = { added: -1, truncated: -1 };
    act(() => {
      report = result.current.addAll(["a", "b", "c"]);
    });
    expect(report.added).toBe(3);
    expect(report.truncated).toBe(0);
  });

  it("setVariant() updates chosenVariant on an existing entry", () => {
    const { result } = renderHook(() => useCart());
    act(() => result.current.add("1942"));
    act(() => result.current.setVariant("1942", "1942j"));
    expect(result.current.items[0]).toEqual({
      shortName: "1942",
      chosenVariant: "1942j",
    });

    // Pass undefined to clear
    act(() => result.current.setVariant("1942", undefined));
    expect(result.current.items[0]).toEqual({ shortName: "1942" });
  });

  it("setVariant() on missing item is a no-op", () => {
    const { result } = renderHook(() => useCart());
    act(() => result.current.setVariant("ghost", "ghostj"));
    expect(result.current.items).toEqual([]);
  });

  it("clear() empties the cart", () => {
    const { result } = renderHook(() => useCart());
    act(() => result.current.addAll(["a", "b", "c"]));
    act(() => result.current.clear());
    expect(result.current.items).toEqual([]);
  });

  it("falls back to in-memory when localStorage write throws", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("QuotaExceededError", "QuotaExceededError");
    });
    const { result } = renderHook(() => useCart());
    // Should not throw despite storage failure
    expect(() => act(() => result.current.add("pacman"))).not.toThrow();
    expect(result.current.items).toEqual([{ shortName: "pacman" }]);
  });

  // FP24-G: caller needs visibility into the "storage is broken" state
  // to fire strings.library.cart.storageUnavailableToast — previously
  // the useRef was set internally but never returned so the toast
  // never fired even though the spec mandates it.
  it("isStorageBroken flips true after a write throws", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("QuotaExceededError", "QuotaExceededError");
    });
    const { result } = renderHook(() => useCart());
    expect(result.current.isStorageBroken).toBe(false);
    act(() => result.current.add("pacman"));
    expect(result.current.isStorageBroken).toBe(true);
  });

  it("isStorageBroken stays false on healthy storage", () => {
    const { result } = renderHook(() => useCart());
    act(() => result.current.add("pacman"));
    expect(result.current.isStorageBroken).toBe(false);
  });
});

// mame-curator-1188: choosing a version keeps the entry under the name it was
// added by and records the choice as chosenVariant. The grid then shows the
// chosen version's card, so the cart must know that name too.
describe("useCart after a version is chosen", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  function chosen() {
    const hook = renderHook(() => useCart());
    act(() => hook.result.current.add("puckf"));
    act(() => hook.result.current.setVariant("puckf", "puckj"));
    return hook.result;
  }

  it("has() counts the chosen version as in the cart", () => {
    expect(chosen().current.has("puckj")).toBe(true);
  });

  it("add() of the chosen version adds no second entry", () => {
    const result = chosen();
    act(() => result.current.add("puckj"));
    expect(result.current.items).toEqual([
      { shortName: "puckf", chosenVariant: "puckj" },
    ]);
  });

  it("addAll() of the chosen version adds no second entry", () => {
    const result = chosen();
    let report = { added: -1, truncated: -1 };
    act(() => {
      report = result.current.addAll(["puckj"]);
    });
    expect(report).toEqual({ added: 0, truncated: 0 });
    expect(result.current.items).toHaveLength(1);
  });
});

// mame-curator-1233 (CR-08-2, CR-08-8): addAll's report is worked out before
// the state changes, so it holds whatever else is waiting to be applied.
describe("useCart.addAll report", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("is right when another change is still waiting to apply", () => {
    const { result } = renderHook(() => useCart());
    let report = { added: -1, truncated: -1 };
    act(() => {
      result.current.add("x");
      report = result.current.addAll(["a", "b"]);
    });
    expect(report).toEqual({ added: 2, truncated: 0 });
    expect(result.current.items.map((i) => i.shortName)).toEqual([
      "x",
      "a",
      "b",
    ]);
  });

  it("counts a name repeated before the cap once per place it is dropped", () => {
    const { result } = renderHook(() => useCart());
    const room = Array.from({ length: MAX_CART_SIZE - 1 }, (_, i) => `g${i}`);
    act(() => {
      result.current.addAll(room);
    });
    let report = { added: -1, truncated: -1 };
    act(() => {
      report = result.current.addAll(["a", "a", "c"]);
    });
    expect(report).toEqual({ added: 1, truncated: 2 });
  });
});

// mame-curator-1233 (CR-09-2): the card's button adds, and once the game is
// held, removes — by either name the entry stands for.
describe("useCart.toggle", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("adds a game, then removes it", () => {
    const { result } = renderHook(() => useCart());
    act(() => result.current.toggle("pacman"));
    expect(result.current.has("pacman")).toBe(true);
    act(() => result.current.toggle("pacman"));
    expect(result.current.items).toEqual([]);
    expect(localStorage.getItem("mame-curator:cart:v1")).toBe("[]");
  });

  it("removes the entry by its chosen version's name", () => {
    const { result } = renderHook(() => useCart());
    act(() => result.current.add("puckf"));
    act(() => result.current.setVariant("puckf", "puckj"));
    act(() => result.current.toggle("puckj"));
    expect(result.current.items).toEqual([]);
  });

  // mame-curator-1234 (CR-09-9): a full cart refuses one game, and says so,
  // so the page can tell the user as it does for Add all.
  it("reports a full cart, and what it did otherwise", () => {
    const { result } = renderHook(() => useCart());
    let outcome: string | undefined;
    act(() => {
      outcome = result.current.toggle("pacman");
    });
    expect(outcome).toBe("added");
    act(() => {
      outcome = result.current.toggle("pacman");
    });
    expect(outcome).toBe("removed");
    act(() => {
      outcome = result.current.add("galaga");
    });
    expect(outcome).toBe("added");
    act(() => {
      outcome = result.current.add("galaga");
    });
    expect(outcome).toBe("held");
    act(() => {
      result.current.addAll(
        Array.from({ length: MAX_CART_SIZE }, (_, i) => `g${i}`),
      );
    });
    act(() => {
      outcome = result.current.toggle("extra");
    });
    expect(outcome).toBe("full");
    expect(result.current.has("extra")).toBe(false);
  });

  // mame-curator-1281 (RC30-07-4): every tab shares one stored cart, so a
  // change made in another tab shows here, and a change here builds on it
  // rather than overwriting it.
  it("takes up a change another tab made to the cart", () => {
    const { result } = renderHook(() => useCart());
    act(() => result.current.add("pacman"));
    const other = JSON.stringify([
      { shortName: "pacman" },
      { shortName: "galaga" },
    ]);
    localStorage.setItem(CART_STORAGE_KEY, other);
    act(() => {
      window.dispatchEvent(
        new StorageEvent("storage", { key: CART_STORAGE_KEY, newValue: other }),
      );
    });
    expect(result.current.items.map((i) => i.shortName)).toEqual([
      "pacman",
      "galaga",
    ]);
    act(() => result.current.add("1942"));
    expect(result.current.items.map((i) => i.shortName)).toEqual([
      "pacman",
      "galaga",
      "1942",
    ]);
    // Another tab clearing all of its site storage empties this cart too.
    localStorage.clear();
    act(() => {
      window.dispatchEvent(new StorageEvent("storage", { key: null }));
    });
    expect(result.current.items).toEqual([]);
  });

  // mame-curator-1282 (RC30-08-1): a copy's end takes out what it sent, in
  // one write however many there are.
  it("removeAll() takes out the named entries in one write", () => {
    const { result } = renderHook(() => useCart());
    act(() => result.current.addAll(["pacman", "galaga", "1942"]));
    const setItem = vi.spyOn(Storage.prototype, "setItem");
    act(() => result.current.removeAll(["pacman", "1942", "absent"]));
    expect(result.current.items).toEqual([{ shortName: "galaga" }]);
    expect(setItem).toHaveBeenCalledOnce();
  });
});
