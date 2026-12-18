import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { seedActiveStaff, superuser } from "./database";

async function expectNoAccessibilityViolations(page: Page): Promise<void> {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag22aa"])
    .analyze();
  expect(results.violations).toEqual([]);
}

function accountQuery(page: Page, origin: string) {
  return page.request.post("/api/app/queries/account.get", {
    headers: { "Content-Type": "application/json", Origin: origin },
    data: { params: {} },
  });
}

async function signIn(page: Page, email: string): Promise<void> {
  await page.getByTestId("dev-sign-in-email").fill(email);
  await page.getByTestId("dev-sign-in-submit").click();
}

test("a signed-out visit to a staff page asks for sign-in first", async ({
  page,
}) => {
  const response = await page.goto("/account");

  await expect(page).toHaveURL(/\/sign-in\?next=%2Faccount$/);
  expect(response?.headers()["content-security-policy"]).toBe(
    "frame-ancestors 'none'",
  );
  await expect(
    page.getByRole("heading", { level: 1, name: "Sign in" }),
  ).toBeVisible();
  await expectNoAccessibilityViolations(page);
});

test("a staff member signs in, uses the internal API, and signs out", async ({
  page,
  baseURL,
}) => {
  const origin = baseURL ?? "";
  const staff = await seedActiveStaff();

  await page.goto("/account");
  await signIn(page, staff.email);

  await expect(page).toHaveURL(/\/account$/);
  await expect(page.getByTestId("account-name")).toHaveText(staff.displayName);
  await expect(page.getByTestId("account-email")).toHaveText(staff.email);
  await expect(page.getByTestId("account-second-factor")).toHaveText(
    "Not completed in this session",
  );
  await expectNoAccessibilityViolations(page);

  const cookie = (await page.context().cookies()).find(
    (candidate) => candidate.name === "dev_session",
  );
  expect(cookie).toMatchObject({ httpOnly: true, sameSite: "Lax", path: "/" });
  expect(await page.evaluate(() => document.cookie)).not.toContain(
    "dev_session",
  );
  expect((await accountQuery(page, origin)).status()).toBe(200);

  await page.getByTestId("account-sign-out").click();

  await expect(page).toHaveURL(/\/sign-in\?notice=signed_out$/);
  await expect(page.getByTestId("sign-in-notice")).toHaveText(
    "You have signed out.",
  );
  expect((await accountQuery(page, origin)).status()).toBe(401);
  await page.goto("/account");
  await expect(page).toHaveURL(/\/sign-in\?next=%2Faccount$/);
});

test("an email with no invitation or staff record is refused", async ({
  page,
}) => {
  await page.goto("/sign-in");
  await signIn(page, "nobody@example.test");

  await expect(page).toHaveURL(/\/sign-in\?error=no_access$/);
  await expect(page.getByTestId("sign-in-error")).toBeVisible();
  expect(
    (await page.context().cookies()).some(
      (cookie) => cookie.name === "dev_session",
    ),
  ).toBe(false);
});

test("a deactivated staff member loses access on the next request", async ({
  page,
  baseURL,
}) => {
  const staff = await seedActiveStaff();
  await page.goto("/sign-in");
  await signIn(page, staff.email);
  await expect(page).toHaveURL(/\/account$/);

  await superuser(
    `UPDATE app.staff_user SET status = 'deactivated', deactivated_at = now() WHERE id = $1`,
    [staff.staffId],
  );

  expect((await accountQuery(page, baseURL ?? "")).status()).toBe(401);
  await page.reload();
  await expect(page).toHaveURL(/\/sign-in\?next=%2Faccount$/);
});

test("sign-out and the development sign-in refuse a form posted from another site", async ({
  request,
}) => {
  const signOut = await request.post("/auth/sign-out", {
    headers: { Origin: "https://attacker.example" },
  });
  const devSignIn = await request.post("/auth/dev-sign-in", {
    headers: { Origin: "https://attacker.example" },
    form: { email: "nobody@example.test", aal: "aal1" },
  });
  expect([signOut.status(), devSignIn.status()]).toEqual([403, 403]);
});
