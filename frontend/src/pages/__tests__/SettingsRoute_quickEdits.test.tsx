/**
 * mame-curator-1303: a list setting is sent whole, so a second change made
 * before the first save answers must be built on the first, not on the value
 * last saved.
 */
import { Suspense } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router";
import { toast } from "sonner";

import type { AppConfigResponse } from "@/api/types";
import { createAppQueryClient } from "@/lib/queryClient";
import { SettingsRoute } from "@/routes/SettingsRoute";
import { strings } from "@/strings";
import { http, HttpResponse, server } from "@/test/handlers";
import { setupCheckFixture } from "./_libraryPageFixtures";
import { config as baseConfig } from "./_settingsPageFixtures";

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
}));

beforeEach(() => vi.mocked(toast.error).mockClear());

type Patch = Partial<Record<"filters" | "media", Record<string, unknown>>>;

/** A server that holds each save until `answer` is called for it. */
function holdingServer(start: AppConfigResponse, status = 200) {
  let saved = start;
  const sent: Patch[] = [];
  const waiting: (() => void)[] = [];
  server.use(
    http.get("/api/config", () => HttpResponse.json(saved)),
    http.get("/api/setup/check", () => HttpResponse.json(setupCheckFixture)),
    http.patch("/api/config", async ({ request }) => {
      const patch = (await request.json()) as Patch;
      sent.push(patch);
      await new Promise<void>((resolve) => waiting.push(resolve));
      if (status !== 200) {
        return HttpResponse.json(
          { code: "boom", detail: "no", fields: [] },
          { status },
        );
      }
      saved = {
        ...saved,
        filters: { ...saved.filters, ...patch.filters },
        media: { ...saved.media, ...patch.media },
      } as AppConfigResponse;
      return HttpResponse.json(saved);
    }),
  );
  /** Answers the next save once it has arrived. */
  const answer = async (index: number) => {
    await waitFor(() => expect(waiting.length).toBeGreaterThan(index));
    waiting[index]!();
  };
  return { sent, answer };
}

function open(tab: string) {
  render(
    <QueryClientProvider client={createAppQueryClient()}>
      <MemoryRouter initialEntries={[`/settings?tab=${tab}`]}>
        <Suspense fallback={null}>
          <SettingsRoute />
        </Suspense>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return userEvent.setup();
}

const genres = strings.settings.filterChipLists.drop_genres;
const chips = () =>
  within(screen.getByRole("list", { name: genres }))
    .queryAllByRole("listitem")
    .map((li) => li.textContent?.replace("×", ""));

describe("Settings: quick changes to one list", () => {
  it("keeps every chip added before the earlier saves answer", async () => {
    const { sent, answer } = holdingServer(baseConfig);
    const user = open("filters");
    const box = await screen.findByLabelText(genres, { selector: "input" });
    await user.type(box, "Mahjong{Enter}");
    await user.type(box, "Casino{Enter}");
    await waitFor(() => expect(chips()).toEqual(["Mahjong", "Casino"]));
    await answer(0);
    // The first answer holds Mahjong alone; Casino must not drop off.
    await waitFor(() => expect(sent).toHaveLength(2));
    await user.type(box, "Quiz{Enter}");
    await answer(1);
    await answer(2);
    await waitFor(() => expect(sent).toHaveLength(3));
    expect(sent.map((p) => p.filters?.drop_genres)).toEqual([
      ["Mahjong"],
      ["Mahjong", "Casino"],
      ["Mahjong", "Casino", "Quiz"],
    ]);
  });

  it("keeps both languages chosen", async () => {
    const { sent, answer } = holdingServer(baseConfig);
    const user = open("filters");
    await user.click(await screen.findByRole("button", { name: "English" }));
    await user.click(screen.getByRole("button", { name: "Japanese" }));
    await answer(0);
    await answer(1);
    await waitFor(() => expect(sent).toHaveLength(2));
    expect(sent[1]?.filters?.keep_languages).toEqual(["English", "Japanese"]);
  });

  it("moves a row two places on two quick presses", async () => {
    const { sent, answer } = holdingServer({
      ...baseConfig,
      filters: {
        ...baseConfig.filters,
        region_priority: ["World", "USA", "Europe"],
      },
    });
    const user = open("picker");
    const down = () =>
      screen.getByRole("button", {
        name: strings.settings.reorder.down("World"),
      });
    await screen.findByRole("list", {
      name: strings.settings.pickerLabels.region_priority,
    });
    await user.click(down());
    await user.click(down());
    await answer(0);
    await answer(1);
    await waitFor(() => expect(sent).toHaveLength(2));
    expect(sent[1]?.filters?.region_priority).toEqual([
      "USA",
      "Europe",
      "World",
    ]);
  });

  it("keeps both picture sources switched on", async () => {
    const row = (name: string) => ({
      name,
      kinds: ["snap"],
      enabled: true,
      license_compatible: true,
      needs_config: false,
      disabled_reason: null,
      in_chain: false,
    });
    const { sent, answer } = holdingServer({
      ...baseConfig,
      media: { ...baseConfig.media, sources: ["libretro"] },
    });
    server.use(
      http.get("/api/media/sources", () =>
        HttpResponse.json({
          sources: [row("arcadeDB"), row("mobyGames")],
        }),
      ),
    );
    const user = open("media");
    const toggle = (name: string) =>
      screen.getByRole("switch", {
        name: strings.settings.mediaSources.toggleAriaLabel(name),
      });
    await screen.findByRole("switch", {
      name: strings.settings.mediaSources.toggleAriaLabel("arcadeDB"),
    });
    await user.click(toggle("arcadeDB"));
    // Listed once, and on, before the server has answered.
    await waitFor(() => expect(toggle("arcadeDB")).toBeChecked());
    await user.click(toggle("mobyGames"));
    await answer(0);
    await answer(1);
    await waitFor(() => expect(sent).toHaveLength(2));
    expect(sent[1]?.media?.sources).toEqual([
      "libretro",
      "arcadeDB",
      "mobyGames",
    ]);
  });

  it("shows the saved list again when a save fails, and says so", async () => {
    const { answer } = holdingServer(
      {
        ...baseConfig,
        filters: { ...baseConfig.filters, drop_genres: ["Quiz"] },
      },
      500,
    );
    const user = open("filters");
    const box = await screen.findByLabelText(genres, { selector: "input" });
    await user.type(box, "Mahjong{Enter}");
    await waitFor(() => expect(chips()).toEqual(["Quiz", "Mahjong"]));
    await answer(0);
    await waitFor(() => expect(chips()).toEqual(["Quiz"]));
    expect(toast.error).toHaveBeenCalled();
  });
});
