import { describe, expect, it } from "vitest";
import { requestHash } from "@/core/kernel/request-hash";

describe("requestHash", () => {
  it("is the same whatever the key order, so a true retry is never a conflict", async () => {
    const a = await requestHash("teams.create", {
      name: "Sales",
      tags: [{ b: 1, a: 2 }],
    });
    const b = await requestHash("teams.create", {
      tags: [{ a: 2, b: 1 }],
      name: "Sales",
    });
    expect(Buffer.from(a).equals(Buffer.from(b))).toBe(true);
  });

  it("differs when the action or the input differs", async () => {
    const base = await requestHash("teams.create", { name: "Sales" });
    const otherAction = await requestHash("teams.rename", { name: "Sales" });
    const otherInput = await requestHash("teams.create", { name: "Support" });
    expect(Buffer.from(base).equals(Buffer.from(otherAction))).toBe(false);
    expect(Buffer.from(base).equals(Buffer.from(otherInput))).toBe(false);
  });
});
