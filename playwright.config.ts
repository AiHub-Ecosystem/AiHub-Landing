import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  outputDir: "./test-results/playwright-artifacts",
  use: { baseURL: "http://127.0.0.1:3102", browserName: "chromium" },
  webServer: {
    command: "npm run start -- -p 3102",
    url: "http://127.0.0.1:3102",
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
