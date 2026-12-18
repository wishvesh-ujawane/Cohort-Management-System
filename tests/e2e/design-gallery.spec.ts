import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("the component gallery renders every component and passes the accessibility checks", async ({
  page,
}) => {
  await page.goto("/design");

  await expect(
    page.getByRole("heading", { level: 1, name: "Component gallery" }),
  ).toBeVisible();
  await expect(page.getByTestId("gallery-button-primary-md")).toBeEnabled();
  await expect(
    page.getByTestId("gallery-button-primary-disabled"),
  ).toBeDisabled();

  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag22aa"])
    .analyze();
  expect(results.violations).toEqual([]);
});

test("an unknown address answers with the not-found page", async ({ page }) => {
  const response = await page.goto("/no-such-page");

  expect(response?.status()).toBe(404);
  await expect(
    page.getByRole("heading", { level: 1, name: "Page not found" }),
  ).toBeVisible();
});
