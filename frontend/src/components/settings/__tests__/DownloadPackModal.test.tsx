import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import { DownloadPackModal } from "../DownloadPackModal";
import { strings } from "@/strings";

describe("DownloadPackModal", () => {
  it("copies the refresh-snaps command to the clipboard (no network)", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    // Define before render so userEvent's clipboard stub doesn't shadow it;
    // fireEvent (not userEvent) keeps this mock in force.
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });
    render(<DownloadPackModal open onOpenChange={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: /copy command/i }));
    expect(writeText).toHaveBeenCalledWith("mame-curator refresh-snaps");
    await screen.findByRole("button", { name: /copied/i });
  });

  it("FP32 H2: does not throw when navigator.clipboard is undefined (non-secure LAN)", () => {
    Object.defineProperty(navigator, "clipboard", {
      value: undefined,
      configurable: true,
    });
    render(<DownloadPackModal open onOpenChange={() => {}} />);
    // Clicking must not throw; the button must not falsely flip to "Copied!".
    fireEvent.click(screen.getByRole("button", { name: /copy command/i }));
    expect(
      screen.getByRole("button", { name: /copy command/i }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /copied/i })).toBeNull();
  });

  it('FP33 L1: resets "Copied!" on close so a reopen never shows a stale success', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });
    function Harness() {
      const [open, setOpen] = useState(true);
      return (
        <>
          <button onClick={() => setOpen(true)}>reopen</button>
          <DownloadPackModal open={open} onOpenChange={setOpen} />
        </>
      );
    }
    render(<Harness />);
    fireEvent.click(screen.getByRole("button", { name: /copy command/i }));
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: /copied/i }),
      ).toBeInTheDocument(),
    );
    // Close via the footer Close button (routes through the reset-on-close handler).
    const closeButtons = screen.getAllByRole("button", { name: "Close" });
    fireEvent.click(closeButtons[closeButtons.length - 1]);
    fireEvent.click(screen.getByRole("button", { name: /reopen/i }));
    expect(
      await screen.findByRole("button", { name: /copy command/i }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /copied/i })).toBeNull();
  });

  it('FP32 H2: does not claim "Copied!" when writeText rejects', async () => {
    const writeText = vi.fn().mockRejectedValue(new Error("permission denied"));
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });
    render(<DownloadPackModal open onOpenChange={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: /copy command/i }));
    // The failure message shows the rejection has been handled and drawn.
    await screen.findByText(strings.settings.mediaPackModal.copyFailed);
    // A rejected writeText must leave the button un-flipped — no false success.
    expect(screen.queryByRole("button", { name: /copied/i })).toBeNull();
    expect(
      screen.getByRole("button", { name: /copy command/i }),
    ).toBeInTheDocument();
  });

  it("says when the copy failed, and how to copy by hand", async () => {
    const writeText = vi.fn().mockRejectedValue(new Error("permission denied"));
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });
    render(<DownloadPackModal open onOpenChange={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: /copy command/i }));
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent(
        strings.settings.mediaPackModal.copyFailed,
      ),
    );
  });

  it("says the copy failed when there is no clipboard (non-secure LAN)", () => {
    Object.defineProperty(navigator, "clipboard", {
      value: undefined,
      configurable: true,
    });
    render(<DownloadPackModal open onOpenChange={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: /copy command/i }));
    expect(screen.getByRole("status")).toHaveTextContent(
      strings.settings.mediaPackModal.copyFailed,
    );
  });

  it("clears the failure on close, so a reopen starts fresh", async () => {
    Object.defineProperty(navigator, "clipboard", {
      value: undefined,
      configurable: true,
    });
    function Harness() {
      const [open, setOpen] = useState(true);
      return (
        <>
          <button onClick={() => setOpen(true)}>reopen</button>
          <DownloadPackModal open={open} onOpenChange={setOpen} />
        </>
      );
    }
    render(<Harness />);
    fireEvent.click(screen.getByRole("button", { name: /copy command/i }));
    expect(
      screen.getByText(strings.settings.mediaPackModal.copyFailed),
    ).toBeInTheDocument();
    const closeButtons = screen.getAllByRole("button", { name: "Close" });
    fireEvent.click(closeButtons[closeButtons.length - 1]);
    fireEvent.click(screen.getByRole("button", { name: /reopen/i }));
    await screen.findByRole("button", { name: /copy command/i });
    expect(
      screen.queryByText(strings.settings.mediaPackModal.copyFailed),
    ).toBeNull();
  });

  it("clears the failure when a later copy works", async () => {
    const writeText = vi
      .fn()
      .mockRejectedValueOnce(new Error("permission denied"))
      .mockResolvedValueOnce(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });
    render(<DownloadPackModal open onOpenChange={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: /copy command/i }));
    await screen.findByText(strings.settings.mediaPackModal.copyFailed);
    fireEvent.click(screen.getByRole("button", { name: /copy command/i }));
    await screen.findByRole("button", { name: /copied/i });
    expect(
      screen.queryByText(strings.settings.mediaPackModal.copyFailed),
    ).toBeNull();
  });
});
