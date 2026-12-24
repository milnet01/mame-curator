// mame-curator-1260: Settings, Media: the downloaded pictures' size and clear.
import { describe, expect, it } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { MediaCacheSection } from "../MediaCacheSection";
import { strings } from "@/strings";
import { server, http, HttpResponse } from "@/test/handlers";

const s = strings.mediaCache;
const MB = 1024 ** 2;
const FOLDER = "/home/me/pictures-cache";

/** The cache as the server holds it; a clear leaves `failed` files behind. */
function serve({ files = 1234, failed = 0 } = {}) {
  const held = { files, bytes: files === 0 ? 0 : 85 * MB };
  const seen = { deletes: 0 };
  server.use(
    http.get("/api/media/cache", () =>
      HttpResponse.json({ folder: FOLDER, ...held }),
    ),
    http.delete("/api/media/cache", () => {
      seen.deletes += 1;
      const gone = { files: held.files - failed, bytes: held.bytes };
      held.files = failed;
      held.bytes = failed;
      return HttpResponse.json({ ...gone, failed });
    }),
  );
  return seen;
}

function renderSection() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={qc}>
      <MediaCacheSection cacheDir={FOLDER} />
    </QueryClientProvider>,
  );
}

const openPrompt = async () => {
  const user = userEvent.setup();
  await user.click(await screen.findByRole("button", { name: s.clear }));
  return { user, prompt: await screen.findByRole("alertdialog") };
};

describe("MediaCacheSection (mame-curator-1260)", () => {
  it("shows the size, and no button when there is nothing to delete", async () => {
    serve({ files: 0 });
    renderSection();
    expect(await screen.findByText(s.none)).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("says exactly what goes and what stays before deleting", async () => {
    const seen = serve();
    renderSection();
    expect(await screen.findByText(s.usage(1234, "85 MB"))).toBeInTheDocument();
    const { user, prompt } = await openPrompt();
    for (const fact of [
      "1,234 downloaded files",
      "85 MB",
      FOLDER,
      "downloads each picture again",
      "Your own picture folders",
    ])
      expect(prompt).toHaveTextContent(fact);
    await user.click(
      within(prompt).getByRole("button", { name: strings.common.cancel }),
    );
    await waitFor(() => expect(prompt).not.toBeInTheDocument());
    expect(seen.deletes).toBe(0);
  });

  it("deletes once confirmed, says so, and keeps focus in the section", async () => {
    const seen = serve();
    renderSection();
    const { user, prompt } = await openPrompt();
    await user.click(
      within(prompt).getByRole("button", { name: s.confirmAction(1234) }),
    );
    expect(await screen.findByText(s.cleared(1234, "85 MB"))).toBeVisible();
    expect(await screen.findByText(s.none)).toBeVisible();
    expect(seen.deletes).toBe(1);
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: s.heading })).toHaveFocus(),
    );
  });

  it("says how many files would not go, and offers the button again", async () => {
    serve({ failed: 3 });
    renderSection();
    const { user, prompt } = await openPrompt();
    await user.click(
      within(prompt).getByRole("button", { name: s.confirmAction(1234) }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(s.failed(3));
    expect(screen.getByRole("button", { name: s.clear })).toBeEnabled();
  });

  it("says a folder that cannot be read, not that it is empty", async () => {
    server.use(
      http.get("/api/media/cache", () =>
        HttpResponse.json(
          { code: "media_cache_unreadable", detail: "no", fields: [] },
          { status: 502 },
        ),
      ),
    );
    renderSection();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      strings.errors.byCode.media_cache_unreadable,
    );
    expect(screen.queryByText(s.none)).not.toBeInTheDocument();
  });
});
