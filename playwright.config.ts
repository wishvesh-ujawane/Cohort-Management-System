import { defineConfig, devices } from "@playwright/test";
import { E2E_DATABASE_PORT, E2E_DATABASE_URL } from "./tests/e2e/database";

const PORT = 3100;
const BASE_URL = `http://localhost:${PORT}`;

// End-to-end tests run against a production build, never the development server (ARCHITECTURE §17),
// with a fresh in-memory database migrated by the same runner as every other environment.
export default defineConfig({
  testDir: "tests/e2e",
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: BASE_URL,
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      command: `node scripts/db-server.ts --memory --migrate --port ${E2E_DATABASE_PORT}`,
      wait: { stdout: /Local database ready/ },
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      command: `npm run build && npm run start -- --port ${PORT}`,
      url: `${BASE_URL}/api/health`,
      reuseExistingServer: !process.env.CI,
      timeout: 300_000,
      env: {
        APP_ENV: "test",
        APP_BASE_URL: BASE_URL,
        PAGES_BASE_URL: BASE_URL,
        DATABASE_URL: E2E_DATABASE_URL,
        // A test-only value; the end-to-end database holds no real data.
        LOOKUP_HASH_KEY: "e2e-only-lookup-hash-key-0123456789",
      },
    },
  ],
});
