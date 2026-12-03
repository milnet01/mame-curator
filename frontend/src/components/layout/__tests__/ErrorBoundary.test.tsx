import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

import { strings } from "@/strings";
import { ErrorBoundary } from "../ErrorBoundary";

function Boom({ shouldThrow }: { shouldThrow: boolean }) {
  if (shouldThrow) throw new Error("kaboom");
  return <p>safe</p>;
}

describe("ErrorBoundary", () => {
  // Restore the console.error spies even if an assertion throws first,
  // so a leaked silencer can't mask real errors in later tests.
  afterEach(() => vi.restoreAllMocks());

  it("renders children when no error is thrown", () => {
    render(
      <ErrorBoundary>
        <Boom shouldThrow={false} />
      </ErrorBoundary>,
    );
    expect(screen.getByText("safe")).toBeInTheDocument();
  });

  it("renders the fallback panel when a child throws", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    render(
      <ErrorBoundary>
        <Boom shouldThrow />
      </ErrorBoundary>,
    );
    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(screen.getByText("kaboom")).toBeInTheDocument();
  });

  // mame-curator-1244 (RR-08-2): the drawer and copy window name what failed.
  it("heads the panel with `title`, else the generic title", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { unmount } = render(
      <ErrorBoundary title="The versions list hit a problem.">
        <Boom shouldThrow />
      </ErrorBoundary>,
    );
    expect(
      screen.getByText("The versions list hit a problem."),
    ).toBeInTheDocument();
    unmount();
    render(
      <ErrorBoundary>
        <Boom shouldThrow />
      </ErrorBoundary>,
    );
    expect(screen.getByText(strings.errors.genericTitle)).toBeInTheDocument();
  });

  it("clears the error when resetKey changes", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { rerender } = render(
      <ErrorBoundary resetKey="a">
        <Boom shouldThrow />
      </ErrorBoundary>,
    );
    expect(screen.getByRole("alert")).toBeInTheDocument();
    rerender(
      <ErrorBoundary resetKey="b">
        <Boom shouldThrow={false} />
      </ErrorBoundary>,
    );
    expect(screen.getByText("safe")).toBeInTheDocument();
  });

  it("exposes a Try again button in the fallback panel", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    render(
      <ErrorBoundary>
        <Boom shouldThrow />
      </ErrorBoundary>,
    );
    expect(
      screen.getByRole("button", { name: /try again/i }),
    ).toBeInTheDocument();
  });

  // mame-curator-1280 (RC30-06-1): a page file that failed to load stays
  // failed under Try again, so the route panel offers a reload as well.
  it("offers Reload the page only when given onReload, and calls it", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const onReload = vi.fn();
    const { unmount } = render(
      <ErrorBoundary onReload={onReload}>
        <Boom shouldThrow />
      </ErrorBoundary>,
    );
    screen.getByRole("button", { name: strings.common.reloadPage }).click();
    expect(onReload).toHaveBeenCalledOnce();
    unmount();
    render(
      <ErrorBoundary>
        <Boom shouldThrow />
      </ErrorBoundary>,
    );
    expect(
      screen.queryByRole("button", { name: strings.common.reloadPage }),
    ).toBeNull();
  });
});
