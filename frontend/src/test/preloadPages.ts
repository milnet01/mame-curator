/**
 * mame-curator-1134: the app loads each page's code when it is first opened.
 * On a busy computer that takes longer than one `findBy` wait, so a test file
 * that renders the whole app calls this once: the pages are then loaded before
 * its first test starts, and a wait covers only what the test is about.
 */
import { beforeAll } from "vitest";

const pageLoaders = Object.values(import.meta.glob("../pages/*.tsx"));

export function preloadPages() {
  beforeAll(async () => {
    await Promise.all(pageLoaders.map((load) => load()));
  });
}
