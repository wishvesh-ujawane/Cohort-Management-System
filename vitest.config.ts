import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
import { z } from "zod";
import { TEST_DATABASE_URL } from "./tests/db/test-database.ts";

const { version } = z
  .object({ version: z.string() })
  .parse(JSON.parse(readFileSync("package.json", "utf8")));

export default defineConfig({
  resolve: {
    alias: {
      "@db": fileURLToPath(new URL("./db", import.meta.url)),
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    include: ["src/**/*.test.ts", "src/**/*.test.tsx", "tests/db/**/*.test.ts"],
    environment: "node",
    // A fresh in-memory PGlite per run. It runs one session at a time, so files run in turn.
    globalSetup: ["tests/db/global-setup.ts"],
    fileParallelism: false,
    // A complete test configuration, so server modules validate the environment as they would
    // in any deployment. No value here is a secret.
    env: {
      APP_ENV: "test",
      APP_BASE_URL: "http://admin.test",
      PAGES_BASE_URL: "http://pages.test",
      DATABASE_URL: TEST_DATABASE_URL,
      LOOKUP_HASH_KEY: "test-only-lookup-hash-key-0123456789",
      APP_VERSION: version,
    },
  },
});
