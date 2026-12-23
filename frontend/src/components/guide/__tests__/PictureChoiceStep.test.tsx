/** mame-curator-1291: the picture list while it is read again. */
import { expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router";

import type { PictureCandidates } from "@/api/types";
import { strings } from "@/strings";
import { PictureChoiceStep } from "../steps/PictureChoiceStep";
import { PictureDoneStep } from "../steps/PictureDoneStep";

const pic = strings.guide.fix.picture;
const data: PictureCandidates = {
  short_name: "puck",
  chosen: null,
  chosen_found: true,
  candidates: [{ source: "esde", kind: "boxart", in_use: false }],
  not_asked: [],
  not_answered: ["mobyGames"],
};

const step = (isFetching: boolean) => (
  <MemoryRouter>
    <PictureChoiceStep
      name="puck"
      list={{
        data,
        isFetching,
        isError: false,
        error: null,
        refetch: () => {},
      }}
      onChoose={() => {}}
      onUseUsual={() => {}}
      onLookFurther={() => {}}
      back={null}
    />
  </MemoryRouter>
);

it("reading the list again keeps the pictures and the user's place", () => {
  const { rerender } = render(step(false));
  const picture = screen.getByRole("button", { name: /Box or flyer/ });
  picture.focus();

  rerender(step(true));
  expect(picture).toBeInTheDocument();
  expect(picture).toHaveFocus();
  expect(screen.getByRole("status")).toHaveTextContent(pic.looking);
  expect(screen.getByRole("button", { name: pic.lookFurther })).toHaveAttribute(
    "aria-disabled",
    "true",
  );

  rerender(step(false));
  expect(screen.getByRole("status")).toBeEmptyDOMElement();
});

it("pictures load only when they are near the screen", () => {
  const { container, rerender } = render(step(false));
  expect(container.querySelector("img")).toHaveAttribute("loading", "lazy");
  rerender(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <PictureDoneStep
          name="puck"
          outcome={{ kind: "done", choice: null }}
          onBack={() => {}}
          back={null}
        />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  expect(container.querySelector("img")).toHaveAttribute("loading", "lazy");
});
