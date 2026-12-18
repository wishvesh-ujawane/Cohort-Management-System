import { afterAll, describe, expect, it } from "vitest";
import { closeTestDatabase, superuser } from "./helpers";

afterAll(closeTestDatabase);

// The build fails if a table lacks row security or a policy, or escapes the owner role
// (DATABASE §9.1, §11.1).
describe("schema safety", () => {
  it("has row-level security and at least one policy on every application table", async () => {
    const rows = await superuser<{
      table_name: string;
      rls: boolean;
      policies: number;
    }>(`
      SELECT c.relname AS table_name, c.relrowsecurity AS rls,
             (SELECT count(*)::integer FROM pg_policies p
              WHERE p.schemaname = 'app' AND p.tablename = c.relname) AS policies
      FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'app' AND c.relkind = 'r'
    `);
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.filter((row) => !row.rls || row.policies === 0)).toEqual([]);
  });

  it("gives every application table and function to the owner role", async () => {
    const tables = await superuser<{ name: string }>(`
      SELECT tablename AS name FROM pg_tables WHERE schemaname = 'app' AND tableowner <> 'app_owner'
    `);
    const functions = await superuser<{ name: string }>(`
      SELECT p.proname AS name FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
      WHERE n.nspname = 'app' AND pg_get_userbyid(p.proowner) <> 'app_owner'
    `);
    expect([...tables, ...functions]).toEqual([]);
  });

  it("gives no application role a way around row security", async () => {
    const roles = await superuser<{
      rolname: string;
      rolbypassrls: boolean;
      rolcanlogin: boolean;
    }>(`
      SELECT rolname, rolbypassrls, rolcanlogin FROM pg_roles
      WHERE rolname IN ('app_owner', 'app_server', 'app_user', 'app_system') ORDER BY rolname
    `);
    expect(roles).toEqual([
      { rolname: "app_owner", rolbypassrls: false, rolcanlogin: false },
      { rolname: "app_server", rolbypassrls: false, rolcanlogin: true },
      { rolname: "app_system", rolbypassrls: false, rolcanlogin: false },
      { rolname: "app_user", rolbypassrls: false, rolcanlogin: false },
    ]);
  });

  it("does not let the public role run the kernel functions", async () => {
    const rows = await superuser<{ name: string }>(`
      SELECT p.proname AS name FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
      WHERE n.nspname = 'app' AND has_function_privilege('public', p.oid, 'EXECUTE')
    `);
    expect(rows).toEqual([]);
  });
});
