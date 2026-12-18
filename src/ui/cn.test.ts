import { describe, expect, it } from "vitest";
import { cn } from "@/ui/cn";

describe("cn", () => {
  it("keeps a type role and a text colour together", () => {
    expect(cn("text-label", "text-text-primary")).toBe(
      "text-label text-text-primary",
    );
  });

  it("lets a later class of the same kind win", () => {
    expect(cn("text-label text-text-primary", "text-caption")).toBe(
      "text-text-primary text-caption",
    );
    expect(cn("h-control-md", "h-control-lg")).toBe("h-control-lg");
  });
});
