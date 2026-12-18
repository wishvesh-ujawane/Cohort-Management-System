import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AppError } from "@/core/kernel/errors";
import { RATE_LIMITS } from "@/core/kernel/rate-limit";
import { expiredCookie } from "@/server/auth/cookies";
import { DEV_SESSION_COOKIE } from "@/server/auth/dev-session";
import type {
  IdentityProvider,
  ProviderIdentity,
  SessionIdentity,
} from "@/server/auth/identity";
import type { AuthOptions } from "@/server/auth/options";
import {
  handleDevSignIn,
  handleSignInCallback,
  handleSignInStart,
  handleSignOut,
} from "@/server/auth/sign-in-flow";
import { handleInternalRequest } from "@/server/http/internal-api";
import { createDatabase } from "@/server/db/client";
import { resolveStaffActor } from "@/server/session";
import {
  closeTestDatabase,
  count,
  createOrganisation,
  createRole,
  superuser,
  testDatabase,
} from "./helpers";

afterAll(closeTestDatabase);

const ADMIN = "http://admin.test";
const PROVIDER_COOKIE = "sb-test-auth-token";

interface FakeProvider extends IdentityProvider {
  ended: number;
  removed: string[];
}

function fakeProvider(
  setup: {
    identity?: ProviderIdentity | null;
    session?: SessionIdentity | null;
    failWith?: AppError;
  } = {},
): FakeProvider {
  const provider: FakeProvider = {
    ended: 0,
    removed: [],
    async startSignIn(jar, callbackUrl) {
      if (setup.failWith) {
        throw setup.failWith;
      }
      jar.setAll?.([
        { name: `${PROVIDER_COOKIE}-code-verifier`, value: "v", options: {} },
      ]);
      return `https://auth.example.test/authorize?redirect_to=${encodeURIComponent(callbackUrl)}`;
    },
    async completeSignIn(jar) {
      if (setup.failWith) {
        throw setup.failWith;
      }
      if (setup.identity) {
        jar.setAll?.([
          { name: PROVIDER_COOKIE, value: "session", options: {} },
        ]);
      }
      return setup.identity ?? null;
    },
    async readSession() {
      if (setup.failWith) {
        throw setup.failWith;
      }
      return setup.session ?? null;
    },
    async refreshSession() {},
    async endSession(jar) {
      provider.ended += 1;
      jar.setAll?.(
        jar
          .getAll()
          .filter((cookie) => cookie.name.startsWith("sb-"))
          .map((cookie) => expiredCookie(cookie.name)),
      );
    },
    async removeIdentity(authUserId) {
      provider.removed.push(authUserId);
    },
  };
  return provider;
}

function hosted(provider: IdentityProvider): AuthOptions {
  return {
    database: testDatabase(),
    mode: "hosted",
    provider: () => provider,
  };
}

const development: () => AuthOptions = () => ({
  database: testDatabase(),
  mode: "development",
  provider: () => {
    throw new Error("development mode never calls the provider");
  },
});

// Each request comes from its own address, so tests never share a sign-in rate-limit bucket.
function get(path: string): Request {
  return new Request(`${ADMIN}${path}`, {
    headers: { "X-Forwarded-For": `198.51.100.${randomUUID()}` },
  });
}

function formPost(
  path: string,
  fields: Record<string, string>,
  headers: Record<string, string> = {},
): Request {
  return new Request(`${ADMIN}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Origin: ADMIN,
      "X-Forwarded-For": `198.51.100.${randomUUID()}`,
      ...headers,
    },
    body: new URLSearchParams(fields).toString(),
  });
}

function setCookies(response: Response): string[] {
  return response.headers.getSetCookie();
}

let orgId: string;
let roleId: string;

async function invite(email: string): Promise<void> {
  await superuser(
    `INSERT INTO app.invitation (org_id, email, role_ids, expires_at)
     VALUES ($1, $2, $3, now() + interval '1 day')`,
    [orgId, email, [roleId]],
  );
}

function identityFor(email: string): ProviderIdentity {
  return { authUserId: randomUUID(), email, displayName: "Fictional Person" };
}

beforeAll(async () => {
  orgId = await createOrganisation();
  roleId = await createRole(orgId, "owner", [["staff.read", null]]);
});

describe("Google sign-in on a hosted deployment", () => {
  it("starts at the provider, carrying the page to return to", async () => {
    const response = await handleSignInStart(
      get("/auth/sign-in?next=%2Fleads"),
      hosted(fakeProvider()),
    );
    expect(response.status).toBe(302);
    const location = new URL(response.headers.get("Location") ?? "");
    expect(location.origin).toBe("https://auth.example.test");
    expect(location.searchParams.get("redirect_to")).toBe(
      `${ADMIN}/auth/callback?next=%2Fleads`,
    );
    expect(setCookies(response)[0]).toMatch(
      /^sb-test-auth-token-code-verifier=v; Path=\/; HttpOnly; SameSite=Lax$/,
    );
  });

  it("accepts an invitation and returns to the requested page with the session cookie", async () => {
    const email = `invited.${randomUUID()}@example.test`;
    await invite(email);
    const provider = fakeProvider({ identity: identityFor(email) });

    const response = await handleSignInCallback(
      get("/auth/callback?code=abc&next=%2Fleads"),
      hosted(provider),
    );

    expect(response.status).toBe(302);
    expect(response.headers.get("Location")).toBe(`${ADMIN}/leads`);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(setCookies(response)).toEqual([
      "sb-test-auth-token=session; Path=/; HttpOnly; SameSite=Lax",
    ]);
    expect(provider.ended).toBe(0);
    expect(
      await count("staff_user", "email = $1 AND status = 'active'", [email]),
    ).toBe(1);
  });

  it("refuses an uninvited account: no session is kept and the account is removed", async () => {
    const identity = identityFor(`stranger.${randomUUID()}@example.test`);
    const provider = fakeProvider({ identity });

    const response = await handleSignInCallback(
      get("/auth/callback?code=abc"),
      hosted(provider),
    );

    expect(response.headers.get("Location")).toBe(
      `${ADMIN}/sign-in?error=no_access`,
    );
    expect(setCookies(response)).toEqual([
      "sb-test-auth-token=; Max-Age=0; Path=/; HttpOnly; SameSite=Lax",
    ]);
    expect(provider.ended).toBe(1);
    expect(provider.removed).toEqual([identity.authUserId]);
  });

  it("refuses a deactivated staff member without removing their account", async () => {
    const email = `leaver.${randomUUID()}@example.test`;
    await invite(email);
    const identity = identityFor(email);
    await handleSignInCallback(
      get("/auth/callback?code=first"),
      hosted(fakeProvider({ identity })),
    );
    await superuser(
      `UPDATE app.staff_user SET status = 'deactivated' WHERE email = $1`,
      [email],
    );
    const provider = fakeProvider({ identity });

    const response = await handleSignInCallback(
      get("/auth/callback?code=second"),
      hosted(provider),
    );

    expect(response.headers.get("Location")).toBe(
      `${ADMIN}/sign-in?error=no_access`,
    );
    expect([provider.ended, provider.removed]).toEqual([1, []]);
  });

  it("never returns to another site after sign-in", async () => {
    const email = `redirect.${randomUUID()}@example.test`;
    await invite(email);
    const response = await handleSignInCallback(
      get("/auth/callback?code=abc&next=%2F%2Fevil.test%2Fx"),
      hosted(fakeProvider({ identity: identityFor(email) })),
    );
    expect(response.headers.get("Location")).toBe(`${ADMIN}/account`);
  });

  it("reports a missing code as failed and a provider outage as unavailable", async () => {
    const missing = await handleSignInCallback(
      get("/auth/callback"),
      hosted(fakeProvider()),
    );
    const outage = await handleSignInCallback(
      get("/auth/callback?code=abc"),
      hosted(fakeProvider({ failWith: new AppError("unavailable") })),
    );
    expect([
      missing.headers.get("Location"),
      outage.headers.get("Location"),
    ]).toEqual([
      `${ADMIN}/sign-in?error=failed`,
      `${ADMIN}/sign-in?error=unavailable`,
    ]);
  });

  it("limits sign-in attempts per network address", async () => {
    const address = { "X-Forwarded-For": `192.0.2.${randomUUID()}` };
    const request = () =>
      new Request(`${ADMIN}/auth/callback`, { headers: address });
    for (let attempt = 0; attempt < RATE_LIMITS.signIn.limit; attempt += 1) {
      await handleSignInCallback(request(), hosted(fakeProvider()));
    }
    const refused = await handleSignInCallback(
      request(),
      hosted(fakeProvider()),
    );
    expect(refused.headers.get("Location")).toBe(
      `${ADMIN}/sign-in?error=rate_limited`,
    );
  });

  it("does not exist in development, where the development sign-in stands in", async () => {
    const response = await handleSignInCallback(
      get("/auth/callback?code=abc"),
      development(),
    );
    expect(response.status).toBe(404);
  });

  it("reports a provider that cannot start sign-in as unavailable", async () => {
    const response = await handleSignInStart(
      get("/auth/sign-in?next=%2Fleads"),
      hosted(fakeProvider({ failWith: new AppError("unavailable") })),
    );
    expect(response.headers.get("Location")).toBe(
      `${ADMIN}/sign-in?error=unavailable&next=%2Fleads`,
    );
    expect(setCookies(response)).toEqual([]);
  });

  it("treats a cancelled or reused code as failed and keeps no session", async () => {
    const provider = fakeProvider({ identity: null });
    const response = await handleSignInCallback(
      get("/auth/callback?code=reused"),
      hosted(provider),
    );
    expect(response.headers.get("Location")).toBe(
      `${ADMIN}/sign-in?error=failed`,
    );
    expect(setCookies(response)).toEqual([]);
    expect(provider.removed).toEqual([]);
  });
});

describe("starting sign-in in development", () => {
  it("sends the person to the development sign-in, keeping only a safe return address", async () => {
    const safe = await handleSignInStart(
      get("/auth/sign-in?next=%2Fleads%3Fview%3Dtoday"),
      development(),
    );
    const unsafe = await handleSignInStart(
      get("/auth/sign-in?next=%2F%2Fevil.test"),
      development(),
    );
    expect([safe.status, unsafe.status]).toEqual([302, 302]);
    expect(safe.headers.get("Location")).toBe(
      `${ADMIN}/sign-in?next=%2Fleads%3Fview%3Dtoday`,
    );
    expect(unsafe.headers.get("Location")).toBe(
      `${ADMIN}/sign-in?next=%2Faccount`,
    );
  });
});

describe("resolving the signed-in staff member on each request", () => {
  async function resolveWith(session: SessionIdentity | null) {
    return resolveStaffActor(
      new Request(`${ADMIN}/x`),
      "test",
      hosted(fakeProvider({ session })),
    );
  }

  it("loads the staff member and the session's assurance level", async () => {
    const email = `resolved.${randomUUID()}@example.test`;
    await invite(email);
    const identity = identityFor(email);
    await handleSignInCallback(
      get("/auth/callback?code=abc"),
      hosted(fakeProvider({ identity })),
    );

    const actor = await resolveWith({
      authUserId: identity.authUserId,
      aal: "aal2",
    });

    expect(actor).toMatchObject({ orgId, aal: "aal2", interface: "screen" });
    expect([...(actor?.grants.keys() ?? [])]).toEqual(["staff.read"]);

    await superuser(
      `UPDATE app.staff_user SET status = 'deactivated' WHERE email = $1`,
      [email],
    );
    expect(
      await resolveWith({ authUserId: identity.authUserId, aal: "aal2" }),
    ).toBeNull();
  });

  it("finds no one for an unknown identity or no session", async () => {
    expect(
      await resolveWith({ authUserId: randomUUID(), aal: "aal1" }),
    ).toBeNull();
    expect(await resolveWith(null)).toBeNull();
  });

  it("reports a provider outage as unavailable, never as signed out", async () => {
    const attempt = resolveStaffActor(
      new Request(`${ADMIN}/x`),
      "test",
      hosted(fakeProvider({ failWith: new AppError("unavailable") })),
    );
    await expect(attempt).rejects.toMatchObject({ code: "unavailable" });
  });
});

describe("sign-out", () => {
  it("refuses a form posted from another site", async () => {
    const provider = fakeProvider();
    const response = await handleSignOut(
      formPost("/auth/sign-out", {}, { Origin: "https://evil.test" }),
      hosted(provider),
    );
    expect(response.status).toBe(403);
    expect(provider.ended).toBe(0);
  });

  it("ends the session at the provider and clears its cookie", async () => {
    const provider = fakeProvider();
    const response = await handleSignOut(
      formPost("/auth/sign-out", {}, { Cookie: `${PROVIDER_COOKIE}=session` }),
      hosted(provider),
    );
    expect(response.status).toBe(303);
    expect(response.headers.get("Location")).toBe(
      `${ADMIN}/sign-in?notice=signed_out`,
    );
    expect(provider.ended).toBe(1);
    expect(setCookies(response)).toEqual([
      "sb-test-auth-token=; Max-Age=0; Path=/; HttpOnly; SameSite=Lax",
    ]);
  });

  it("clears the development session cookie", async () => {
    const response = await handleSignOut(
      formPost("/auth/sign-out", {}),
      development(),
    );
    expect(setCookies(response)).toEqual([
      "dev_session=; Max-Age=0; Path=/; HttpOnly; SameSite=Lax",
    ]);
  });
});

describe("the development sign-in", () => {
  let email: string;

  beforeAll(async () => {
    email = `dev.${randomUUID()}@example.test`;
    await invite(email);
  });

  it("signs in an invited email and sets an HttpOnly session cookie the server accepts", async () => {
    const response = await handleDevSignIn(
      formPost("/auth/dev-sign-in", {
        email: email.toUpperCase(),
        aal: "aal2",
        next: "/leads",
      }),
      development(),
    );

    expect(response.status).toBe(303);
    expect(response.headers.get("Location")).toBe(`${ADMIN}/leads`);
    const [cookie] = setCookies(response);
    expect(cookie).toMatch(
      /^dev_session=[\w-]+\.[\w-]+; Max-Age=28800; Path=\/; HttpOnly; SameSite=Lax$/,
    );

    const value = cookie?.split(";")[0] ?? "";
    const actor = await resolveStaffActor(
      new Request(`${ADMIN}/x`, { headers: { Cookie: value } }),
      "test",
      development(),
    );
    expect(actor).toMatchObject({ orgId, aal: "aal2" });

    const query = await handleInternalRequest(
      new Request(`${ADMIN}/api/app/queries/account.get`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: ADMIN,
          Cookie: value,
        },
        body: JSON.stringify({ params: {} }),
      }),
      "query",
      "account.get",
      {
        database: testDatabase(),
        appBaseUrl: ADMIN,
        resolveActor: (request, requestId) =>
          resolveStaffActor(request, requestId, development()),
      },
    );
    expect(await query.json()).toMatchObject({
      ok: true,
      data: { email, assuranceLevel: "aal2" },
    });
  });

  it("refuses an email with no invitation or staff record, and sets no cookie", async () => {
    const response = await handleDevSignIn(
      formPost("/auth/dev-sign-in", {
        email: `nobody.${randomUUID()}@example.test`,
        aal: "aal1",
      }),
      development(),
    );
    expect(response.headers.get("Location")).toBe(
      `${ADMIN}/sign-in?error=no_access`,
    );
    expect(setCookies(response)).toEqual([]);
  });

  it("refuses a malformed form, another site, and any hosted deployment", async () => {
    const malformed = await handleDevSignIn(
      formPost("/auth/dev-sign-in", { email, aal: "aal3" }),
      development(),
    );
    const crossSite = await handleDevSignIn(
      formPost(
        "/auth/dev-sign-in",
        { email, aal: "aal1" },
        { Origin: "https://evil.test" },
      ),
      development(),
    );
    const onHosted = await handleDevSignIn(
      formPost("/auth/dev-sign-in", { email, aal: "aal1" }),
      hosted(fakeProvider()),
    );
    expect(malformed.headers.get("Location")).toBe(
      `${ADMIN}/sign-in?error=failed`,
    );
    expect([crossSite.status, onHosted.status]).toEqual([403, 404]);
  });

  it("does not accept a forged session cookie", async () => {
    const actor = await resolveStaffActor(
      new Request(`${ADMIN}/x`, {
        headers: { Cookie: `${DEV_SESSION_COOKIE}=forged.value` },
      }),
      "test",
      development(),
    );
    expect(actor).toBeNull();
  });

  it("accepts the invited email typed with spaces and capitals", async () => {
    const response = await handleDevSignIn(
      formPost("/auth/dev-sign-in", {
        email: `  ${email.toUpperCase()}  `,
        aal: "aal1",
      }),
      development(),
    );
    expect(response.headers.get("Location")).toBe(`${ADMIN}/account`);
    expect(setCookies(response)[0]).toMatch(/^dev_session=/);
  });

  it("refuses each malformed form and sets no cookie", async () => {
    const malformed: Array<Record<string, string>> = [
      { email: "not-an-email", aal: "aal1" },
      { email: "", aal: "aal1" },
      { email: `${email}\u0000`, aal: "aal1" },
      { email, aal: "" },
      { email },
      { aal: "aal1" },
      { email, aal: "aal1", role: "owner" },
    ];
    for (const fields of malformed) {
      const response = await handleDevSignIn(
        formPost("/auth/dev-sign-in", fields),
        development(),
      );
      expect(response.headers.get("Location")).toBe(
        `${ADMIN}/sign-in?error=failed`,
      );
      expect(setCookies(response)).toEqual([]);
    }
  });

  it("refuses a form declared larger than the limit", async () => {
    const response = await handleDevSignIn(
      formPost(
        "/auth/dev-sign-in",
        { email, aal: "aal1" },
        { "Content-Length": String(5 * 1024) },
      ),
      development(),
    );
    expect(response.headers.get("Location")).toBe(
      `${ADMIN}/sign-in?error=failed`,
    );
  });

  it("refuses a deactivated staff member", async () => {
    const leaver = `dev.leaver.${randomUUID()}@example.test`;
    await invite(leaver);
    await handleDevSignIn(
      formPost("/auth/dev-sign-in", { email: leaver, aal: "aal1" }),
      development(),
    );
    await superuser(
      `UPDATE app.staff_user SET status = 'deactivated' WHERE email = $1`,
      [leaver],
    );
    const response = await handleDevSignIn(
      formPost("/auth/dev-sign-in", { email: leaver, aal: "aal1" }),
      development(),
    );
    expect(response.headers.get("Location")).toBe(
      `${ADMIN}/sign-in?error=no_access`,
    );
    expect(setCookies(response)).toEqual([]);
  });

  it("reports a database that cannot be reached as unavailable and sets no cookie", async () => {
    const down = createDatabase(
      "postgres://postgres@127.0.0.1:1/postgres?sslmode=disable",
    );
    try {
      const response = await handleDevSignIn(
        formPost("/auth/dev-sign-in", { email, aal: "aal1" }),
        { ...development(), database: down },
      );
      expect(response.headers.get("Location")).toBe(
        `${ADMIN}/sign-in?error=unavailable`,
      );
      expect(setCookies(response)).toEqual([]);
    } finally {
      await down.pool.end();
    }
  });
});
