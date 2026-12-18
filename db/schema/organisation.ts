import { sql } from "drizzle-orm";
import { char, check, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { app } from "./columns";

// One row per deployment, created by provisioning (DATABASE §5.1). It has no org_id of its own.
export const organisation = app.table(
  "organisation",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    legalName: text("legal_name").notNull(),
    displayName: text("display_name").notNull(),
    regionalProfile: text("regional_profile").notNull(),
    timeZone: text("time_zone").notNull().default("Asia/Kolkata"),
    currency: char("currency", { length: 3 }).notNull().default("INR"),
    status: text("status").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    check(
      "organisation_regional_profile_check",
      sql`${t.regionalProfile} in ('IN')`,
    ),
    check(
      "organisation_currency_check",
      sql`${t.currency} = upper(${t.currency})`,
    ),
    check(
      "organisation_status_check",
      sql`${t.status} in ('setting_up', 'live', 'suspended')`,
    ),
  ],
);

// The standard columns of DATABASE §3.1.
export function standardColumns() {
  return {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organisation.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  };
}
