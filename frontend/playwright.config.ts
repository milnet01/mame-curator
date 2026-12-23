import { defineConfig, devices } from "@playwright/test";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const projectRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const fixtureConfig = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "e2e/fixtures/config.yaml",
);

// The fixture config names these folders, and git ignores them, so a clean
// checkout has neither (mame-curator-1186).
for (const folder of ["source-roms", "dest-roms"]) {
  fs.mkdirSync(path.join(path.dirname(fixtureConfig), "data/e2e", folder), {
    recursive: true,
  });
}

// The server saves settings into its config, so it gets a copy: the tracked
// file is never written (mame-curator-1291). Workers load this file too, after
// the server has started, and leave the copy alone.
const servedConfig = path.join(path.dirname(fixtureConfig), "data/config.yaml");
if (process.env.TEST_WORKER_INDEX === undefined) {
  fs.copyFileSync(fixtureConfig, servedConfig);
}

// No test may reach the internet (mame-curator-1291). Every test server
// inherits this proxy, where nothing answers; this computer is still reached.
process.env.http_proxy = process.env.https_proxy = "http://127.0.0.1:9";
process.env.no_proxy = "127.0.0.1,localhost";

// Not 8080, the app's own default: qBittorrent and other programs use it too,
// and the suite must never talk to a running app with the user's real data.
const API_PORT = 18080;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: 1,
  reporter: [["html", { open: "never" }]],
  use: {
    baseURL: "http://127.0.0.1:4173",
    // mame-curator-1144: these suites test today's full Library, not the guide.
    storageState: {
      cookies: [],
      origins: [
        {
          origin: "http://127.0.0.1:4173",
          localStorage: [
            { name: "mame-curator:guide-seen:v1", value: "true" },
            { name: "mame-curator:library-view:v1", value: "full" },
          ],
        },
      ],
    },
    // DS04 T3.11: `on-first-retry` only captures a trace on the first
    // retry attempt of a failed test, halving the storage cost compared
    // to `retain-on-failure` (which captures on every retry — up to
    // 2 in CI per the `retries` setting above).
    trace: "on-first-retry",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      // FP11 § I3: backend MUST NOT reuse a stray dev server — a
      // dev `mame-curator serve` running against the user's real
      // config.yaml would silently win, and the suite would assert
      // against the wrong dataset. Always spawn a fresh process
      // pointing at the fixture config.
      command: `uv run mame-curator serve --config ${servedConfig} --port ${API_PORT}`,
      cwd: projectRoot,
      port: API_PORT,
      reuseExistingServer: false,
      timeout: 30_000,
    },
    {
      // Not reusable: a preview started by hand passes /api to port 8080,
      // where the user's own app may be running.
      command: "npm run preview -- --port 4173 --host 127.0.0.1",
      port: 4173,
      env: { MAME_CURATOR_API_TARGET: `http://127.0.0.1:${API_PORT}` },
      reuseExistingServer: false,
      timeout: 30_000,
    },
  ],
});
