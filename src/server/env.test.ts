import { describe, expect, it } from "vitest";
import { EnvError, readEnv } from "@/server/env";

const LOCAL = {
  APP_ENV: "development",
  APP_BASE_URL: "http://localhost:3000",
  PAGES_BASE_URL: "http://localhost:3000",
  DATABASE_URL: "postgres://postgres@127.0.0.1:55432/postgres?sslmode=disable",
  LOOKUP_HASH_KEY: "l".repeat(32),
};

const HOSTED_COMPLETE = {
  APP_ENV: "preview",
  APP_BASE_URL: "https://admin.example.test",
  PAGES_BASE_URL: "https://pages.example.test",
  DATABASE_URL: "postgres://app_server@db.example.test:6543/postgres",
  NEXT_PUBLIC_SUPABASE_URL: "https://project.example.test",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "publishable-key",
  SUPABASE_SECRET_KEY: "secret-key",
  WORKER_SECRET: "w".repeat(32),
  FIELD_ENCRYPTION_KEYS: "key-1",
  LOOKUP_HASH_KEY: "h".repeat(32),
  VERCEL: "1",
};

describe("readEnv", () => {
  it("accepts a local development configuration without hosted-only variables", () => {
    expect(readEnv(LOCAL).APP_ENV).toBe("development");
  });

  it("stops on a missing base URL", () => {
    expect(() => readEnv({ ...LOCAL, APP_BASE_URL: undefined })).toThrow(
      EnvError,
    );
  });

  it("needs the database and the lookup hash key in every environment", () => {
    expect(() => readEnv({ ...LOCAL, DATABASE_URL: "" })).toThrow(
      /DATABASE_URL/,
    );
    expect(() => readEnv({ ...LOCAL, LOOKUP_HASH_KEY: "short" })).toThrow(
      /LOOKUP_HASH_KEY/,
    );
  });

  it("refuses development or test on a hosted deployment", () => {
    expect(() => readEnv({ ...LOCAL, VERCEL: "1" })).toThrow(/APP_ENV/);
    expect(() => readEnv({ ...LOCAL, APP_ENV: "test", VERCEL: "1" })).toThrow(
      /APP_ENV/,
    );
  });

  it("requires every hosted-only variable outside development and test", () => {
    expect(readEnv(HOSTED_COMPLETE).APP_ENV).toBe("preview");
    expect(() => readEnv({ ...HOSTED_COMPLETE, WORKER_SECRET: "" })).toThrow(
      /WORKER_SECRET/,
    );
  });

  it("names the variable in the error but never its value", () => {
    const secret = "not-a-url-but-secret-value";
    let message = "";
    try {
      readEnv({ ...LOCAL, DATABASE_URL: secret });
    } catch (error) {
      message = error instanceof Error ? error.message : "";
    }
    expect(message).toContain("DATABASE_URL");
    expect(message).not.toContain(secret);
  });
});
