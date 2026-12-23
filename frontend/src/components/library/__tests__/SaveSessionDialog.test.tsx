/** mame-curator-1291 (12.9): the dialog waits for the save to be answered. */
import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";

import { ApiError } from "@/api/client";
import { strings } from "@/strings";
import { SaveSessionDialog } from "../SaveSessionDialog";

vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));

const refusal = () =>
  new ApiError(
    { code: "unlisted_code", detail: "That name is taken.", fields: [] },
    422,
  );

const nameBox = () =>
  screen.getByLabelText(strings.library.filters.sessionNameLabel);
const saveButton = () =>
  screen.getByRole("button", { name: strings.common.save });

async function typeAndSave(onSave: (name: string) => Promise<void>) {
  const user = userEvent.setup();
  const { unmount } = render(<SaveSessionDialog onSave={onSave} />);
  await user.click(
    screen.getByRole("button", { name: strings.library.filters.saveAsSession }),
  );
  await user.type(nameBox(), "fighters");
  await user.click(saveButton());
  return { user, unmount };
}

describe("SaveSessionDialog", () => {
  it("keeps the name and says why when the save is refused", async () => {
    await typeAndSave(() => Promise.reject(refusal()));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "That name is taken.",
    );
    expect(nameBox()).toHaveValue("fighters");
    expect(toast.error).not.toHaveBeenCalled();
  });

  it("tells a refusal in a toast once the dialog has gone", async () => {
    let refuse = () => {};
    const { unmount } = await typeAndSave(
      () =>
        new Promise<void>((_, reject) => (refuse = () => reject(refusal()))),
    );
    unmount();
    refuse();
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        "That name is taken.",
        expect.anything(),
      ),
    );
  });

  it("stays open until the save is answered, and sends it once", async () => {
    let answer = () => {};
    const onSave = vi.fn(
      () => new Promise<void>((resolve) => (answer = resolve)),
    );
    const { user } = await typeAndSave(onSave);
    await user.click(saveButton());
    expect(onSave).toHaveBeenCalledExactlyOnceWith("fighters");
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    answer();
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });
});
