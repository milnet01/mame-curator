import { describe, expect, it, vi } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { toast } from "sonner";
import { NotesEditor } from "../NotesEditor";
import { NOTE_MAX_CHARS } from "@/api/types";
import { _resetApiErrorToastDedupForTests } from "@/lib/apiErrorToast";
import { strings } from "@/strings";

vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));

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

  it("does not save when the content has not changed", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(<NotesEditor initial="static" onSave={onSave} />);
    await user.click(screen.getByRole("textbox"));
    await user.tab();
    expect(screen.getByRole("textbox")).not.toHaveFocus();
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

describe("NotesEditor closed before it lost focus", () => {
  it("saves the typed notes when it unmounts", async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    const { unmount } = render(<NotesEditor initial="" onSave={onSave} />);
    await userEvent.type(screen.getByRole("textbox"), "typed then Esc");
    unmount();
    expect(onSave).toHaveBeenCalledExactlyOnceWith("typed then Esc");
  });

  it("does not save twice after a blur, nor an unchanged note", async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    const first = render(<NotesEditor initial="" onSave={onSave} />);
    await userEvent.type(screen.getByRole("textbox"), "once");
    act(() => screen.getByRole("textbox").blur());
    first.unmount();
    render(<NotesEditor initial="same" onSave={onSave} />).unmount();
    expect(onSave).toHaveBeenCalledExactlyOnceWith("once");
  });
});

describe("NotesEditor gone before its save failed", () => {
  it("says so in a toast", async () => {
    // An earlier test's failed save may have toasted the same words just now.
    _resetApiErrorToastDedupForTests();
    vi.mocked(toast.error).mockClear();
    let fail!: () => void;
    const onSave = vi.fn(
      () =>
        new Promise<void>((_resolve, reject) => {
          fail = () => reject(new Error("boom"));
        }),
    );
    const { unmount } = render(<NotesEditor initial="" onSave={onSave} />);
    await userEvent.type(screen.getByRole("textbox"), "left the box");
    act(() => screen.getByRole("textbox").blur());
    unmount();
    expect(toast.error).not.toHaveBeenCalled();
    await act(async () => fail());
    await waitFor(() => expect(toast.error).toHaveBeenCalledOnce());
  });
});

// mame-curator-1303: the server refuses a longer note, so the box says where
// the limit is instead of failing to save.
describe("NotesEditor: the length limit", () => {
  const box = () => screen.getByRole("textbox");
  const full = strings.alternatives.notesFull(NOTE_MAX_CHARS);

  function open(initial: string) {
    render(<NotesEditor initial={initial} onSave={() => Promise.resolve()} />);
    return userEvent.setup();
  }

  it("counts the characters as the server does", async () => {
    const user = open("");
    await user.type(box(), "hi😀");
    expect(
      screen.getByText(strings.alternatives.notesCount(3, NOTE_MAX_CHARS)),
    ).toBeInTheDocument();
    expect(screen.queryByText(full)).not.toBeInTheDocument();
  });

  it("takes no more than the limit, and says so", async () => {
    const user = open("x".repeat(NOTE_MAX_CHARS - 1));
    await user.type(box(), "ab");
    expect(box()).toHaveValue("x".repeat(NOTE_MAX_CHARS - 1) + "a");
    expect(screen.getByText(full)).toBeInTheDocument();
  });

  it("adds none of a paste that would not fit", async () => {
    const user = open("kept");
    await user.click(box());
    await user.paste("x".repeat(NOTE_MAX_CHARS));
    expect(box()).toHaveValue("kept");
    expect(screen.getByText(full)).toBeInTheDocument();
  });
});
