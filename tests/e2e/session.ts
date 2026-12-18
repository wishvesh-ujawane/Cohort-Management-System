import { randomUUID } from "node:crypto";
import type { Page } from "@playwright/test";

// Sign-in attempts are limited per network address (API §13). Each sign-in here comes from its own
// address, so the suite never fills one shared bucket as it grows.
export async function signInAs(
  page: Page,
  email: string,
  options: { secondFactor?: boolean } = {},
): Promise<void> {
  await page.setExtraHTTPHeaders({
    "X-Forwarded-For": `198.51.100.${randomUUID()}`,
  });
  if (!new URL(page.url(), "http://x").pathname.startsWith("/sign-in")) {
    await page.goto("/sign-in");
  }
  await page.getByTestId("dev-sign-in-email").fill(email);
  await page
    .getByTestId(
      options.secondFactor
        ? "dev-sign-in-submit-second-factor"
        : "dev-sign-in-submit",
    )
    .click();
}
