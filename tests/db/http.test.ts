import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { StaffActor } from "@/core/kernel/actor";
import { createDatabase, type Database } from "@/server/db/client";
import { loadStaffActor } from "@/server/db/staff-actor";
import { healthResponse } from "@/server/health";
import {
  handleInternalRequest,
  type InternalApiOptions,
} from "@/server/http/internal-api";
import {
  actorFor,
  closeTestDatabase,
  createOrganisation,
  createStaff,
  superuser,
  testDatabase,
} from "./helpers";

// Nothing listens on port 1, so every connection is refused at once: the database is down.
let unreachable: Database | undefined;
function unreachableDatabase(): Database {
  unreachable ??= createDatabase(
    "postgres://postgres@127.0.0.1:1/postgres?sslmode=disable",
  );
  return unreachable;
}

afterAll(async () => {
  await unreachable?.pool.end();
  await closeTestDatabase();
});

const ADMIN = "http://admin.test";

function post(
  path: string,
  body: unknown,
  headers: Record<string, string> = {},
): Request {
  return new Request(`${ADMIN}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: ADMIN, ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("internal endpoints", () => {
  let actor: StaffActor;
  let signedIn: InternalApiOptions;
  let signedOut: InternalApiOptions;

  beforeAll(async () => {
    const orgId = await createOrganisation();
    actor = await actorFor(orgId, await createStaff(orgId));
    signedIn = {
      database: testDatabase(),
      appBaseUrl: ADMIN,
      resolveActor: async () => actor,
    };
    signedOut = { ...signedIn, resolveActor: async () => null };
  });

  it("answers a query in the standard envelope", async () => {
    const response = await handleInternalRequest(
      post(
        "/api/app/queries/system.about",
        { params: {} },
        { "X-Request-Id": "req-1" },
      ),
      "query",
      "system.about",
      signedIn,
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toEqual({
      ok: true,
      outcome: "done",
      data: { version: process.env.APP_VERSION },
      meta: { requestId: "req-1" },
    });
  });

  it("refuses a request from another origin or without a JSON body type", async () => {
    const crossOrigin = await handleInternalRequest(
      post(
        "/api/app/queries/system.about",
        { params: {} },
        { Origin: "https://evil.test" },
      ),
      "query",
      "system.about",
      signedIn,
    );
    const formPost = await handleInternalRequest(
      post("/api/app/queries/system.about", "params=", {
        "Content-Type": "application/x-www-form-urlencoded",
      }),
      "query",
      "system.about",
      signedIn,
    );
    expect([crossOrigin.status, formPost.status]).toEqual([403, 403]);
    expect((await crossOrigin.json()).error.code).toBe("not_permitted");
  });

  it("answers unauthenticated without a session", async () => {
    const response = await handleInternalRequest(
      post("/api/app/queries/system.about", { params: {} }),
      "query",
      "system.about",
      signedOut,
    );
    expect(response.status).toBe(401);
    expect((await response.json()).error).toEqual({
      code: "unauthenticated",
      wordingKey: "error.unauthenticated",
    });
  });

  it("answers not found for an unknown action or query", async () => {
    const action = await handleInternalRequest(
      post("/x", { input: {} }),
      "action",
      "no.such",
      signedIn,
    );
    const query = await handleInternalRequest(
      post("/x", { params: {} }),
      "query",
      "no.such",
      signedIn,
    );
    expect([action.status, query.status]).toEqual([404, 404]);
  });

  it("rejects malformed JSON, unknown body fields and oversized bodies", async () => {
    const malformed = await handleInternalRequest(
      post("/x", "{"),
      "query",
      "system.about",
      signedIn,
    );
    const extra = await handleInternalRequest(
      post("/x", { params: {}, sort: [] }),
      "query",
      "system.about",
      signedIn,
    );
    const oversized = await handleInternalRequest(
      post("/x", { params: { note: "x".repeat(70 * 1024) } }),
      "query",
      "system.about",
      signedIn,
    );
    expect([malformed.status, extra.status, oversized.status]).toEqual([
      422, 422, 413,
    ]);
    expect((await extra.json()).error.fields).toEqual([
      { path: "", code: "unrecognized_keys" },
    ]);
  });

  it("accepts JSON with a charset, and a query body without params", async () => {
    const withCharset = await handleInternalRequest(
      post(
        "/x",
        { params: {} },
        { "Content-Type": "application/json; charset=utf-8" },
      ),
      "query",
      "system.about",
      signedIn,
    );
    const noParams = await handleInternalRequest(
      post("/x", {}),
      "query",
      "system.about",
      signedIn,
    );
    expect([withCharset.status, noParams.status]).toEqual([200, 200]);
  });

  it("refuses a request with no Origin or an opaque one", async () => {
    const statuses: number[] = [];
    for (const origin of ["", "null", `${ADMIN}.evil.test`]) {
      const request = post("/x", { params: {} });
      if (origin) {
        request.headers.set("Origin", origin);
      } else {
        request.headers.delete("Origin");
      }
      statuses.push(
        (
          await handleInternalRequest(
            request,
            "query",
            "system.about",
            signedIn,
          )
        ).status,
      );
    }
    expect(statuses).toEqual([403, 403, 403]);
  });

  it("rejects an empty body, a body that is not an object, and unknown query parameters", async () => {
    const responses = await Promise.all(
      ["", "[]", JSON.stringify({ params: { extra: true } })].map((body) =>
        handleInternalRequest(
          post("/x", body),
          "query",
          "system.about",
          signedIn,
        ),
      ),
    );
    expect(responses.map((response) => response.status)).toEqual([
      422, 422, 422,
    ]);
    expect((await responses[0]?.json()).error.fields).toEqual([
      { path: "", code: "invalid_json" },
    ]);
    expect((await responses[2]?.json()).error.fields).toEqual([
      { path: "extra", code: "unrecognized_keys" },
    ]);
  });

  it("refuses a declared oversized body without reading it", async () => {
    const response = await handleInternalRequest(
      post("/x", { params: {} }, { "Content-Length": String(65 * 1024) }),
      "query",
      "system.about",
      signedIn,
    );
    expect(response.status).toBe(413);
    expect((await response.json()).error.code).toBe("payload_too_large");
  });

  it("replaces a request identifier that is not safe to log", async () => {
    const response = await handleInternalRequest(
      post("/x", { params: {} }, { "X-Request-Id": "bad id <script>" }),
      "query",
      "system.about",
      signedIn,
    );
    const requestId = response.headers.get("X-Request-Id");
    expect(requestId).toMatch(/^[0-9a-f-]{36}$/);
    expect((await response.json()).meta.requestId).toBe(requestId);
  });

  it("answers account.get with the caller's own record only", async () => {
    const orgB = await createOrganisation();
    const staffB = await createStaff(orgB);
    const actorB = await actorFor(orgB, staffB, "aal2");
    const ask = (who: StaffActor) =>
      handleInternalRequest(
        post("/x", { params: {} }),
        "query",
        "account.get",
        { ...signedIn, resolveActor: async () => who },
      );

    const [emailA, emailB] = await Promise.all(
      [actor.staffId, staffB].map(async (id) => {
        const [row] = await superuser<{ email: string }>(
          `SELECT email FROM app.staff_user WHERE id = $1`,
          [id],
        );
        return row?.email;
      }),
    );
    expect((await (await ask(actor)).json()).data).toMatchObject({
      email: emailA,
      assuranceLevel: "aal1",
    });
    expect((await (await ask(actorB)).json()).data).toMatchObject({
      email: emailB,
      assuranceLevel: "aal2",
    });
  });

  // Row security is the second line if application code builds the wrong actor (ARCHITECTURE §9.3).
  it("answers not found, never another organisation's data, for an actor naming a staff member elsewhere", async () => {
    const orgB = await createOrganisation();
    const forged: StaffActor = { ...actor, staffId: await createStaff(orgB) };
    const response = await handleInternalRequest(
      post("/x", { params: {} }),
      "query",
      "account.get",
      { ...signedIn, resolveActor: async () => forged },
    );
    expect(response.status).toBe(404);
    expect((await response.json()).error.code).toBe("not_found");
  });

  it("answers a defect with a reference, and leaks no detail in the response or the log", async () => {
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const response = await handleInternalRequest(
      post("/x", { params: {} }, { "X-Request-Id": "req-defect" }),
      "query",
      "system.about",
      {
        ...signedIn,
        resolveActor: async () => {
          throw new Error(
            'relation "app.secret_table" does not exist for person@example.test',
          );
        },
      },
    );
    const text = await response.text();
    const logged = errors.mock.calls.flat().join("\n");
    errors.mockRestore();

    expect(response.status).toBe(500);
    expect(JSON.parse(text)).toEqual({
      ok: false,
      error: {
        code: "unexpected",
        wordingKey: "error.unexpected",
        reference: "req-defect",
      },
      meta: { requestId: "req-defect" },
    });
    for (const output of [text, logged]) {
      expect(output).not.toContain("secret_table");
      expect(output).not.toContain("person@example.test");
    }
    expect(logged).toContain("req-defect");
  });

  // API §5.4: a dependency that is down answers unavailable (503), so the interface can say
  // "try again shortly" rather than reporting a defect.
  it("answers unavailable when the database cannot be reached", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const response = await handleInternalRequest(
      post("/x", { params: {} }),
      "query",
      "account.get",
      {
        database: unreachableDatabase(),
        appBaseUrl: ADMIN,
        resolveActor: (_request, requestId) =>
          loadStaffActor(unreachableDatabase(), {
            orgId: actor.orgId,
            staffId: actor.staffId,
            aal: "aal1",
            requestId,
          }),
      },
    );
    vi.restoreAllMocks();
    expect(response.status).toBe(503);
    expect((await response.json()).error.code).toBe("unavailable");
  });
});

describe("health endpoint", () => {
  it("reports the version while the database answers", async () => {
    const response = await healthResponse(testDatabase());
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      ok: true,
      version: process.env.APP_VERSION,
    });
  });

  it("reports unavailable, with no detail, when the database does not answer", async () => {
    const response = await healthResponse(unreachableDatabase());
    expect(response.status).toBe(503);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toEqual({
      ok: false,
      error: { code: "unavailable", wordingKey: "error.unavailable" },
    });
  });
});
