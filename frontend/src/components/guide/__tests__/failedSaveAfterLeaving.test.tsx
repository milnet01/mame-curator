/**
 * mame-curator-1291: a guide screen says how its save went. When the user has
 * left before the answer, that screen is gone, so a message tells them.
 */
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Link, MemoryRouter, Route, Routes } from "react-router";
import { toast } from "sonner";

import { FixPictureGuide } from "@/pages/FixPictureGuide";
import { SettingsGuidePage } from "@/pages/SettingsGuidePage";
import { config } from "@/pages/__tests__/_settingsPageFixtures";
import { strings } from "@/strings";
import { http, HttpResponse, server } from "@/test/handlers";
import { CompilationsStep } from "../steps/CompilationsStep";

vi.mock("sonner", async (original) => ({
  ...(await original<typeof import("sonner")>()),
  toast: { success: vi.fn(), error: vi.fn() },
}));

/** Holds a save until `answer`, which then refuses it. */
function heldRefusal() {
  let answer = () => {};
  const held = new Promise<void>((resolve) => {
    answer = resolve;
  });
  const reply = async () => {
    await held;
    return HttpResponse.json(
      { code: "disk_full", detail: "The disk is full.", fields: [] },
      { status: 500 },
    );
  };
  server.use(
    http.patch("/api/config", reply),
    http.put("/api/games/:name/picture", reply),
  );
  return () => answer();
}

const settings = strings.guide.settings;
const press = async (user: UserEvent, name: string | RegExp) =>
  user.click(await screen.findByRole("button", { name }));

const SCREENS: [string, ReactNode, (user: UserEvent) => Promise<void>][] = [
  [
    "the Settings guide",
    <SettingsGuidePage />,
    async (user) => {
      await press(user, settings.topics.cart);
      await press(user, new RegExp(`^${settings.cart.options.always}`));
      await screen.findByRole("heading", { name: settings.savingHeading });
    },
  ],
  [
    "the picture guide",
    <FixPictureGuide name="puck" back={{ focusCard: "puck" }} />,
    async (user) => {
      await press(user, /Title screen/);
      await screen.findByRole("heading", {
        name: strings.guide.fix.savingHeading,
      });
    },
  ],
  [
    "a step of Start here",
    <CompilationsStep
      stepNumber={2}
      stepCount={7}
      onBack={() => {}}
      onNext={() => {}}
    />,
    async (user) => {
      const { yes, no } = strings.guide.compilations;
      const other = config.filters.drop_multigame ? no : yes;
      await press(user, new RegExp(`^${other}`));
      await waitFor(() =>
        expect(
          screen.getByRole("button", { name: new RegExp(`^${other}`) }),
        ).toHaveAttribute("aria-disabled", "true"),
      );
    },
  ],
];

function renderScreen(guide: ReactNode) {
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <MemoryRouter initialEntries={["/guide"]}>
        <Link to="/away">leave</Link>
        <Routes>
          <Route path="/guide" element={guide} />
          <Route path="/away" element={<p>another page</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  server.use(
    http.get("/api/config", () => HttpResponse.json(config)),
    http.get("/api/games/:name/picture/candidates", () =>
      HttpResponse.json({
        short_name: "puck",
        chosen: null,
        chosen_found: true,
        candidates: [{ source: "esde", kind: "title", in_use: false }],
        not_asked: [],
        not_answered: [],
      }),
    ),
  );
});

describe.each(SCREENS)("a save that fails in %s", (_name, guide, save) => {
  it("is told to a user who has left", async () => {
    const answer = heldRefusal();
    const user = userEvent.setup();
    renderScreen(guide);
    await save(user);
    await user.click(screen.getByRole("link", { name: "leave" }));
    await screen.findByText("another page");
    expect(toast.error).not.toHaveBeenCalled();

    answer();
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledExactlyOnceWith(
        strings.guide.fix.failedHeading,
        expect.objectContaining({
          description: "The disk is full.",
          duration: Infinity,
        }),
      ),
    );
  });

  it("is told once, on the screen, to a user who stayed", async () => {
    const answer = heldRefusal();
    const user = userEvent.setup();
    renderScreen(guide);
    await save(user);
    answer();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The disk is full.",
    );
    expect(toast.error).not.toHaveBeenCalled();
  });
});
