/**
 * mame-curator-1251 (RL-38): `schemaParity.ts` lists every schema, so the
 * type check there covers a schema added later.
 */
import { describe, expect, it } from "vitest";

import parity from "../schemaParity.ts?raw";

const schemaFiles = import.meta.glob<string>("../schemas*.ts", {
  query: "?raw",
  import: "default",
  eager: true,
});

describe("schemaParity.ts", () => {
  it("checks every schema in schemas*.ts against its type", () => {
    const declared = Object.values(schemaFiles).flatMap((source) => [
      ...source.matchAll(/^export const (\w+)Schema\b/gm),
    ]);
    const checked = new Set(
      [...parity.matchAll(/typeof S\.(\w+)Schema>, T\.(\w+)>/g)]
        .filter(([, schema, type]) => schema === type)
        .map(([, name]) => name),
    );
    expect(declared.length).toBeGreaterThan(0);
    expect(
      declared.map(([, name]) => name).filter((n) => !checked.has(n)),
    ).toEqual([]);
  });
});
