/** mame-curator-1292 §4.6 — importing and deleting themes in Settings. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";

import {
  makeSavedTheme,
  makeTheme,
} from "@/components/layout/__tests__/_themeFixtures";
import { ThemeProvider } from "@/components/layout/ThemeProvider";
import { config } from "@/pages/__tests__/_settingsPageFixtures";
import { strings } from "@/strings";
import { HttpResponse, http, server } from "@/test/handlers";
import { renderWithClient } from "@/test/renderWithClient";
import { ThemeSection } from "../ThemeSection";

const words = strings.themeFiles;
const NEON = makeSavedTheme("a".repeat(16), "Neon");
let checked: unknown[];
let themes: (typeof NEON)[];

beforeEach(() => {
  checked = [];
  themes = [NEON];
  server.use(
    http.get("/api/config", () => HttpResponse.json(config)),
    http.get("/api/themes", () => HttpResponse.json({ themes })),
    http.post("/api/themes/check", async ({ request }) => {
      checked.push(await request.json());
      return HttpResponse.json({
        theme: makeTheme("From a file"),
        warnings: [],
        replaces: false,
      });
    }),
  );
});

function show() {
  const { wrapper } = renderWithClient();
  render(
    <MemoryRouter>
      <ThemeProvider>
        <ThemeSection />
      </ThemeProvider>
    </MemoryRouter>,
    { wrapper },
  );
  return userEvent.setup();
}

const fileInput = () =>
  screen.getByLabelText(words.import, { selector: "input" });
const importButton = () => screen.getByRole("button", { name: words.import });
const themeFile = (text = "the text") => new File([text], "neon.json");

describe("ThemeSection", () => {
  it("checks a picked file and tries it on", async () => {
    const user = show();
    await user.upload(fileInput(), themeFile());
    expect(
      await screen.findByRole("dialog", {
        name: words.preview.title("From a file"),
      }),
    ).toBeInTheDocument();
    expect(checked).toEqual([{ text: "the text" }]);
    await user.click(
      screen.getByRole("button", { name: words.preview.goBack }),
    );
    expect(importButton()).toHaveFocus();
  });

  it("shows why the server refused the file", async () => {
    server.use(
      http.post("/api/themes/check", () =>
        HttpResponse.json(
          { code: "theme_invalid", detail: "card: 'red' is not", fields: [] },
          { status: 422 },
        ),
      ),
    );
    const user = show();
    await user.upload(fileInput(), themeFile());
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "card: 'red' is not",
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("refuses a file over 16 KiB without reading it", async () => {
    const file = themeFile("x".repeat(16 * 1024 + 1));
    const read = vi.spyOn(file, "text");
    const user = show();
    await user.upload(fileInput(), file);
    expect(await screen.findByRole("alert")).toHaveTextContent(words.tooBig);
    expect(read).not.toHaveBeenCalled();
    expect(checked).toEqual([]);
  });

  it("offers the starter file", () => {
    show();
    expect(screen.getByRole("link", { name: words.starter })).toHaveAttribute(
      "href",
      "/api/themes/starter",
    );
  });

  it("deletes a theme only after asking", async () => {
    const deleted: string[] = [];
    server.use(
      http.delete("/api/themes/:id", ({ params }) => {
        deleted.push(String(params.id));
        themes = [];
        return HttpResponse.json({ themes });
      }),
    );
    const user = show();
    const name = words.delete("Neon");
    await user.click(await screen.findByRole("button", { name }));
    const ask = await screen.findByRole("alertdialog");
    expect(deleted).toEqual([]);
    await user.click(within(ask).getByRole("button", { name }));
    await waitFor(() => expect(deleted).toEqual([NEON.id]));
    await waitFor(() =>
      expect(screen.queryByText("Neon")).not.toBeInTheDocument(),
    );
    await waitFor(() => expect(importButton()).toHaveFocus());
  });

  it("says when the themes cannot be loaded, and tries again", async () => {
    let fails = true;
    server.use(
      http.get("/api/themes", () =>
        fails
          ? HttpResponse.json(
              { code: "internal", detail: "broke", fields: [] },
              { status: 500 },
            )
          : HttpResponse.json({ themes }),
      ),
    );
    const user = show();
    expect(await screen.findByText(words.loadFailed)).toBeInTheDocument();
    fails = false;
    await user.click(
      screen.getByRole("button", { name: strings.common.retry }),
    );
    expect(await screen.findByText("Neon")).toBeInTheDocument();
  });
});
