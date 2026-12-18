import { expect, test } from "@playwright/test";

test("the health endpoint reports the version once the database answers", async ({
  request,
}) => {
  const response = await request.get("/api/health");
  expect(response.status()).toBe(200);
  expect(response.headers()["cache-control"]).toBe("no-store");
  const body = await response.json();
  expect(body.ok).toBe(true);
  expect(body.version).toMatch(/^\d+\.\d+\.\d+/);
});

test("the internal endpoints refuse a cross-origin request", async ({
  request,
}) => {
  const response = await request.post("/api/app/queries/system.about", {
    headers: {
      "Content-Type": "application/json",
      Origin: "https://attacker.example",
    },
    data: { params: {} },
  });
  expect(response.status()).toBe(403);
  expect((await response.json()).error.code).toBe("not_permitted");
});

test("the internal endpoints answer unauthenticated without a session", async ({
  request,
  baseURL,
}) => {
  const response = await request.post("/api/app/actions/staff.invite", {
    headers: {
      "Content-Type": "application/json",
      Origin: baseURL ?? "",
      "Idempotency-Key": crypto.randomUUID(),
    },
    data: { input: {} },
  });
  expect(response.status()).toBe(401);
  expect((await response.json()).error).toEqual({
    code: "unauthenticated",
    wordingKey: "error.unauthenticated",
  });
});

test("the internal endpoints accept only POST", async ({ request }) => {
  const response = await request.get("/api/app/queries/system.about");
  expect(response.status()).toBe(405);
});
