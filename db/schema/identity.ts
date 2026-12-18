import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  jsonb,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";
import { app } from "./columns";
import { organisation, standardColumns } from "./organisation";

// Identity and access (DATABASE §5.2). Only the tables Phase 0 needs; staff_absence,
// push_subscription and saved_view arrive with the phase that uses them.

const RISK_CLASSES = sql`('read', 'routine_write', 'external_send', 'money', 'publish', 'access')`;

// The permission catalogue: product data, seeded by migration, the same in every deployment.
export const permission = app.table(
  "permission",
  {
    key: text("key").primaryKey(),
    module: text("module").notNull(),
    riskClass: text("risk_class").notNull(),
    scoped: boolean("scoped").notNull(),
    requiresAal2: boolean("requires_aal2").notNull(),
    description: text("description").notNull(),
  },
  (t) => [
    check(
      "permission_risk_class_check",
      sql`${t.riskClass} in ${RISK_CLASSES}`,
    ),
  ],
);

export const team = app.table(
  "team",
  {
    ...standardColumns(),
    name: text("name").notNull(),
    leadId: uuid("lead_id").references((): AnyPgColumn => staffUser.id, {
      onDelete: "restrict",
    }),
  },
  (t) => [unique("team_org_id_name_key").on(t.orgId, t.name)],
);

export const staffUser = app.table(
  "staff_user",
  {
    ...standardColumns(),
    authUserId: uuid("auth_user_id").unique("staff_user_auth_user_id_key"),
    email: text("email").notNull(),
    displayName: text("display_name").notNull(),
    phone: text("phone"),
    avatarPath: text("avatar_path"),
    teamId: uuid("team_id").references((): AnyPgColumn => team.id, {
      onDelete: "restrict",
    }),
    status: text("status").notNull(),
    acceptsAssignment: boolean("accepts_assignment").notNull().default(true),
    accessExpiresAt: timestamp("access_expires_at", { withTimezone: true }),
    notificationPrefs: jsonb("notification_prefs").notNull().default({}),
    uiPrefs: jsonb("ui_prefs").notNull().default({}),
    deactivatedAt: timestamp("deactivated_at", { withTimezone: true }),
  },
  (t) => [
    unique("staff_user_org_id_email_key").on(t.orgId, t.email),
    check(
      "staff_user_email_check",
      sql`${t.email} = lower(${t.email}) and ${t.email} ~ '^[^@]+@[^@]+$'`,
    ),
    check("staff_user_phone_check", sql`${t.phone} ~ '^\\+[1-9][0-9]{6,14}$'`),
    check(
      "staff_user_status_check",
      sql`${t.status} in ('invited', 'active', 'deactivated')`,
    ),
    check(
      "staff_user_notification_prefs_check",
      sql`jsonb_typeof(${t.notificationPrefs}) = 'object'`,
    ),
    check(
      "staff_user_ui_prefs_check",
      sql`jsonb_typeof(${t.uiPrefs}) = 'object'`,
    ),
  ],
);

// Invitation-only access (PRD ACC-01). Accepted at the first Google sign-in by
// app.accept_sign_in (DATABASE §8.6). approval_request_id arrives with approval_request in Phase 0H.
export const invitation = app.table(
  "invitation",
  {
    ...standardColumns(),
    email: text("email").notNull(),
    roleIds: uuid("role_ids").array().notNull(),
    invitedBy: uuid("invited_by").references(() => staffUser.id, {
      onDelete: "restrict",
    }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    accessExpiresAt: timestamp("access_expires_at", { withTimezone: true }),
    acceptedAt: timestamp("accepted_at", { withTimezone: true }),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
  },
  (t) => [
    check(
      "invitation_email_check",
      sql`${t.email} = lower(${t.email}) and ${t.email} ~ '^[^@]+@[^@]+$'`,
    ),
    check("invitation_role_ids_check", sql`cardinality(${t.roleIds}) > 0`),
    // One open invitation per email; email first, because sign-in looks it up by email alone.
    uniqueIndex("invitation_email_org_id_key")
      .on(t.email, t.orgId)
      .where(sql`${t.acceptedAt} is null and ${t.revokedAt} is null`),
  ],
);

export const role = app.table(
  "role",
  {
    ...standardColumns(),
    key: text("key").notNull(),
    name: text("name").notNull(),
    isPreset: boolean("is_preset").notNull(),
    description: text("description"),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
  },
  (t) => [unique("role_org_id_key_key").on(t.orgId, t.key)],
);

// Child of role: no standard columns; reached only through its role (DATABASE §3.1).
export const rolePermission = app.table(
  "role_permission",
  {
    roleId: uuid("role_id")
      .notNull()
      .references(() => role.id, { onDelete: "cascade" }),
    permissionKey: text("permission_key")
      .notNull()
      .references(() => permission.key, { onDelete: "restrict" }),
    scope: text("scope"),
  },
  (t) => [
    primaryKey({
      name: "role_permission_pkey",
      columns: [t.roleId, t.permissionKey],
    }),
    check(
      "role_permission_scope_check",
      sql`${t.scope} in ('own', 'team', 'all')`,
    ),
  ],
);

export const staffRole = app.table(
  "staff_role",
  {
    orgId: uuid("org_id")
      .notNull()
      .references(() => organisation.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    staffUserId: uuid("staff_user_id")
      .notNull()
      .references(() => staffUser.id, { onDelete: "restrict" }),
    roleId: uuid("role_id")
      .notNull()
      .references(() => role.id, { onDelete: "restrict" }),
    grantedBy: uuid("granted_by").references(() => staffUser.id, {
      onDelete: "restrict",
    }),
  },
  (t) => [
    primaryKey({ name: "staff_role_pkey", columns: [t.staffUserId, t.roleId] }),
  ],
);
