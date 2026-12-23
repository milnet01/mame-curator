import { describe, expect, it } from "vitest";
import { kindsOf, mainTypes, sessionGenres, shownGenres } from "../gameTypes";

const GENRES = [
  "Calculator / Pocket Computer",
  "Maze / Digging",
  "Quiz",
  "Shooter",
  "Shooter / Gallery",
  "Shooter / Flying Vertical",
];

describe("the guide's game types", () => {
  it("lists each main type once, with machines that are not games apart", () => {
    expect(mainTypes(GENRES)).toEqual({
      games: ["Maze", "Quiz", "Shooter"],
      others: ["Calculator"],
    });
  });

  it("names the kinds of one main type, without repeating the type", () => {
    expect(kindsOf("Shooter", GENRES)).toEqual([
      { genre: "Shooter / Gallery", label: "Gallery" },
      { genre: "Shooter / Flying Vertical", label: "Flying Vertical" },
    ]);
    expect(kindsOf("Quiz", GENRES)).toEqual([]);
  });

  it("saves a main type so the session keeps its kinds too", () => {
    expect(sessionGenres(null)).toEqual([]);
    expect(sessionGenres("Shooter / Gallery")).toEqual(["Shooter / Gallery"]);
    expect(sessionGenres("Shooter")).toEqual(["Shooter", "Shooter / *"]);
  });

  it("shows a session's genres as chosen, keeping patterns the user wrote", () => {
    expect(shownGenres(sessionGenres("Shooter"))).toEqual(["Shooter"]);
    expect(shownGenres(["Shooter / *", "Maze"])).toEqual([
      "Shooter / *",
      "Maze",
    ]);
  });
});
