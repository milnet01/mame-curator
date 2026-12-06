import { describe, expect, it, vi } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { NotesEditor } from "../NotesEditor";
import { strings } from "@/strings";

describe("NotesEditor", () => {
  it("hydrates the textarea from the initial note", () => {
    render(
      <NotesEditor initial="hard rom set" onSave={() => Promise.resolve()} />,
    );
    expect(screen.getByRole("textbox")).toHaveValue("hard rom set");
  });

  it("calls onSave when the textarea blurs with new content", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(<NotesEditor initial="" onSave={onSave} />);
    const textarea = screen.getByRole("textbox");
    await user.type(textarea, "updated note");
    act(() => textarea.blur());
    // Use waitFor instead of `await Promise.resolve()` so the test
    // tolerates additional async steps in the blur handler — a future
    // refactor that adds a setTimeout/queueMicrotask wouldn't silently
    // pass without firing the assertion.
    await waitFor(() => expect(onSave).toHaveBeenCalledWith("updated note"));
  });

  it("does not save when the content has not changed", () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(<NotesEditor initial="static" onSave={onSave} />);
    act(() => screen.getByRole("textbox").blur());
    expect(onSave).not.toHaveBeenCalled();
  });

  it("flips to the saved badge after a successful save", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(<NotesEditor initial="" onSave={onSave} />);
    const textarea = screen.getByRole("textbox");
    await user.type(textarea, "changed");
    act(() => textarea.blur());
    await waitFor(() =>
      expect(screen.getByText(strings.notes.saved)).toBeInTheDocument(),
    );
  });

  it('shows the error badge with role="alert" when onSave rejects', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockRejectedValue(new Error("boom"));
    render(<NotesEditor initial="" onSave={onSave} />);
    const textarea = screen.getByRole("textbox");
    await user.type(textarea, "changed");
    act(() => textarea.blur());
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(strings.notes.saveError);
  });

  // FP11 § D2: the "stuck error" guard. When a save fails, the error
  // badge stays put until the next save attempt — but the *moment* a
  // retry begins, the badge MUST flip to `saving` so the user doesn't
  // see a stale "Could not save" while a fresh request is in flight.
  it('clears a prior error to "saving" while a retry is in flight', async () => {
    const user = userEvent.setup();
    const retry: { resolve?: () => void } = {};
    const onSave = vi
      .fn()
      .mockRejectedValueOnce(new Error("boom"))
      .mockImplementationOnce(
        () =>
          new Promise<void>((res) => {
            retry.resolve = res;
          }),
      );

    render(<NotesEditor initial="" onSave={onSave} />);
    const textarea = screen.getByRole("textbox");

    // First attempt — fails, error badge sticks.
    await user.type(textarea, "first");
    act(() => textarea.blur());
    await screen.findByRole("alert");

    // Second attempt — type more, blur. Before the promise resolves,
    // the badge must read "Saving…", NOT "Could not save".
    await user.type(textarea, " second");
    act(() => textarea.blur());
    await waitFor(() =>
      expect(screen.getByText(strings.notes.saving)).toBeInTheDocument(),
    );
    expect(screen.queryByText(strings.notes.saveError)).not.toBeInTheDocument();

    // Let the retry resolve so the test cleans up cleanly.
    await act(async () => retry.resolve?.());
  });
});
