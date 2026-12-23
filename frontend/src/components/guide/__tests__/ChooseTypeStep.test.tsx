/** mame-curator-1294 — the main type first, then every kind of it or one. */
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router";

import { strings } from "@/strings";
import { http, HttpResponse, server } from "@/test/handlers";
import { libraryPageBaseHandlers } from "@/pages/__tests__/_libraryPageFixtures";
import { ChooseTypeStep } from "../steps/ChooseTypeStep";

const t = strings.guide.chooseType;

function renderStep(genres: string[]) {
  server.use(
    http.get("/api/library/facets", () =>
      HttpResponse.json({
        genres,
        publishers: [],
        developers: [],
        letters: [],
      }),
    ),
    ...libraryPageBaseHandlers(),
  );
  const onChoose = vi.fn();
  const onBack = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <ChooseTypeStep
          stepNumber={2}
          stepCount={8}
          onBack={onBack}
          onChoose={onChoose}
        />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { onChoose, onBack, user: userEvent.setup() };
}

const button = (name: string) => screen.findByRole("button", { name });

describe("ChooseTypeStep", () => {
  it("asks the main type, then offers every kind of it or one", async () => {
    const { onChoose, user } = renderStep([
      "Calculator / Basic",
      "Shooter / Gallery",
      "Shooter / Gun",
    ]);
    await user.click(await button("Shooter"));
    expect(onChoose).not.toHaveBeenCalled();
    expect(
      await screen.findByRole("heading", { name: t.kindHeading("Shooter") }),
    ).toBeInTheDocument();

    await user.click(await button(t.every("Shooter")));
    expect(onChoose).toHaveBeenLastCalledWith("Shooter");
    await user.click(await button("Gun"));
    expect(onChoose).toHaveBeenLastCalledWith("Shooter / Gun");
  });

  it("goes back to the main types before leaving the step", async () => {
    const { onBack, user } = renderStep(["Maze / A", "Maze / B"]);
    await user.click(await button("Maze"));
    await user.click(await button(strings.guide.back));
    expect(onBack).not.toHaveBeenCalled();
    expect(
      await screen.findByRole("heading", { name: t.heading }),
    ).toBeInTheDocument();
    await user.click(await button(strings.guide.back));
    expect(onBack).toHaveBeenCalledOnce();
  });

  it("does not ask the kind when there is only one", async () => {
    const { onChoose, user } = renderStep(["Quiz / Japanese"]);
    await user.click(await button("Quiz"));
    expect(onChoose).toHaveBeenCalledWith("Quiz");
  });

  it("puts machines that are not games last, under their own line", async () => {
    renderStep(["Calculator / Basic", "Maze / A"]);
    const maze = await button("Maze");
    const line = screen.getByText(t.others);
    const calculator = await button("Calculator");
    const follows = Node.DOCUMENT_POSITION_FOLLOWING;
    expect(maze.compareDocumentPosition(line) & follows).toBeTruthy();
    expect(line.compareDocumentPosition(calculator) & follows).toBeTruthy();
  });
});
