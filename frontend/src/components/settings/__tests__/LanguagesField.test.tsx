import { useState } from "react";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { LanguagesField } from "../LanguagesField";
import { http, HttpResponse, server } from "@/test/handlers";
import { makeClientWrapper } from "@/test/renderWithClient";

function Stateful({ initial }: { initial: string[] }) {
  const [value, setValue] = useState(initial);
  return <LanguagesField value={value} onChange={setValue} />;
}

function renderField(initial: string[]) {
  server.use(
    http.get("/api/languages", () =>
      HttpResponse.json({
        languages: [
          { name: "English", games: 2 },
          { name: "French", games: 1 },
        ],
      }),
    ),
  );
  render(<Stateful initial={initial} />, { wrapper: makeClientWrapper() });
}

describe("LanguagesField: a saved language the list does not hold", () => {
  it("shows it pressed, so it can be switched off", async () => {
    const user = userEvent.setup();
    renderField(["Klingon"]);
    await screen.findByRole("button", { name: "English" });
    const saved = screen.getByRole("button", { name: "Klingon" });
    expect(saved).toHaveAttribute("aria-pressed", "true");
    await user.click(saved);
    expect(
      screen.queryByRole("button", { name: "Klingon" }),
    ).not.toBeInTheDocument();
    // The pressed button is gone: focus goes to the one beside it.
    expect(screen.getByRole("button", { name: "French" })).toHaveFocus();
  });
});
