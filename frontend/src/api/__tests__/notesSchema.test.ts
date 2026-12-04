import { describe, expect, it } from "vitest";

import { NotesPutRequestSchema, NotesSchema } from "@/api/types";

// mame-curator-1281 (RC30-07-1): the server counts a note's length in
// characters (code points); JavaScript's .length counts UTF-16 units, so an
// emoji counts twice there.
describe("the notes limit counts characters as the server does", () => {
  const atLimit = "\u{1F600}".repeat(4096);
  const overLimit = atLimit + "a";

  it("accepts a 4096-character note of emoji and refuses one more", () => {
    for (const schema of [NotesSchema, NotesPutRequestSchema]) {
      expect(schema.safeParse({ notes: atLimit }).success).toBe(true);
      expect(schema.safeParse({ notes: overLimit }).success).toBe(false);
    }
  });
});
