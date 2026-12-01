import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./test/acceptance",
  testMatch: "**/*.acceptance.js",
  webServer: {
    command: "./dist/link-up",
    wait: {
      stdout: /Link-up running at (?<link_up_url>http:\/\/127\.0\.0\.1:\d+\/)/,
    },
    timeout: 10_000,
    gracefulShutdown: { signal: "SIGTERM", timeout: 2_000 },
  },
});
