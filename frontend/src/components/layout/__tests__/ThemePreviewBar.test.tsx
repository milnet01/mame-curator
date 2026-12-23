/**
 * mame-curator-1292 §4.6 — trying a theme on: nothing is saved until Keep, and
 * every other way out puts the saved theme back. INV-12.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";

import type { SavedTheme } from "@/api/types";
import { ThemeProvider } from "@/components/layout/ThemeProvider";
import { useThemePreview, type ThemePreview } from "@/hooks/useThemePreview";
import { config } from "@/pages/__tests__/_settingsPageFixtures";
import { strings } from "@/strings";
import { HttpResponse, http, server } from "@/test/handlers";
import { renderWithClient } from "@/test/renderWithClient";
import { makeSavedTheme } from "./_themeFixtures";

const words = strings.themeFiles.preview;
const root = document.documentElement;
const SAVED = makeSavedTheme("a".repeat(16), "Neon");
const FROM_FILE: ThemePreview = {
  theme: SAVED.theme,
  warnings: [{ text: "muted-foreground", on: "card", ratio: 2 }],
  replaces: true,
  source: { text: "the file" },
};
const FROM_LIST: ThemePreview = {
  ...FROM_FILE,
  replaces: false,
  source: { id: SAVED.id },
};

let ui: typeof config.ui;
let themes: SavedTheme[];
let sent: { url: string; body: unknown }[];
let refuse: "save" | "choice" | null;

const refusal = (code: string, detail: string) =>
  HttpResponse.json({ code, detail, fields: [] }, { status: 422 });

beforeEach(() => {
  root.removeAttribute("style");
  ui = { ...config.ui, theme: "sf2" };
  themes = [];
  sent = [];
  refuse = null;
  // Only the clock and the bar's own timer: the requests keep real ones.
  vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] });
  server.use(
    http.get("/api/config", () => HttpResponse.json({ ...config, ui })),
    http.get("/api/themes", () => HttpResponse.json({ themes })),
    http.post("/api/themes", async ({ request }) => {
      sent.push({ url: "themes", body: await request.json() });
      if (refuse === "save") return refusal("theme_invalid", "You have 50.");
      themes = [SAVED];
      return HttpResponse.json(SAVED);
    }),
    http.patch("/api/config", async ({ request }) => {
      const body = (await request.json()) as { ui: Partial<typeof ui> };
      sent.push({ url: "config", body });
      if (refuse === "choice") return refusal("config_invalid", "No folder.");
      ui = { ...ui, ...body.ui };
      return HttpResponse.json({ ...config, ui });
    }),
  );
});

afterEach(() => vi.useRealTimers());

function Opener({ preview }: { preview: ThemePreview }) {
  const { start, stop } = useThemePreview();
  return (
    <>
      <button onClick={(e) => start(preview, e.currentTarget)}>try on</button>
      <button onClick={stop}>elsewhere</button>
    </>
  );
}

async function open(preview = FROM_FILE) {
  const { wrapper } = renderWithClient();
  render(
    <ThemeProvider>
      <Opener preview={preview} />
    </ThemeProvider>,
    { wrapper },
  );
  await waitFor(() => expect(root).toHaveAttribute("data-theme", "sf2"));
  fireEvent.click(screen.getByText("try on"));
  expect(root).toHaveAttribute("data-theme", "dark");
  expect(root.style.getPropertyValue("--card")).toBe("#123456");
}

const pass = (seconds: number) =>
  act(() => vi.advanceTimersByTime(seconds * 1000));
const press = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }));

function expectPutBack() {
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(root).toHaveAttribute("data-theme", "sf2");
  expect(root.style.getPropertyValue("--card")).toBe("");
  expect(screen.getByText("try on")).toHaveFocus();
}

describe("the preview bar", () => {
  it("names the theme, what it replaces and what is hard to read", async () => {
    await open();
    const bar = screen.getByRole("dialog", { name: words.title("Neon") });
    expect(bar).toHaveAccessibleDescription(
      `${words.about(60)} ${words.replaces("Neon")}`,
    );
    expect(bar).toHaveTextContent("muted-foreground on card: 2.0, aim for 4.5");
    expect(bar).toHaveAttribute("data-theme", "light");
    expect(screen.getByRole("button", { name: words.goBack })).toHaveFocus();
  });

  it("puts the saved theme back when the time runs out", async () => {
    await open();
    pass(59);
    expect(screen.getByText(words.secondsLeft(1))).toBeInTheDocument();
    pass(1);
    expectPutBack();
    expect(sent).toEqual([]);
  });

  it("puts the saved theme back with Go back, and with Escape", async () => {
    await open();
    press(words.goBack);
    expectPutBack();
    fireEvent.click(screen.getByText("try on"));
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expectPutBack();
    expect(sent).toEqual([]);
  });

  it("leaves the focus with someone working elsewhere on the page", async () => {
    await open();
    screen.getByText("elsewhere").focus();
    pass(60);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByText("elsewhere")).toHaveFocus();
  });

  it("starts the time again with More time", async () => {
    await open();
    pass(50);
    press(words.moreTime);
    pass(59);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    pass(1);
    expectPutBack();
  });

  it("starts again with a second theme", async () => {
    await open();
    pass(50);
    fireEvent.click(screen.getByText("try on"));
    expect(screen.getByText(words.secondsLeft(60))).toBeInTheDocument();
    expect(screen.getByRole("button", { name: words.goBack })).toHaveFocus();
  });

  it("says the time once, at 20 seconds, not every second", async () => {
    await open();
    const status = screen.getByRole("status");
    pass(39);
    expect(status.textContent).toBe("");
    pass(1);
    expect(status).toHaveTextContent(words.lastCall(20));
    pass(10);
    expect(status).toHaveTextContent(words.lastCall(20));
  });
});

describe("Keep this theme", () => {
  it("saves an imported theme, then the choice", async () => {
    await open();
    press(words.keep);
    pass(120); // The clock has stopped.
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    expect(sent).toEqual([
      { url: "themes", body: { text: "the file" } },
      {
        url: "config",
        body: { ui: { custom_theme: SAVED.id, theme: "dark" } },
      },
    ]);
    expect(root.style.getPropertyValue("--card")).toBe("#123456");
    expect(screen.getByText("try on")).toHaveFocus();
  });

  it("saves only the choice of a theme already saved", async () => {
    themes = [SAVED];
    await open(FROM_LIST);
    press(words.keep);
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    expect(sent.map((s) => s.url)).toEqual(["config"]);
  });

  it("puts the saved theme back when the theme cannot be saved", async () => {
    refuse = "save";
    await open();
    press(words.keep);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      strings.themeFiles.saveFailed("Neon", "You have 50."),
    );
    expectPutBack();
    expect(sent.map((s) => s.url)).toEqual(["themes"]);
    screen.getByRole("button", { name: strings.themeFiles.close }).focus();
    press(strings.themeFiles.close);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByText("try on")).toHaveFocus();
  });

  it("shows the server's choice when only the choice cannot be saved", async () => {
    refuse = "choice";
    await open();
    press(words.keep);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /could not switch to "Neon"/,
    );
    expectPutBack();
  });

  it("shows the new version of the theme in use when only the choice fails", async () => {
    const old = { ...SAVED, theme: { ...SAVED.theme, corner_radius: 0 } };
    themes = [old];
    ui = { ...ui, theme: "dark", custom_theme: SAVED.id };
    refuse = "choice";
    const { wrapper } = renderWithClient();
    render(
      <ThemeProvider>
        <Opener preview={FROM_FILE} />
      </ThemeProvider>,
      { wrapper },
    );
    await waitFor(() =>
      expect(root.style.getPropertyValue("--radius")).toBe("0rem"),
    );
    fireEvent.click(screen.getByText("try on"));
    press(words.keep);
    await screen.findByRole("alert");
    expect(root.style.getPropertyValue("--radius")).toBe("0.5rem");
  });

  it("does not choose a theme the user left while it was being saved", async () => {
    let arrive = () => {};
    const arrived = new Promise<void>((resolve) => (arrive = resolve));
    let release = () => {};
    const released = new Promise<void>((resolve) => (release = resolve));
    server.use(
      http.post("/api/themes", async () => {
        arrive();
        await released;
        return HttpResponse.json(SAVED);
      }),
    );
    await open();
    press(words.keep);
    await arrived;
    fireEvent.click(screen.getByText("elsewhere"));
    release();
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
    expect(sent).toEqual([]);
    expect(root).toHaveAttribute("data-theme", "sf2");
  });

  it("goes back while the choice is being saved, and puts the earlier one back", async () => {
    let arrive = () => {};
    const arrived = new Promise<void>((resolve) => (arrive = resolve));
    let release = () => {};
    const released = new Promise<void>((resolve) => (release = resolve));
    server.use(
      http.patch(
        "/api/config",
        async ({ request }) => {
          const body = (await request.json()) as { ui: Partial<typeof ui> };
          sent.push({ url: "config", body });
          arrive();
          await released;
          ui = { ...ui, ...body.ui };
          return HttpResponse.json({ ...config, ui });
        },
        { once: true },
      ),
    );
    themes = [SAVED];
    await open(FROM_LIST);
    press(words.keep);
    await arrived;
    press(words.goBack);
    expectPutBack();
    release();
    // vi's: the library's own polls with the setInterval faked above.
    await vi.waitFor(() => expect(sent).toHaveLength(2));
    expect(sent[1]!.body).toEqual({
      ui: { custom_theme: null, theme: "sf2" },
    });
    await waitFor(() => expect(root).toHaveAttribute("data-theme", "sf2"));
  });

  it("says so when the theme was deleted while it was tried on", async () => {
    await open(FROM_LIST);
    press(words.keep);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      strings.themeFiles.gone("Neon"),
    );
    expectPutBack();
    expect(sent).toEqual([]);
  });
});

describe("focus after the opener has gone", () => {
  it("goes to the page", async () => {
    const { wrapper } = renderWithClient();
    const app = (withOpener: boolean) => (
      <ThemeProvider>
        <main id="main" tabIndex={-1}>
          {withOpener && <Opener preview={FROM_FILE} />}
        </main>
      </ThemeProvider>
    );
    const { rerender } = render(app(true), { wrapper });
    fireEvent.click(screen.getByText("try on"));
    rerender(app(false));
    press(words.goBack);
    expect(screen.getByRole("main")).toHaveFocus();
  });
});
