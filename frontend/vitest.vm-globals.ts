// mame-curator-1264: under pool "vmThreads" each test file runs in jsdom's
// context, which lacks the web stream classes MSW needs when it loads.
// Node's own classes fill the gap; this file runs before setup.ts imports MSW.
import * as webStreams from "node:stream/web";

for (const name of [
  "ReadableStream",
  "WritableStream",
  "TransformStream",
  "TextEncoderStream",
  "TextDecoderStream",
  "CompressionStream",
  "DecompressionStream",
] as const) {
  if (!(name in globalThis)) {
    Object.defineProperty(globalThis, name, {
      value: webStreams[name],
      writable: true,
      configurable: true,
    });
  }
}
