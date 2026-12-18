import { describe, expect, it } from "vitest";
import { AFTER_SIGN_IN, safeNextPath } from "@/server/auth/sign-in-flow";

describe("the page to return to after sign-in", () => {
  it("keeps a path on this host, with its query", () => {
    expect(safeNextPath("/leads?view=today")).toBe("/leads?view=today");
    expect(safeNextPath("/design")).toBe("/design");
    // Encoded slashes stay a path on this host once resolved against it.
    expect(safeNextPath("/%2F%2Fevil.test")).toBe("/%2F%2Fevil.test");
  });

  it("refuses other sites, schemes and the sign-in routes themselves", () => {
    for (const unsafe of [
      "//evil.test/path",
      "/\\evil.test",
      "///evil.test",
      "/\\/evil.test",
      "https://evil.test",
      "HTTPS://evil.test",
      "javascript:alert(1)",
      " /account",
      "/account\r\nSet-Cookie: x=1",
      "/account#\u0000",
      "leads",
      "/auth/callback",
      "/auth/sign-out",
      "/sign-in?next=/account",
      "/path with space",
      "",
      null,
      undefined,
    ]) {
      expect(safeNextPath(unsafe)).toBe(AFTER_SIGN_IN);
    }
  });
});
