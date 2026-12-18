import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  index,
  integer,
  jsonb,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { app, bytea } from "./columns";
import { staffUser } from "./identity";
import { organisation, standardColumns } from "./organisation";

// Automation and control (DATABASE §5.8): the tables the action pipeline writes in every
// transaction. Approvals and notifications arrive in Phase 0H.

const ACTOR_KINDS = sql`('staff', 'automation', 'public', 'system')`;
const INTERFACES = sql`('screen', 'automation', 'public_api', 'webhook', 'worker', 'provisioning')`;

// Business events. Log, append-only: no updated_at; a trigger rejects update and delete.
export const event = app.table(
  "event",
  {
    id: bigint("id", { mode: "bigint" })
      .primaryKey()
      .generatedAlwaysAsIdentity(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organisation.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    type: text("type").notNull(),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull(),
    actorKind: text("actor_kind").notNull(),
    actorStaffId: uuid("actor_staff_id").references(() => staffUser.id, {
      onDelete: "restrict",
    }),
    interface: text("interface").notNull(),
    subjectType: text("subject_type").notNull(),
    subjectId: uuid("subject_id").notNull(),
    data: jsonb("data").notNull(),
    isSilent: boolean("is_silent").notNull().default(false),
  },
  (t) => [
    check("event_actor_kind_check", sql`${t.actorKind} in ${ACTOR_KINDS}`),
    check("event_interface_check", sql`${t.interface} in ${INTERFACES}`),
    check("event_data_check", sql`jsonb_typeof(${t.data}) = 'object'`),
    index("event_org_id_type_occurred_at_idx").on(
      t.orgId,
      t.type,
      t.occurredAt,
    ),
    index("event_subject_type_subject_id_idx").on(t.subjectType, t.subjectId),
  ],
);

export const job = app.table(
  "job",
  {
    ...standardColumns(),
    kind: text("kind").notNull(),
    payload: jsonb("payload").notNull(),
    status: text("status").notNull().default("queued"),
    dueAt: timestamp("due_at", { withTimezone: true }).notNull(),
    attempts: integer("attempts").notNull().default(0),
    maxAttempts: integer("max_attempts").notNull(),
    lockedUntil: timestamp("locked_until", { withTimezone: true }),
    idempotencyKey: text("idempotency_key").notNull(),
    causeEventId: bigint("cause_event_id", { mode: "bigint" }).references(
      () => event.id,
      {
        onDelete: "restrict",
      },
    ),
    lastError: text("last_error"),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
  },
  (t) => [
    unique("job_org_id_idempotency_key_key").on(t.orgId, t.idempotencyKey),
    check(
      "job_status_check",
      sql`${t.status} in ('queued', 'running', 'retry', 'succeeded', 'dead', 'uncertain', 'cancelled')`,
    ),
    check("job_payload_check", sql`jsonb_typeof(${t.payload}) = 'object'`),
    check(
      "job_attempts_check",
      sql`${t.attempts} >= 0 and ${t.maxAttempts} >= 1`,
    ),
    index("job_due_at_idx")
      .on(t.dueAt)
      .where(sql`${t.status} in ('queued', 'retry')`),
    index("job_org_id_finished_at_idx")
      .on(t.orgId, t.finishedAt.desc())
      .where(sql`${t.status} in ('dead', 'uncertain')`),
  ],
);

export const idempotencyRecord = app.table(
  "idempotency_record",
  {
    ...standardColumns(),
    scope: text("scope").notNull(),
    key: text("key").notNull(),
    requestHash: bytea("request_hash").notNull(),
    result: jsonb("result").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (t) => [
    unique("idempotency_record_org_id_scope_key_key").on(
      t.orgId,
      t.scope,
      t.key,
    ),
    index("idempotency_record_expires_at_idx").on(t.expiresAt),
  ],
);

// Who did what (PRD ACC-05). Log, append-only.
export const auditEntry = app.table(
  "audit_entry",
  {
    id: bigint("id", { mode: "bigint" })
      .primaryKey()
      .generatedAlwaysAsIdentity(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organisation.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    at: timestamp("at", { withTimezone: true }).notNull(),
    actorKind: text("actor_kind").notNull(),
    actorStaffId: uuid("actor_staff_id").references(() => staffUser.id, {
      onDelete: "restrict",
    }),
    interface: text("interface").notNull(),
    actionName: text("action_name").notNull(),
    subjectType: text("subject_type"),
    subjectId: uuid("subject_id"),
    outcome: text("outcome").notNull(),
    reason: text("reason"),
    before: jsonb("before"),
    after: jsonb("after"),
    requestId: text("request_id"),
    clientHash: bytea("client_hash"),
  },
  (t) => [
    check(
      "audit_entry_actor_kind_check",
      sql`${t.actorKind} in ${ACTOR_KINDS}`,
    ),
    check("audit_entry_interface_check", sql`${t.interface} in ${INTERFACES}`),
    check(
      "audit_entry_outcome_check",
      sql`${t.outcome} in ('ok', 'denied', 'failed')`,
    ),
    index("audit_entry_subject_type_subject_id_at_idx").on(
      t.subjectType,
      t.subjectId,
      t.at,
    ),
    index("audit_entry_org_id_action_name_at_idx").on(
      t.orgId,
      t.actionName,
      t.at,
    ),
  ],
);
