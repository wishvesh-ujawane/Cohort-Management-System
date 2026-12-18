import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { wording, type WordingKey } from "../../src/core/wording/catalogue";
import { seedActiveStaff } from "./database";
import { signInAs } from "./session";

// Sign-in states and the staff journey beyond the happy path (API §3.1, DESIGN §6.2, §8). Text is
// read from the wording catalogue, so a label change never needs a test change.

test("signing in with the second step completed shows it on the account page", async ({
  page,
}) => {
  const staff = await seedActiveStaff();
  await signInAs(page, staff.email, { secondFactor: true });

  await expect(page).toHaveURL(/\/account$/);
  await expect(page.getByTestId("account-second-factor")).toHaveText(
    wording("account.secondFactor.done"),
  );
});

test("a staff member can sign in and out with the keyboard alone", async ({
  page,
}) => {
  const staff = await seedActiveStaff();
  await page.setExtraHTTPHeaders({
    "X-Forwarded-For": `198.51.100.${randomUUID()}`,
  });
  await page.goto("/sign-in");

  await page.keyboard.press("Tab");
  await expect(page.getByTestId("dev-sign-in-email")).toBeFocused();
  await page.keyboard.type(staff.email);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/account$/);

  await page.keyboard.press("Tab");
  await expect(page.getByTestId("account-sign-out")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/sign-in\?notice=signed_out$/);
});

test("the browser stops an empty or malformed email before anything is sent", async ({
  page,
}) => {
  const posts: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST") {
      posts.push(request.url());
    }
  });
  await page.goto("/sign-in");
  const email = page.getByTestId("dev-sign-in-email");

  for (const value of ["", "not-an-email", "name@"]) {
    await email.fill(value);
    await page.getByTestId("dev-sign-in-submit").click();
    await expect(page).toHaveURL(/\/sign-in$/);
    expect(
      await email.evaluate((input: HTMLInputElement) => input.validity.valid),
    ).toBe(false);
  }
  expect(posts).toEqual([]);
});

const REFUSALS: ReadonlyArray<[reason: string, key: WordingKey]> = [
  ["no_access", "signIn.error.noAccess"],
  ["rate_limited", "signIn.error.rateLimited"],
  ["unavailable", "signIn.error.unavailable"],
  ["failed", "signIn.error.failed"],
];

for (const [reason, key] of REFUSALS) {
  test(`the sign-in page explains the "${reason}" refusal and lets the person try again`, async ({
    page,
  }) => {
    await page.goto(`/sign-in?error=${reason}`);
    await expect(page.getByTestId("sign-in-error")).toHaveText(wording(key));
    await expect(page.getByTestId("dev-sign-in-email")).toBeEditable();
  });
}

test("an unknown refusal reason or notice shows no message", async ({
  page,
}) => {
  await page.goto(
    `/sign-in?error=${encodeURIComponent("<img src=x onerror=alert(1)>")}&notice=hacked`,
  );
  await expect(
    page.getByRole("heading", { level: 1, name: wording("signIn.title") }),
  ).toBeVisible();
  await expect(page.getByTestId("sign-in-error")).toHaveCount(0);
  await expect(page.getByTestId("sign-in-notice")).toHaveCount(0);
  await expect(page.locator("img")).toHaveCount(0);
});

test("a return address on another site is ignored after sign-in", async ({
  page,
  baseURL,
}) => {
  const staff = await seedActiveStaff();
  await page.goto("/sign-in?next=%2F%2Fevil.example%2Fsteal");
  await signInAs(page, staff.email);
  await expect(page).toHaveURL(`${baseURL}/account`);
});

test("a signed-in staff member who opens the sign-in page goes straight to where they wanted", async ({
  page,
}) => {
  const staff = await seedActiveStaff();
  await signInAs(page, staff.email);
  await expect(page).toHaveURL(/\/account$/);

  await page.goto("/sign-in?next=%2Fdesign");
  await expect(page).toHaveURL(/\/design$/);
});

test("the internal API serves a signed-in browser in the standard envelope and refuses bad input", async ({
  page,
  baseURL,
}) => {
  const staff = await seedActiveStaff();
  await signInAs(page, staff.email);
  await expect(page).toHaveURL(/\/account$/);
  const headers = { "Content-Type": "application/json", Origin: baseURL ?? "" };

  const ok = await page.request.post("/api/app/queries/account.get", {
    headers: { ...headers, "X-Request-Id": "e2e-account" },
    data: { params: {} },
  });
  expect(ok.status()).toBe(200);
  expect(await ok.json()).toEqual({
    ok: true,
    outcome: "done",
    data: {
      displayName: staff.displayName,
      email: staff.email,
      assuranceLevel: "aal1",
    },
    meta: { requestId: "e2e-account" },
  });

  const unknownField = await page.request.post("/api/app/queries/account.get", {
    headers,
    data: { params: { staffId: randomUUID() } },
  });
  expect(unknownField.status()).toBe(422);
  expect((await unknownField.json()).error).toMatchObject({
    code: "validation_failed",
    fields: [{ path: "staffId", code: "unrecognized_keys" }],
  });

  const unknownQuery = await page.request.post("/api/app/queries/leads.list", {
    headers,
    data: { params: {} },
  });
  const unknownAction = await page.request.post(
    "/api/app/actions/staff.invite",
    {
      headers: { ...headers, "Idempotency-Key": randomUUID() },
      data: { input: {} },
    },
  );
  expect([unknownQuery.status(), unknownAction.status()]).toEqual([404, 404]);
});
