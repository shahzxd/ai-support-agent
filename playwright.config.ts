import { defineConfig } from "@playwright/test";

const port = Number(process.env.PORT ?? 3000);

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 30_000,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: { baseURL: `http://localhost:${port}`, trace: "retain-on-failure" },
  webServer: {
    command: "npm run start",
    url: `http://localhost:${port}/api/health`,
    reuseExistingServer: true,
    timeout: 60_000,
    env: { MOCK_LLM: "1", DATABASE_URL: process.env.DATABASE_URL ?? "" },
  },
  projects: [{ name: "chromium", use: { browserName: "chromium" } }],
});
