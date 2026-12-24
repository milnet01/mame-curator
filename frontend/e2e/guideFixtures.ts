/**
 * The guide tests' ROM folders and playlist, and the browser storage a test
 * starts with.
 */
import path from "node:path";
import { fileURLToPath } from "node:url";

export const e2eData = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "fixtures/data/e2e",
);
export const sourceRoms = path.join(e2eData, "source-roms");
export const destRoms = path.join(e2eData, "dest-roms");
export const playlist = path.join(e2eData, "mame.lpl");

export const SEEN = "mame-curator:guide-seen:v1";
export const VIEW = "mame-curator:library-view:v1";
export const SIZE = "mame-curator:text-size:v1";

export function localStorageState(items: Record<string, string>) {
  return {
    cookies: [],
    origins: [
      {
        origin: "http://127.0.0.1:4173",
        localStorage: Object.entries(items).map(([name, value]) => ({
          name,
          value,
        })),
      },
    ],
  };
}
