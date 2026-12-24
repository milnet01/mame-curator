import { defineConfig, configDefaults } from "vitest/config";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// mame-curator-1264: the time zone belongs to the whole process, so a test
// cannot switch it under pool "vmThreads". Every test runs in Auckland,
// UTC+12 or +13, where the local date often differs from UTC's.
process.env.TZ = "Pacific/Auckland";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    environment: "jsdom",
    // mame-curator-1264: builds jsdom once per worker, not once per file;
    // each file still runs in its own context.
    pool: "vmThreads",
    // mame-curator-1290: four workers, not one per core, so the machine
    // stays usable (~/.claude/standards/coding.md § 6).
    // One per core also starved the workers' own start-up on a busy machine,
    // and Vitest's limit for that is fixed (mame-curator-1134).
    maxWorkers: 4,
    // mame-curator-1134: room for several of setup.ts's 10 s waits in one
    // test. Vitest's 5 s and 10 s defaults are too short on a busy machine.
    testTimeout: 60_000,
    hookTimeout: 60_000,
    globals: true,
    setupFiles: ["./vitest.vm-globals.ts", "./src/test/setup.ts"],
    css: true,
    // FP11 § I2: spread Vitest's defaults so editor temp dirs and
    // build configs stay excluded; add `e2e/**` so Playwright's
    // `test()` import doesn't collide with Vitest's loader.
    exclude: [...configDefaults.exclude, "e2e/**"],
    include: ["src/**/*.{test,spec}.?(c|m)[jt]s?(x)"],
    coverage: {
      provider: "v8",
      reporter: ["text", "html", "lcov"],
      include: ["src/**/*.{ts,tsx}"],
      exclude: [
        "src/test/**",
        "src/components/ui/**",
        "src/main.tsx",
        "**/*.config.*",
        "**/*.d.ts",
      ],
      thresholds: {
        lines: 70,
        statements: 70,
        functions: 70,
        branches: 70,
      },
    },
  },
});
