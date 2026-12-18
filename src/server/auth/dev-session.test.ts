import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  DEV_SESSION_SECONDS,
  devAuthUserId,
  issueDevSession,
  readDevSession,
} from "@/server/auth/dev-session";

describe("development session cookie", () => {
  const now = new Date("2026-12-18T10:00:00Z");
  const authUserId = randomUUID();

  it("reads back the identity and assurance level it was issued for", () => {
    const value = issueDevSession(authUserId, "aal2", now);
    expect(readDevSession(value, now)).toEqual({ authUserId, aal: "aal2" });
  });

  it("refuses a cookie once its lifetime has passed", () => {
    const value = issueDevSession(authUserId, "aal1", now);
    const later = new Date(now.getTime() + DEV_SESSION_SECONDS * 1000);
    expect(readDevSession(value, later)).toBeNull();
  });

  it("refuses a cookie whose content or signature was changed", () => {
    const [body, signature] = issueDevSession(authUserId, "aal1", now).split(
      ".",
    );
    const forgedBody = Buffer.from(
      JSON.stringify({
        sub: randomUUID(),
        aal: "aal2",
        sid: randomUUID(),
        exp: Math.floor(now.getTime() / 1000) + 60,
      }),
    ).toString("base64url");
    expect(readDevSession(`${forgedBody}.${signature}`, now)).toBeNull();
    expect(readDevSession(`${body}.${signature}x`, now)).toBeNull();
    expect(readDevSession(`${body}`, now)).toBeNull();
    expect(readDevSession(`${body}.${signature}.extra`, now)).toBeNull();
  });

  it("gives the same email the same identity, whatever its case", () => {
    expect(devAuthUserId("Person@Example.test")).toBe(
      devAuthUserId("person@example.test"),
    );
    expect(devAuthUserId("a@example.test")).not.toBe(
      devAuthUserId("b@example.test"),
    );
  });
});
