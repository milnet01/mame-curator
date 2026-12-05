/** mame-curator-1145 §4.3 — the playlist goes inside the chosen destination. */
import { describe, expect, it } from "vitest";
import { playlistAfterMove, playlistIn } from "../playlistPath";

describe("playlistIn", () => {
  it("joins with the slash the folder uses", () => {
    expect(playlistIn("/mnt/copied")).toBe("/mnt/copied/mame.lpl");
    expect(playlistIn("D:\\Copied")).toBe("D:\\Copied\\mame.lpl");
  });

  it("adds no second slash after a trailing one", () => {
    expect(playlistIn("/")).toBe("/mame.lpl");
    expect(playlistIn("D:\\")).toBe("D:\\mame.lpl");
  });
});

/** mame-curator-1288 — a new destination takes the playlist only from the old one. */
describe("playlistAfterMove", () => {
  it("moves a playlist that sat in the old destination, keeping its name", () => {
    expect(playlistAfterMove("/mnt/old/mame.lpl", "/mnt/old", "/mnt/new")).toBe(
      "/mnt/new/mame.lpl",
    );
    expect(playlistAfterMove("D:\\Old\\arcade.lpl", "D:\\Old", "E:\\")).toBe(
      "E:\\arcade.lpl",
    );
  });

  it("keeps a playlist placed outside the old destination", () => {
    expect(
      playlistAfterMove("/home/me/retroarch/mame.lpl", "/mnt/old", "/mnt/new"),
    ).toBe("/home/me/retroarch/mame.lpl");
    expect(
      playlistAfterMove("/mnt/old/sub/mame.lpl", "/mnt/old", "/mnt/new"),
    ).toBe("/mnt/old/sub/mame.lpl");
  });
});
