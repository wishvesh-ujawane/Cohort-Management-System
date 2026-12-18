# Cohort Management System — Database

*Working name. The complete data model for Phase 0 and Phase 1, and the rules every later table follows.*

| | |
|---|---|
| **Version** | 0.4 (0.4 recorded sign-in: the `invitation` table as built, the sign-in functions in §8.6, the sign-in rate-limit policy and decision DB-7; 0.3 recorded the Phase 0 migrations: the `require_actor` kernel helper, the table domains of the permission-only policies, and the read-policy rule for inserts that return rows; 0.2 recorded the owner's approval of DB-1 to DB-6; 0.1 was the first draft) |
| **Status** | Approved by the owner on 18 December 2026. Items marked **[VERIFY]** are still proven in Phase 0 before anything depends on them. |
| **Sources of truth** | [PRD.md](./PRD.md) (v3.1) for what is stored and why. [ARCHITECTURE.md](./ARCHITECTURE.md) (v0.3) for how the database is used. This file for the tables. |
| **Owner** | Wishvesh Ujawane |
| **Scope** | Phase 0 and Phase 1 tables in build detail (PRD §4). Later phases are listed in §15 and get their own design before they are built. |

---

## 1. Technology

| Item | Choice | Reason |
|---|---|---|
| Database | PostgreSQL on Supabase, one project per business, Mumbai region | PRD §14 and §15; ARCHITECTURE AD-9 |
| Major version | The version Supabase provisions for new projects, recorded per deployment at provisioning **[VERIFY]** | Every deployment and the CI concurrency job use the same major (ARCHITECTURE §8.3) |
| Local and test database | PGlite 0.6.3 with socket server 0.3.3 | ARCHITECTURE AD-12. Roles, row-level security and the extensions below were tested on it on 17 December 2026. |
| Access | Drizzle over a pooled connection, from the server only | ARCHITECTURE AD-1, AD-2 |
| Extensions | `pg_trgm` for fuzzy search; `pgcrypto` only if a database function needs hashing | Both tested on PGlite. `gen_random_uuid()` is built in. |
| Platform-only features | `pg_cron` and `pg_net` (scheduler), Vault (secret storage), Realtime, Storage | Set up from `db/platform`, never part of the portable schema (ARCHITECTURE §8.3) |
| Not used | `citext`, Postgres enum types, table inheritance, partitioning | Lower-case text with a check is portable. Text with a check constraint is easier to migrate than an enum. Volume does not need partitions (PRD §17). |

---

## 2. Schemas and roles

### 2.1 Schemas

| Schema | Holds | Reachable from the browser |
|---|---|---|
| `app` | Every application table, view and helper function | No. Not in Supabase's exposed schemas (ARCHITECTURE AD-2). |
| `auth` | Supabase's own sign-in tables | Managed by Supabase. The application reads it only to link a signed-in identity to a staff record. |
| `storage` | Supabase's file metadata | Only through server-issued signed links. Its policies deny direct browser access. |
| `vault` | Provider credentials | Server only (ARCHITECTURE §14.2) |

### 2.2 Database roles

| Role | Logs in | Purpose |
|---|---|---|
| `app_owner` | No | Owns every table in `app`. Used only by migrations, run by CI (ARCHITECTURE AD-5). |
| `app_server` | Yes | The application's connection user. It holds no table rights itself. It can switch to the two roles below. |
| `app_user` | No | Taken with `set local role` inside a staff actor transaction. Row-level security applies. |
| `app_system` | No | Taken inside a system transaction: worker, webhook intake, public capture, provisioning. Row-level security applies, limited to the organisation. |

- No application role has `BYPASSRLS`.
- `app_user` and `app_system` get only the table rights listed in §8.4. Neither can create, alter or drop anything.
- Local development and CI create the same roles, so policies behave the same everywhere.
- Locally, PGlite's socket server ignores the user name: every connection is the superuser. Row security still applies, because every transaction switches to `app_user` or `app_system` (tested, §9.1). The rule that `app_server` itself holds no table rights can only be tested on real Postgres, so the CI concurrency job tests it.

### 2.3 Transaction settings

Each actor or system transaction sets these with `set_config(name, value, true)`. They reset at commit (tested on PGlite).

| Setting | Value |
|---|---|
| `app.org_id` | The organisation |
| `app.staff_id` | The signed-in staff record; empty for the system |
| `app.actor_kind` | `staff`, `automation`, `public`, `system`; later `ai`, `mcp` |
| `app.interface` | `screen`, `automation`, `public_api`, `webhook`, `worker`, `provisioning`; later `ai`, `mcp` |
| `app.aal` | Sign-in assurance level: `aal1` or `aal2` |
| `app.request_id` | The request identifier, copied into audit entries |

Helpers read settings as `nullif(current_setting(name, true), '')`. After a transaction sets a value, Postgres reports an empty string on that connection, not null. A plain cast of that empty string raises an error instead of denying (ARCHITECTURE §8.2).

---

## 3. Conventions

### 3.1 Standard columns

Unless a table says otherwise, it has these columns. They are not repeated in §5.

| Column | Type | Rule |
|---|---|---|
| `id` | `uuid` | Primary key, default `gen_random_uuid()` |
| `org_id` | `uuid` | Not null. Foreign key to `organisation`. In every policy. |
| `created_at` | `timestamptz` | Not null, default `now()` |
| `updated_at` | `timestamptz` | Not null, default `now()`, set by one shared trigger on update |

Variations, marked on each table:

- **Append-only:** no `updated_at`. No update or delete rights for any application role. A trigger raises an error on update or delete.
- **Log:** a `bigint` identity primary key instead of `uuid`, for high-volume append-only rows.
- **Child:** no `org_id`, because the row is reached only through its parent and its policy uses the parent's. Used only where the parent is always joined.

### 3.2 Types

| Data | Type and check |
|---|---|
| Identifiers | `uuid`; `bigint` identity for log tables |
| Status and kind values | `text` with a check constraint listing allowed values |
| Times | `timestamptz`, stored in UTC (PRD §14) |
| Calendar dates | `date`, for things with no time of day, such as the date a payment was made |
| Money | `bigint` in the smallest unit (paise), with `currency char(3)`, uppercase checked. Amounts are never `numeric` or floating point (PRD §14). |
| Email | `text`, stored lower-case, checked `value = lower(value)` and for one `@` |
| Phone | `text` in E.164 form, checked `^\+[1-9][0-9]{6,14}$`. Normalised by the application (PRD LM-03). |
| Structured definitions | `jsonb`, checked `jsonb_typeof = 'object'` or `'array'`. The application validates the shape with the same schema the action uses. |
| Encrypted values | `bytea`, encrypted by the application (§10.3) |
| Lookup hashes | `bytea`, a keyed hash (HMAC) of the normalised value (§10.3) |
| Network addresses | Never stored raw. A keyed hash only, where needed. |
| File references | `text` storage path. The file lives in Supabase Storage. |
| Labels shown to staff | `text`, from settings or the wording catalogue. Code never stores display wording in a check constraint. |

### 3.3 Names

- Tables are singular, lower case with underscores: `lead`, `payment_request`.
- Foreign keys are `<table>_id`. Staff references name their role: `owner_id`, `created_by`, `verified_by`.
- Timestamps end in `_at`; dates end in `_on`.
- Indexes are named `<table>_<columns>_idx`; unique indexes `<table>_<columns>_key`.

### 3.4 Keys and deletion

- Every foreign key is `on delete restrict` unless marked otherwise. Business records are archived (`archived_at`) or anonymised, never deleted (PRD §14, "history is never overwritten").
- `on delete cascade` is used only for child rows that mean nothing alone, such as a role's permissions or a person's tags. Each is marked.
- Postgres does not index foreign keys automatically. Every foreign key used to find rows has an index, listed in §7.
- Cross-organisation references are prevented by policies and the action layer. Composite organisation keys are left for a shared service (§14).

### 3.5 Generic references

A few tables point at "any record" (audit, events, signed links, approvals). They store `subject_type text` and `subject_id uuid`. These are not foreign keys. They are used only where the PRD needs a reference to many kinds of record, and each is checked by the action that writes it.

---

## 4. Entity–relationship diagrams

Diagrams show tables and relationships only. Columns are in §5. Standard columns and `org_id` links to `organisation` are left out for readability.

### 4.1 Organisation, access and configuration

```mermaid
erDiagram
    organisation ||--o{ setting : "versioned rules"
    organisation ||--o{ site : "connects"
    organisation ||--o{ pack_load : "records"
    organisation ||--o{ setup_step : "tracks"
    organisation ||--o{ connection : "integrates"
    connection ||--o{ connection_check : "health history"
    team ||--o{ staff_user : "groups"
    staff_user ||--o{ staff_role : "holds"
    role ||--o{ staff_role : "granted as"
    role ||--o{ role_permission : "contains"
    permission ||--o{ role_permission : "listed in"
    staff_user ||--o{ staff_absence : "is away"
    staff_user ||--o{ push_subscription : "receives on"
    staff_user ||--o{ invitation : "invites"
    staff_user ||--o{ saved_view : "saves"
    staff_user ||--o{ notification : "receives"
```

### 4.2 People, sales, booking and payments

```mermaid
erDiagram
    person ||--o{ person_contact : "reached at"
    person ||--o{ person_tag : "tagged"
    tag ||--o{ person_tag : "applied"
    person ||--o{ source_event : "arrived via"
    person ||--o| lead : "is worked as"
    person ||--o{ consent : "grants or withdraws"
    person ||--o{ duplicate_candidate : "may duplicate"
    pipeline_stage ||--o{ lead : "holds"
    programme ||--o{ lead : "interests"
    staff_user ||--o{ lead : "owns"
    lead ||--o{ lead_stage_change : "moved"
    lead ||--o{ lead_assignment : "assigned"
    person ||--o{ task : "needs"
    person ||--o{ call_log : "called"
    person ||--o{ note : "noted"
    demo_slot ||--o{ booking : "seats"
    person ||--o{ booking : "books"
    person ||--o{ payment_request : "is asked to pay"
    payment_request ||--o{ payment_proof : "evidenced by"
    payment_request ||--o{ payment : "settled by"
    payment ||--o| payment_bank_ref : "restricted detail"
    payment ||--o| receipt : "receipted by"
    campaign ||--o{ source_event : "attributed"
    site ||--o{ source_event : "captured on"
    form ||--o{ form_version : "versioned"
    form_version ||--o{ form_submission : "answered"
    form_submission ||--o| source_event : "creates"
    landing_page ||--o{ landing_page_revision : "versioned"
    campaign ||--o{ tracked_link : "links"
    lead_magnet }o--|| form : "gated by"
```

### 4.3 Conversations, automation and control

```mermaid
erDiagram
    connection ||--o{ conversation : "carries"
    person |o--o{ conversation : "talks in"
    conversation ||--o{ message : "contains"
    message ||--o{ message_attachment : "attaches"
    message ||--o{ message_event : "reported"
    conversation ||--o{ conversation_read : "read by"
    template ||--o{ template_version : "versioned"
    template_version |o--o{ message : "rendered as"
    automation ||--o{ automation_version : "versioned"
    automation_version ||--o{ automation_run : "runs"
    automation_run ||--o{ automation_step_result : "records"
    automation_run |o--o{ message : "sends"
    person ||--o{ automation_pause : "paused for"
    event |o--o{ automation_run : "triggers"
    event |o--o{ job : "causes"
    approval_request ||--o{ approval_decision : "decided by"
    import ||--o{ import_row : "contains"
    import |o--o| approval_request : "held for"
    webhook_receipt |o--o| job : "processed by"
```

---

## 5. Tables

Phase 0 and Phase 1 tables, grouped as in PRD §14. Standard columns (§3.1) are not repeated. "Null" says whether a column may be empty. Personal and restricted columns are marked **P** and **R** (§10.1).

### 5.1 Organisation and configuration

#### `organisation`

One row per deployment, created by the provisioning script. Has `id`, `created_at`, `updated_at`; no `org_id`.

| Column | Type | Null | Notes |
|---|---|---|---|
| `legal_name` | text | No | Shown on receipts and legal lines |
| `display_name` | text | No | The product name shown in the panel (PRD PROV-03) |
| `regional_profile` | text | No | Check: `IN` (the only profile built) |
| `time_zone` | text | No | Default `Asia/Kolkata` |
| `currency` | char(3) | No | Default `INR` |
| `status` | text | No | `setting_up`, `live`, `suspended` |

#### `setting`

Every business rule and configuration value, versioned (PRD SET-05). One row per change. **Append-only.**

| Column | Type | Null | Notes |
|---|---|---|---|
| `key` | text | No | Such as `labels`, `modules`, `business_hours`, `holidays`, `permitted_hours`, `sla`, `caps`, `score_signals`, `approval_policies`, `brand_admin`, `brand_kit`, `brand_rules`, `payee`, `kill_switches`, `rate_limits`, `upload_limits`, `retention` |
| `version` | integer | No | Starts at 1 per key |
| `value` | jsonb | No | Validated by the key's schema in the application |
| `changed_by` | uuid | Yes | Foreign key to `staff_user`. Empty when loaded by a pack or provisioning. |
| `reason` | text | Yes | Required by the action for kill switches and caps |
| `pack_load_id` | uuid | Yes | Foreign key to `pack_load` when a pack set it |

- Unique: (`org_id`, `key`, `version`).
- The value in force is the highest version per key. Old values stay, so history and past behaviour can be explained (PRD §14).
- The `payee` key holds the legal entity's payee details, writable only with the finance permission (PRD PAY-01).
- Kill switches are a setting, so who switched them and why is kept (PRD CORE-10).

#### `pack_load`

A record of each business pack load (PRD SET-10). **Append-only.**

| Column | Type | Null | Notes |
|---|---|---|---|
| `pack_name` | text | No | |
| `pack_version` | text | No | |
| `kind` | text | No | `starter`, `demo`, `private`, `export` |
| `loaded_by` | uuid | Yes | Foreign key to `staff_user`; empty at provisioning |
| `summary` | jsonb | No | What was created, changed and left alone |

#### `site`

A website connected through the public API or embed script (PRD WEB-01, HL-01).

| Column | Type | Null | Notes |
|---|---|---|---|
| `name` | text | No | |
| `public_key` | text | No | Unique. Public by design; it identifies the site, it does not authorise anything alone. |
| `allowed_origins` | text[] | No | At least one. Exact origins only. |
| `status` | text | No | `active`, `disabled` |
| `last_seen_at` | timestamptz | Yes | Last accepted request |

#### `setup_step`

Progress through the setup wizard (PRD SETUP-01). Has `org_id`, `updated_at`; primary key (`org_id`, `step_key`).

| Column | Type | Null | Notes |
|---|---|---|---|
| `step_key` | text | No | One of the 13 wizard steps |
| `status` | text | No | `pending`, `done`, `skipped`, `blocked` |
| `reason` | text | Yes | Required when skipped or blocked |
| `updated_by` | uuid | Yes | Foreign key to `staff_user` |

#### `number_sequence`

Gap-free numbering per organisation, used for receipts. Primary key (`org_id`, `name`).

| Column | Type | Null | Notes |
|---|---|---|---|
| `name` | text | No | Such as `receipt` |
| `prefix` | text | No | From settings |
| `next_value` | bigint | No | Taken under a row lock in the same transaction as the record that uses it |

#### `programme`

The minimal Phase 1 catalogue: course-interest options and list prices (PRD SETUP-03). Phase 2 adds offerings and batches.

| Column | Type | Null | Notes |
|---|---|---|---|
| `code` | text | No | Unique per organisation |
| `name` | text | No | |
| `list_price_minor` | bigint | Yes | Check ≥ 0 |
| `currency` | char(3) | Yes | Required when a price is set |
| `status` | text | No | `active`, `archived` |
| `position` | integer | No | Display order |

### 5.2 Identity and access

#### `permission`

The product's permission catalogue. Product data, seeded by migration, the same in every deployment. Has no standard columns.

| Column | Type | Null | Notes |
|---|---|---|---|
| `key` | text | No | Primary key, such as `leads.read`, `payments.verify` |
| `module` | text | No | |
| `risk_class` | text | No | `read`, `routine_write`, `external_send`, `money`, `publish`, `access` (PRD CORE-02) |
| `scoped` | boolean | No | Whether the permission takes a record scope |
| `requires_aal2` | boolean | No | Needs a recent second factor (PRD ACC-03) |
| `description` | text | No | |

#### `team`

A sales team, used for the "team" record scope (PRD §13).

| Column | Type | Null | Notes |
|---|---|---|---|
| `name` | text | No | Unique per organisation |
| `lead_id` | uuid | Yes | Foreign key to `staff_user`, the sales lead |

#### `staff_user`

A person who works in the panel (PRD §2).

| Column | Type | Null | Notes |
|---|---|---|---|
| `auth_user_id` | uuid | Yes | Unique. Supabase's identity for this person, set at first sign-in by `app.accept_sign_in` (§8.6). Locally, the development sign-in's identity for the email (ARCHITECTURE §14.4). |
| `email` | text | No | **P**. Unique per organisation. Lower-case. |
| `display_name` | text | No | **P** |
| `phone` | text | Yes | **P**. E.164. |
| `avatar_path` | text | Yes | |
| `team_id` | uuid | Yes | Foreign key to `team` |
| `status` | text | No | `invited`, `active`, `deactivated` |
| `accepts_assignment` | boolean | No | Default true. Used by round-robin (PRD LM-06). |
| `access_expires_at` | timestamptz | Yes | Set for time-limited support access (PRD PROV-05) |
| `notification_prefs` | jsonb | No | Channels per notification kind, within the limits in settings (PRD CORE-09) |
| `ui_prefs` | jsonb | No | Density and motion preference (DESIGN §3.4, §6.5) |
| `deactivated_at` | timestamptz | Yes | |

- Deactivation takes effect on the next request, because every policy reads `status` (PRD ACC-04).
- Sessions and second factors are held by Supabase Auth. No session table here.

#### `invitation`

Invitation-only access (PRD ACC-01). The sign-in hook checks it (ARCHITECTURE §9.1).

| Column | Type | Null | Notes |
|---|---|---|---|
| `email` | text | No | **P**. Lower-case. |
| `role_ids` | uuid[] | No | Roles to grant on acceptance |
| `invited_by` | uuid | Yes | Foreign key to `staff_user`; empty for the first owner |
| `expires_at` | timestamptz | No | |
| `access_expires_at` | timestamptz | Yes | For support access only |
| `approval_request_id` | uuid | Yes | Foreign key to `approval_request` for support access |
| `accepted_at` | timestamptz | Yes | |
| `revoked_at` | timestamptz | Yes | |

- Unique: one open invitation per email (`accepted_at` and `revoked_at` empty).
- Check: at least one role in `role_ids`.
- Accepted at the first sign-in by `app.accept_sign_in` (§8.6). Only roles of the same organisation that are not archived are granted.
- `approval_request_id` is added with `approval_request` in Phase 0H, together with support access.

#### `role`

A role preset or custom role (PRD §13).

| Column | Type | Null | Notes |
|---|---|---|---|
| `key` | text | No | Unique per organisation |
| `name` | text | No | Renameable |
| `is_preset` | boolean | No | |
| `description` | text | Yes | |
| `archived_at` | timestamptz | Yes | |

#### `role_permission`

**Child** of `role`, `on delete cascade`. Primary key (`role_id`, `permission_key`).

| Column | Type | Null | Notes |
|---|---|---|---|
| `role_id` | uuid | No | Foreign key to `role` |
| `permission_key` | text | No | Foreign key to `permission` |
| `scope` | text | Yes | `own`, `team`, `all`. Required when the permission is scoped, empty otherwise. |

#### `staff_role`

Primary key (`staff_user_id`, `role_id`). Has `org_id`, `created_at`.

| Column | Type | Null | Notes |
|---|---|---|---|
| `staff_user_id` | uuid | No | Foreign key to `staff_user` |
| `role_id` | uuid | No | Foreign key to `role` |
| `granted_by` | uuid | Yes | Foreign key to `staff_user` |

- A user's permissions are the union of their roles (ARCHITECTURE §9.3). Role changes are audited and alert owners (PRD A-66).

#### `staff_absence`

Time off, used by assignment and SLAs (PRD CORE-11).

| Column | Type | Null | Notes |
|---|---|---|---|
| `staff_user_id` | uuid | No | Foreign key to `staff_user` |
| `starts_at` | timestamptz | No | |
| `ends_at` | timestamptz | No | Check: after `starts_at` |
| `reason` | text | Yes | |

#### `push_subscription`

One row per staff device for Web Push (ARCHITECTURE §6.6).

| Column | Type | Null | Notes |
|---|---|---|---|
| `staff_user_id` | uuid | No | Foreign key to `staff_user`, `on delete cascade` |
| `endpoint` | text | No | Unique |
| `p256dh` | text | No | The device's public key |
| `auth_secret` | bytea | No | **R**. Encrypted. |
| `device_label` | text | Yes | |
| `last_used_at` | timestamptz | Yes | |

#### `saved_view`

Saved list views (PRD §12).

| Column | Type | Null | Notes |
|---|---|---|---|
| `owner_id` | uuid | No | Foreign key to `staff_user` |
| `screen` | text | No | Such as `leads.list` |
| `name` | text | No | |
| `definition` | jsonb | No | Filters, columns, sort. The same shape as the address bar. |
| `shared` | boolean | No | Visible to others who can open the screen |

### 5.3 People

#### `person`

One record per human, across every role they play (PRD §3, principle 1).

| Column | Type | Null | Notes |
|---|---|---|---|
| `full_name` | text | No | **P** |
| `city` | text | Yes | **P** |
| `current_role` | text | Yes | **P**. Job title, from the form. |
| `custom` | jsonb | No | **P**. Custom field values, validated against `custom_field` |
| `first_source_event_id` | uuid | Yes | Foreign key to `source_event`. First touch (PRD LG-05). |
| `last_source_event_id` | uuid | Yes | Foreign key to `source_event`. Last touch. |
| `merged_into_id` | uuid | Yes | Foreign key to `person`. Set when merged; the row is kept (PRD LM-03). |
| `legacy_ref` | text | Yes | Old record number from an import (PRD IMP-09) |
| `import_id` | uuid | Yes | Foreign key to `import` |
| `is_test` | boolean | No | Test and sample records (PRD SETUP-06) |
| `anonymised_at` | timestamptz | Yes | Set by an erasure (§10.5) |
| `archived_at` | timestamptz | Yes | |

- Email and phone live in `person_contact`, not here, so one person can have several and each identifier belongs to one person.

#### `person_contact`

How to reach a person, and how to match them (PRD LM-02, LM-03).

| Column | Type | Null | Notes |
|---|---|---|---|
| `person_id` | uuid | No | Foreign key to `person` |
| `kind` | text | No | `email`, `phone`, `whatsapp`, `instagram` |
| `value` | text | No | **P**. Normalised: lower-case email, E.164 phone, provider identifier |
| `is_primary` | boolean | No | |
| `source` | text | No | `form`, `import`, `message`, `staff`, `booking` |
| `verified_at` | timestamptz | Yes | When a provider confirmed it, such as an inbound WhatsApp message |

- Unique: (`org_id`, `kind`, `value`). An identifier belongs to one person. A submission that matches two people creates a duplicate candidate instead of a silent merge (PRD LM-03).
- Unique: (`person_id`, `kind`) where `is_primary`.
- Check: format matches `kind`.

#### `custom_field`

Fields a business adds without code (PRD LM-02).

| Column | Type | Null | Notes |
|---|---|---|---|
| `entity` | text | No | `person`, `lead` |
| `key` | text | No | Unique per organisation and entity |
| `label` | text | No | |
| `field_type` | text | No | `text`, `number`, `date`, `choice`, `multi_choice`, `boolean` |
| `options` | jsonb | Yes | For choice types |
| `required` | boolean | No | |
| `position` | integer | No | |
| `archived_at` | timestamptz | Yes | Values remain in `custom` |

#### `tag` and `person_tag`

`tag`: `name` (unique per organisation), `color` (optional, from the chart palette, DESIGN §4.2).
`person_tag`: **child**, primary key (`person_id`, `tag_id`), both `on delete cascade`, plus `created_at` and `created_by`.

#### `source_event`

Each time a person arrives or returns (PRD §14, §21.1: repeat submissions are source events, not new leads).

| Column | Type | Null | Notes |
|---|---|---|---|
| `person_id` | uuid | No | Foreign key to `person` |
| `kind` | text | No | `form`, `booking`, `download`, `inbound_message`, `meta_lead`, `import`, `manual` |
| `occurred_at` | timestamptz | No | Original time for imports |
| `site_id` | uuid | Yes | Foreign key to `site` |
| `campaign_id` | uuid | Yes | Foreign key to `campaign` |
| `form_submission_id` | uuid | Yes | Foreign key to `form_submission`, unique |
| `utm` | jsonb | No | Source, medium, campaign, term, content |
| `referrer_host` | text | Yes | Host only, never the full address |
| `landing_path` | text | Yes | Path only, with no query string |
| `import_id` | uuid | Yes | Foreign key to `import` |

#### `duplicate_candidate`

Likely duplicates for review; never merged silently (PRD LM-03).

| Column | Type | Null | Notes |
|---|---|---|---|
| `person_a_id` | uuid | No | Foreign key to `person`. The lower identifier of the pair. |
| `person_b_id` | uuid | No | Foreign key to `person`. Check: greater than `person_a_id`. |
| `reasons` | text[] | No | `same_phone`, `same_email`, `similar_name` |
| `status` | text | No | `open`, `merged`, `linked`, `dismissed` |
| `decided_by` | uuid | Yes | Foreign key to `staff_user` |
| `decided_at` | timestamptz | Yes | |

- Unique: (`person_a_id`, `person_b_id`).

### 5.4 Consent

#### `consent`

Consent or other basis, per person, channel and purpose (PRD CNS-01). **Append-only:** each change adds a row; the latest row per (person, channel, purpose) is in force.

| Column | Type | Null | Notes |
|---|---|---|---|
| `person_id` | uuid | No | Foreign key to `person` |
| `channel` | text | No | `email`, `whatsapp`, `instagram`, `call` |
| `purpose` | text | No | `service`, `marketing`, `tracking` |
| `state` | text | No | `granted`, `withdrawn`, `not_recorded` |
| `basis` | text | No | `consent`, `enquiry`, `contract`, `legacy_import` (PRD D-24) |
| `source` | text | No | `form`, `preference_page`, `reply_stop`, `unsubscribe_link`, `import`, `staff` |
| `wording_version` | text | Yes | The consent text version shown |
| `form_submission_id` | uuid | Yes | Foreign key to `form_submission`, the evidence |
| `recorded_by` | uuid | Yes | Foreign key to `staff_user` when staff recorded it |
| `import_id` | uuid | Yes | Foreign key to `import` |

#### `suppression`

The do-not-contact, do-not-disturb and bounce list (PRD CNS-03, IMP-08). Keyed by identifier, not person, so it can be loaded before any person exists and wins over everything.

| Column | Type | Null | Notes |
|---|---|---|---|
| `kind` | text | No | `email`, `phone` |
| `value_hmac` | bytea | No | Keyed hash of the normalised identifier. The raw value is not stored. |
| `display_hint` | text | No | Masked form, such as `••••••3210` |
| `reason` | text | No | `do_not_contact`, `dnd`, `opt_out`, `bounce`, `complaint` |
| `source` | text | No | `import`, `staff`, `reply_stop`, `provider` |
| `created_by` | uuid | Yes | Foreign key to `staff_user` |
| `import_id` | uuid | Yes | Foreign key to `import` |
| `lifted_at` | timestamptz | Yes | Only when the person reverses it themselves (PRD CNS-03) |
| `lifted_reason` | text | Yes | |

- Unique: (`org_id`, `kind`, `value_hmac`) where `lifted_at` is empty.
- The outbound gateway checks this table before every send (ARCHITECTURE §5.6).

### 5.5 Sales

#### `pipeline_stage`

Configurable ordered stages (PRD LM-04).

| Column | Type | Null | Notes |
|---|---|---|---|
| `key` | text | No | Unique per organisation |
| `name` | text | No | |
| `position` | integer | No | |
| `category` | text | No | `open`, `won`, `lost`, `nurture`. Reports and automations use the category, never the name. |
| `is_entry` | boolean | No | Exactly one per organisation (partial unique index) |
| `archived_at` | timestamptz | Yes | Archived stages keep their history |

#### `lead`

The sales side of a person. At most one per person: a returning person is the same lead, re-engaged (PRD LM-06, §21.1).

| Column | Type | Null | Notes |
|---|---|---|---|
| `person_id` | uuid | No | Foreign key to `person`. Unique. |
| `stage_id` | uuid | No | Foreign key to `pipeline_stage` |
| `owner_id` | uuid | Yes | Foreign key to `staff_user`. Empty means the unassigned queue (PRD §21.2). |
| `attributed_owner_id` | uuid | Yes | Foreign key to `staff_user`. The single attributed counsellor (PRD LM-06). |
| `programme_id` | uuid | Yes | Foreign key to `programme`. Course interest. |
| `preferred_batch` | text | Yes | Free text in Phase 1; a batch reference in Phase 2 |
| `intent` | text | Yes | A value from settings |
| `score` | integer | No | Default 0. Rule-based (PRD LM-09). |
| `next_action_at` | timestamptz | Yes | |
| `next_action_note` | text | Yes | **P** |
| `agreed_price_minor` | bigint | Yes | Check ≥ 0. Outstanding balance is shown only when this is set (PRD PAY-05). |
| `agreed_currency` | char(3) | Yes | Required with the price |
| `entered_at` | timestamptz | No | When the person entered the pipeline. The original date for imports. Reports count new leads by this (PRD IMP-09, §21.1). |
| `closed_at` | timestamptz | Yes | |
| `lost_reason` | text | Yes | |
| `custom` | jsonb | No | **P** |
| `legacy_ref` | text | Yes | |
| `import_id` | uuid | Yes | Foreign key to `import` |
| `is_test` | boolean | No | |

- Payment state is not stored here. It is read from `payment_request` (PRD LM-04), so it can never disagree.

#### `lead_stage_change`

Stage history (PRD LM-04). **Append-only.**

| Column | Type | Null | Notes |
|---|---|---|---|
| `lead_id` | uuid | No | Foreign key to `lead` |
| `from_stage_id` | uuid | Yes | Foreign key to `pipeline_stage`; empty on entry |
| `to_stage_id` | uuid | No | Foreign key to `pipeline_stage` |
| `reason` | text | Yes | |
| `actor_kind` | text | No | As `app.actor_kind` |
| `actor_staff_id` | uuid | Yes | Foreign key to `staff_user` |
| `automation_run_id` | uuid | Yes | Foreign key to `automation_run` |
| `changed_at` | timestamptz | No | Original time for imports |

#### `lead_assignment`

Assignment history (PRD LM-06). **Append-only.**

| Column | Type | Null | Notes |
|---|---|---|---|
| `lead_id` | uuid | No | Foreign key to `lead` |
| `from_owner_id` | uuid | Yes | Foreign key to `staff_user` |
| `to_owner_id` | uuid | Yes | Foreign key to `staff_user`; empty means unassigned |
| `method` | text | No | `round_robin`, `manual`, `reengaged`, `import`, `reassign_proposal` |
| `actor_kind` | text | No | |
| `actor_staff_id` | uuid | Yes | Foreign key to `staff_user` |
| `assigned_at` | timestamptz | No | |

#### `task`

Work for a person, with a deadline (PRD CORE-06).

| Column | Type | Null | Notes |
|---|---|---|---|
| `kind` | text | No | `first_contact`, `follow_up`, `call_back`, `verify_payment`, `review_duplicate`, `cleanup`, `general` |
| `title` | text | No | |
| `owner_id` | uuid | Yes | Foreign key to `staff_user`; empty means unassigned |
| `person_id` | uuid | Yes | Foreign key to `person` |
| `payment_request_id` | uuid | Yes | Foreign key to `payment_request` |
| `import_id` | uuid | Yes | Foreign key to `import` |
| `due_at` | timestamptz | Yes | |
| `sla_kind` | text | Yes | `first_response`, `follow_up`, `payment_confirmation` |
| `status` | text | No | `open`, `done`, `cancelled` |
| `close_condition` | text | Yes | The condition that closes it automatically (PRD CORE-06) |
| `breached_at` | timestamptz | Yes | Set when the deadline passes |
| `escalated_at` | timestamptz | Yes | |
| `outcome` | text | Yes | |
| `completed_at` | timestamptz | Yes | |
| `completed_by` | uuid | Yes | Foreign key to `staff_user` |
| `created_by_kind` | text | No | `staff`, `automation`, `system` |

#### `call_log`

One-tap call outcomes, logged manually in Phase 1 (PRD LM-07).

| Column | Type | Null | Notes |
|---|---|---|---|
| `person_id` | uuid | No | Foreign key to `person` |
| `staff_user_id` | uuid | Yes | Foreign key to `staff_user`; empty for imported history |
| `outcome` | text | No | `connected`, `no_answer`, `call_back`, `not_interested`, `do_not_contact` |
| `note` | text | Yes | **P** |
| `called_at` | timestamptz | No | |
| `import_id` | uuid | Yes | Foreign key to `import` |

#### `note`

Free-text notes on a person's timeline.

| Column | Type | Null | Notes |
|---|---|---|---|
| `person_id` | uuid | No | Foreign key to `person` |
| `author_id` | uuid | Yes | Foreign key to `staff_user`; empty for imported notes |
| `body` | text | No | **P** |
| `noted_at` | timestamptz | No | Original time for imports |
| `import_id` | uuid | Yes | Foreign key to `import` |

#### `playbook`

Scripts and objection answers beside the lead, read-only for counsellors (PRD LM-12).

| Column | Type | Null | Notes |
|---|---|---|---|
| `title` | text | No | |
| `stage_id` | uuid | Yes | Foreign key to `pipeline_stage`; empty means every stage |
| `programme_id` | uuid | Yes | Foreign key to `programme`; empty means every programme |
| `body` | jsonb | No | Structured blocks |
| `status` | text | No | `draft`, `approved`, `archived` |
| `approved_by` | uuid | Yes | Foreign key to `staff_user` |
| `approved_at` | timestamptz | Yes | |

### 5.6 Conversations

#### `connection`

Every integration account: email domain, WhatsApp number, Instagram account, Meta lead forms, GA4, Conversions API, bot check (PRD SET-01, §14 Integrations).

| Column | Type | Null | Notes |
|---|---|---|---|
| `kind` | text | No | `email`, `whatsapp`, `instagram`, `meta_leads`, `meta_capi`, `ga4`, `turnstile`, `push` |
| `provider` | text | No | Such as `resend`, `meta`, `google`, `cloudflare`, `sandbox` |
| `external_account_id` | text | Yes | Phone number identifier, page identifier, domain |
| `display_name` | text | No | |
| `status` | text | No | `not_set_up`, `connected`, `needs_attention`, `disconnected`, `unknown` (DESIGN §6.3) |
| `secret_ids` | uuid[] | No | Vault secret identifiers. Never the secrets. |
| `capabilities` | jsonb | No | Such as template approval state, quality tier |
| `last_checked_at` | timestamptz | Yes | |
| `last_ok_at` | timestamptz | Yes | Status is from a real check, never from stored credentials (PRD SET-01) |
| `last_event_at` | timestamptz | Yes | |
| `token_expires_at` | timestamptz | Yes | For expiry warnings (PRD A-63) |
| `enabled` | boolean | No | The feature switch for gated integrations |

- Unique: (`org_id`, `kind`, `provider`, `external_account_id`).

#### `connection_check`

Health check history. **Log, append-only.** Kept for the period in §12.

| Column | Type | Null | Notes |
|---|---|---|---|
| `connection_id` | uuid | No | Foreign key to `connection` |
| `checked_at` | timestamptz | No | |
| `status` | text | No | As `connection.status` |
| `latency_ms` | integer | Yes | |
| `error_code` | text | Yes | |

#### `conversation`

A thread with one person on one channel (PRD INB-01).

| Column | Type | Null | Notes |
|---|---|---|---|
| `connection_id` | uuid | No | Foreign key to `connection` |
| `person_id` | uuid | Yes | Foreign key to `person`. Empty means the unmatched queue (PRD INB-01). |
| `external_thread_id` | text | No | The provider's thread or sender identifier |
| `assignee_id` | uuid | Yes | Foreign key to `staff_user` |
| `status` | text | No | `open`, `closed` |
| `last_message_at` | timestamptz | Yes | |
| `last_inbound_at` | timestamptz | Yes | Starts the WhatsApp service window (PRD INB-04) |
| `last_outbound_at` | timestamptz | Yes | Unanswered when inbound is later than outbound (PRD HOME-02) |

- Unique: (`connection_id`, `external_thread_id`).

#### `message`

Every message in or out, and every blocked send (PRD INB-06, CORE-04).

| Column | Type | Null | Notes |
|---|---|---|---|
| `conversation_id` | uuid | No | Foreign key to `conversation` |
| `connection_id` | uuid | No | Foreign key to `connection`. Repeated here for the uniqueness rule. |
| `direction` | text | No | `inbound`, `outbound`, `internal_note` |
| `body` | text | Yes | **P**. Never logged (PRD INB-07). |
| `subject` | text | Yes | **P**. Email only. |
| `template_version_id` | uuid | Yes | Foreign key to `template_version` |
| `sender_staff_id` | uuid | Yes | Foreign key to `staff_user` |
| `automation_run_id` | uuid | Yes | Foreign key to `automation_run` |
| `status` | text | No | Outbound: `blocked`, `scheduled`, `queued`, `accepted`, `sent`, `delivered`, `read`, `failed`, `uncertain`. Inbound: `received`. Notes: `saved`. |
| `blocked_reason` | text | Yes | `consent`, `hours`, `window`, `template`, `cap`, `provider`, `kill_switch`, `suppression`, `duplicate`, `brand` |
| `guardrails` | jsonb | Yes | The result of each guardrail check (PRD CORE-04) |
| `scheduled_for` | timestamptz | Yes | |
| `provider_message_id` | text | Yes | |
| `provider_error` | text | Yes | Shown as the provider reports it (PRD INB-06) |
| `cost_class` | text | Yes | `utility`, `marketing`, `service`, `free` |
| `is_sandbox` | boolean | No | Recorded instead of sent (ARCHITECTURE §12) |
| `idempotency_key` | text | Yes | Unique per organisation. A retry never sends twice (PRD CORE-07). |
| `sent_at`, `delivered_at`, `read_at`, `failed_at` | timestamptz | Yes | |

- Unique: (`connection_id`, `provider_message_id`) where not empty (PRD §14).
- Check: `blocked_reason` is set only when `status` is `blocked`.

#### `message_attachment`

**Child** of `message`.

| Column | Type | Null | Notes |
|---|---|---|---|
| `message_id` | uuid | No | Foreign key to `message` |
| `storage_path` | text | No | Private bucket |
| `file_name` | text | No | **P** |
| `mime_type` | text | No | |
| `size_bytes` | integer | No | Check: within the upload limit |

#### `message_event`

Delivery events from providers. **Log, append-only.**

| Column | Type | Null | Notes |
|---|---|---|---|
| `message_id` | uuid | No | Foreign key to `message` |
| `status` | text | No | As the provider reports |
| `provider_event_id` | text | No | |
| `occurred_at` | timestamptz | No | |
| `error_code` | text | Yes | |

- Unique: (`message_id`, `provider_event_id`).

#### `conversation_read`

Unread state per staff member (PRD INB-01). Primary key (`conversation_id`, `staff_user_id`). Has `org_id` and `updated_at`.

| Column | Type | Null | Notes |
|---|---|---|---|
| `conversation_id` | uuid | No | Foreign key to `conversation`, `on delete cascade` |
| `staff_user_id` | uuid | No | Foreign key to `staff_user`, `on delete cascade` |
| `last_read_at` | timestamptz | No | |

#### `snippet`

Quick replies (PRD INB-07).

| Column | Type | Null | Notes |
|---|---|---|---|
| `title` | text | No | |
| `body` | text | No | |
| `owner_id` | uuid | Yes | Foreign key to `staff_user`; empty means shared |

### 5.7 Templates

#### `template`

| Column | Type | Null | Notes |
|---|---|---|---|
| `key` | text | No | Unique per organisation |
| `name` | text | No | |
| `channel` | text | No | `email`, `whatsapp` |
| `category` | text | Yes | `utility`, `marketing`. Required for WhatsApp (PRD TPL-02). |
| `current_version_id` | uuid | Yes | Foreign key to `template_version` |
| `archived_at` | timestamptz | Yes | |

#### `template_version`

Versioned template content (PRD TPL-01). A version used by any message, or approved by Meta, cannot change; a trigger blocks updates once `locked_at` is set.

| Column | Type | Null | Notes |
|---|---|---|---|
| `template_id` | uuid | No | Foreign key to `template` |
| `version` | integer | No | Unique per template |
| `subject` | text | Yes | Email only |
| `body` | jsonb | No | Structured content with merge-field markers |
| `merge_fields` | text[] | No | From the fixed list (PRD TPL-01) |
| `language` | text | No | Default `en` |
| `provider_template_name` | text | Yes | WhatsApp |
| `provider_status` | text | No | `local_draft`, `submitted`, `approved`, `rejected`, `paused` |
| `provider_reason` | text | Yes | Rejection reason |
| `created_by` | uuid | Yes | Foreign key to `staff_user` |
| `locked_at` | timestamptz | Yes | |

### 5.8 Automation and control

#### `automation`

A recipe, sequence, rule or one-off scheduled send (PRD CORE-03, AUT-01 to AUT-04).

| Column | Type | Null | Notes |
|---|---|---|---|
| `catalogue_key` | text | Yes | Such as `A-10`, for recipes from PRD §8 |
| `kind` | text | No | `recipe`, `sequence`, `rule`, `scheduled_send` |
| `name` | text | No | |
| `status` | text | No | `off`, `test`, `on`, `paused`. Recipes start `off` (PRD AUT-01). |
| `autonomy_level` | text | No | `L0`, `L1`, `L2`, `L3` |
| `max_level` | text | No | The cap for its class (PRD §1.3). Check: `autonomy_level` ≤ `max_level`. |
| `owner_id` | uuid | Yes | Foreign key to `staff_user` |
| `current_version_id` | uuid | Yes | Foreign key to `automation_version` |
| `last_run_at` | timestamptz | Yes | |
| `last_result` | text | Yes | |

#### `automation_version`

The stored definition. The Phase 3 canvas uses the same format (PRD CORE-03, ARCHITECTURE §19). **Append-only.**

| Column | Type | Null | Notes |
|---|---|---|---|
| `automation_id` | uuid | No | Foreign key to `automation` |
| `version` | integer | No | Unique per automation |
| `definition` | jsonb | No | Trigger, audience filter, steps, stop conditions. Conditions are declarative, never code (PRD §19.1). |
| `created_by` | uuid | Yes | Foreign key to `staff_user` |

#### `automation_run`

One run for one subject (PRD CORE-08).

| Column | Type | Null | Notes |
|---|---|---|---|
| `automation_version_id` | uuid | No | Foreign key to `automation_version` |
| `trigger_event_id` | bigint | Yes | Foreign key to `event` |
| `person_id` | uuid | Yes | Foreign key to `person` |
| `status` | text | No | `running`, `waiting`, `completed`, `stopped`, `blocked`, `failed` |
| `next_step_index` | integer | Yes | For sequences |
| `stop_reason` | text | Yes | `reply`, `opt_out`, `booking`, `stage_change`, `paused`, `kill_switch`, `manual` |
| `stopped_by` | uuid | Yes | Foreign key to `staff_user` |
| `started_at` | timestamptz | No | |
| `ended_at` | timestamptz | Yes | |

- Unique: (`automation_version_id`, `person_id`) where `status` is `running` or `waiting`. A person cannot be in the same automation twice at once (PRD AUT-07).

#### `automation_step_result`

What each step decided and did (PRD CORE-08). **Child** of `automation_run`, **append-only**.

| Column | Type | Null | Notes |
|---|---|---|---|
| `automation_run_id` | uuid | No | Foreign key to `automation_run` |
| `step_index` | integer | No | |
| `action_name` | text | No | |
| `outcome` | text | No | `done`, `skipped`, `blocked`, `failed`, `approval_requested` |
| `guardrails` | jsonb | Yes | |
| `message_id` | uuid | Yes | Foreign key to `message` |
| `approval_request_id` | uuid | Yes | Foreign key to `approval_request` |
| `detail` | jsonb | Yes | No personal data |

#### `automation_pause`

A person paused from one automation or from all of them (PRD CORE-08).

| Column | Type | Null | Notes |
|---|---|---|---|
| `person_id` | uuid | No | Foreign key to `person` |
| `automation_id` | uuid | Yes | Foreign key to `automation`; empty means all |
| `paused_by` | uuid | No | Foreign key to `staff_user` |
| `reason` | text | Yes | |
| `ended_at` | timestamptz | Yes | |

#### `event`

Business events (PRD CORE-01). **Log, append-only.**

| Column | Type | Null | Notes |
|---|---|---|---|
| `type` | text | No | Such as `lead.created`, `message.received`, `booking.made`, `payment.verified`, `job.failed` |
| `occurred_at` | timestamptz | No | |
| `actor_kind` | text | No | |
| `actor_staff_id` | uuid | Yes | Foreign key to `staff_user` |
| `interface` | text | No | |
| `subject_type` | text | No | |
| `subject_id` | uuid | No | |
| `data` | jsonb | No | Identifiers and changed field names only. No personal data. |
| `is_silent` | boolean | No | True for imports. No outreach automation listens to silent events (PRD IMP-07). |

#### `job`

Every delayed or background unit of work (PRD CORE-07, ARCHITECTURE §11).

| Column | Type | Null | Notes |
|---|---|---|---|
| `kind` | text | No | Such as `send_message`, `process_webhook`, `import_rows`, `check_connection`, `deadline` |
| `payload` | jsonb | No | Identifiers only |
| `status` | text | No | `queued`, `running`, `retry`, `succeeded`, `dead`, `uncertain`, `cancelled` |
| `due_at` | timestamptz | No | |
| `attempts` | integer | No | Default 0 |
| `max_attempts` | integer | No | |
| `locked_until` | timestamptz | Yes | A crashed worker's lock expires |
| `idempotency_key` | text | No | Unique per organisation. A duplicate event cannot create a second job. |
| `cause_event_id` | bigint | Yes | Foreign key to `event` |
| `last_error` | text | Yes | No personal data |
| `finished_at` | timestamptz | Yes | |

#### `idempotency_record`

Results of actions called with an idempotency key (ARCHITECTURE §5.2).

| Column | Type | Null | Notes |
|---|---|---|---|
| `scope` | text | No | The action name |
| `key` | text | No | |
| `request_hash` | bytea | No | A repeated key with a different request is a conflict |
| `result` | jsonb | No | Identifiers and status only |
| `expires_at` | timestamptz | No | |

- Unique: (`org_id`, `scope`, `key`).

#### `approval_request`

Everything waiting on a person (PRD CORE-05).

| Column | Type | Null | Notes |
|---|---|---|---|
| `action_name` | text | No | |
| `input` | jsonb | No | The exact validated input that will run (ARCHITECTURE §5.5) |
| `summary` | text | No | What will happen, in words |
| `risk_class` | text | No | |
| `subject_type`, `subject_id` | text, uuid | Yes | The record it concerns |
| `requested_by_kind` | text | No | `staff`, `automation`, later `ai`, `mcp` |
| `requested_by` | uuid | Yes | Foreign key to `staff_user` |
| `automation_run_id` | uuid | Yes | Foreign key to `automation_run` |
| `reason` | text | Yes | |
| `policy` | jsonb | No | The approval rule in force when created: single, role, any N of a group, or all of a group (PRD D-18) |
| `status` | text | No | `pending`, `approved`, `rejected`, `expired`, `executed`, `failed` |
| `expires_at` | timestamptz | No | |
| `decided_at` | timestamptz | Yes | |
| `executed_at` | timestamptz | Yes | |
| `result` | jsonb | Yes | |

#### `approval_decision`

**Append-only.** Unique (`approval_request_id`, `staff_user_id`).

| Column | Type | Null | Notes |
|---|---|---|---|
| `approval_request_id` | uuid | No | Foreign key to `approval_request` |
| `staff_user_id` | uuid | No | Foreign key to `staff_user` |
| `decision` | text | No | `approve`, `reject` |
| `note` | text | Yes | |
| `aal` | text | No | Assurance level at the time |

#### `notification`

Staff notifications (PRD CORE-09).

| Column | Type | Null | Notes |
|---|---|---|---|
| `staff_user_id` | uuid | No | Foreign key to `staff_user` |
| `kind` | text | No | |
| `severity` | text | No | `info`, `attention`, `critical`. Critical cannot be muted by the people responsible (PRD CORE-09). |
| `wording_key` | text | No | Text comes from the wording catalogue |
| `params` | jsonb | No | Identifiers and counts only |
| `link_path` | text | No | The record it opens (DESIGN §5.4) |
| `delivered_via` | text[] | No | `in_app`, `email`, `push` |
| `read_at` | timestamptz | Yes | |

#### `audit_entry`

Who did what (PRD ACC-05). **Log, append-only.** No role can update or delete; a trigger raises an error if anything tries.

| Column | Type | Null | Notes |
|---|---|---|---|
| `at` | timestamptz | No | |
| `actor_kind` | text | No | |
| `actor_staff_id` | uuid | Yes | Foreign key to `staff_user` |
| `interface` | text | No | |
| `action_name` | text | No | Includes reads of restricted fields and exports |
| `subject_type`, `subject_id` | text, uuid | Yes | |
| `outcome` | text | No | `ok`, `denied`, `failed` |
| `reason` | text | Yes | Required for corrections and overrides (PRD PAY-03) |
| `before`, `after` | jsonb | Yes | Sensitive fields only. Restricted values appear as masked hints, never in clear (PRD ACC-05). |
| `request_id` | text | Yes | |
| `client_hash` | bytea | Yes | Keyed hash of the network address |

- The publish history screen (PRD WEB-04) is a filtered view of audit entries for publish actions. No separate publish table.

### 5.9 Booking

#### `demo_slot`

| Column | Type | Null | Notes |
|---|---|---|---|
| `starts_at` | timestamptz | No | |
| `duration_min` | integer | No | Check > 0 |
| `capacity` | integer | No | Check > 0 |
| `seats_taken` | integer | No | Default 0. Check: between 0 and `capacity`. |
| `host_id` | uuid | No | Foreign key to `staff_user` |
| `programme_id` | uuid | Yes | Foreign key to `programme` |
| `cutoff_min` | integer | No | Booking closes this many minutes before the start |
| `meeting_url` | text | Yes | Sent only to booked people |
| `status` | text | No | `open`, `closed`, `cancelled` |

- No overbooking: booking increments `seats_taken` with a single conditional update in the booking transaction. The check constraint makes a race impossible (PRD BK-02, §21.3 item 6).

#### `booking`

| Column | Type | Null | Notes |
|---|---|---|---|
| `demo_slot_id` | uuid | No | Foreign key to `demo_slot` |
| `person_id` | uuid | No | Foreign key to `person` |
| `status` | text | No | `booked`, `cancelled`, `rescheduled` |
| `attendance` | text | Yes | `attended`, `no_show` (PRD BK-05) |
| `rescheduled_to_id` | uuid | Yes | Foreign key to `booking` |
| `source_event_id` | uuid | Yes | Foreign key to `source_event` |
| `cancel_reason` | text | Yes | |
| `cancelled_at` | timestamptz | Yes | |

- Unique: (`demo_slot_id`, `person_id`) where `status` is `booked`.

### 5.10 Marketing

#### `campaign`

| Column | Type | Null | Notes |
|---|---|---|---|
| `name` | text | No | |
| `utm_campaign` | text | No | Unique per organisation |
| `default_source`, `default_medium` | text | Yes | |
| `starts_on`, `ends_on` | date | Yes | |
| `status` | text | No | `active`, `ended`, `archived` |

#### `tracked_link`

Link builder and QR codes (PRD LG-05). The QR is generated from the link when shown.

| Column | Type | Null | Notes |
|---|---|---|---|
| `campaign_id` | uuid | No | Foreign key to `campaign` |
| `destination_url` | text | No | Must be on a connected site or the hosted-pages host |
| `utm` | jsonb | No | |
| `label` | text | Yes | Such as "Poster, college fair" |

#### `form`

| Column | Type | Null | Notes |
|---|---|---|---|
| `name` | text | No | |
| `purpose` | text | No | `lead`, `download`, `booking` |
| `published_version_id` | uuid | Yes | Foreign key to `form_version` |
| `status` | text | No | `draft`, `published`, `unpublished`, `archived` |

#### `form_version`

The fields, rules and consent text. Locked once published (PRD LG-01).

| Column | Type | Null | Notes |
|---|---|---|---|
| `form_id` | uuid | No | Foreign key to `form` |
| `version` | integer | No | Unique per form |
| `definition` | jsonb | No | Fields and show or hide rules |
| `consent_text` | text | No | |
| `consent_wording_version` | text | No | |
| `published_at` | timestamptz | Yes | A trigger blocks updates once set |
| `created_by` | uuid | Yes | Foreign key to `staff_user` |

#### `form_submission`

What a visitor sent, with the version they saw (PRD LG-01, §21.3 item 7).

| Column | Type | Null | Notes |
|---|---|---|---|
| `form_version_id` | uuid | No | Foreign key to `form_version` |
| `person_id` | uuid | Yes | Foreign key to `person`. Empty while quarantined. |
| `site_id` | uuid | Yes | Foreign key to `site`; empty for hosted forms |
| `submission_key` | text | No | Unique per organisation. A repeat creates nothing (PRD §21.3 item 1). |
| `answers` | jsonb | No | **P** |
| `status` | text | No | `accepted`, `quarantined`, `rejected` (PRD A-06) |
| `quarantine_reason` | text | Yes | `honeypot`, `timing`, `challenge`, `rate` |
| `client_hash` | bytea | Yes | Keyed hash of the network address |
| `received_at` | timestamptz | No | |

#### `landing_page`

| Column | Type | Null | Notes |
|---|---|---|---|
| `slug` | text | No | Unique per organisation. Lower-case letters, digits and hyphens. |
| `title` | text | No | |
| `status` | text | No | `draft`, `scheduled`, `published`, `unpublished` |
| `published_revision_id` | uuid | Yes | Foreign key to `landing_page_revision` |
| `scheduled_revision_id` | uuid | Yes | Foreign key to `landing_page_revision` |
| `publish_at`, `unpublish_at` | timestamptz | Yes | PRD A-08 |
| `indexable` | boolean | No | PRD LG-03 |
| `campaign_id` | uuid | Yes | Foreign key to `campaign` |

#### `landing_page_revision`

**Append-only.** Restoring an earlier version publishes an old revision (PRD LG-02).

| Column | Type | Null | Notes |
|---|---|---|---|
| `landing_page_id` | uuid | No | Foreign key to `landing_page` |
| `revision` | integer | No | Unique per page |
| `blocks` | jsonb | No | From the approved block set |
| `seo` | jsonb | No | Title, description, social image path, canonical address |
| `brand_check` | jsonb | Yes | Result of PRD A-61 |
| `created_by` | uuid | Yes | Foreign key to `staff_user` |

#### `lead_magnet`

Gated downloads (PRD LG-06).

| Column | Type | Null | Notes |
|---|---|---|---|
| `name` | text | No | |
| `storage_path` | text | No | Private bucket; delivered by signed link |
| `form_id` | uuid | No | Foreign key to `form` |
| `status` | text | No | `active`, `archived` |

#### `tracking_event`

The first-party funnel (PRD LG-09) and conversion events (PRD LG-08). **Log, append-only.**

| Column | Type | Null | Notes |
|---|---|---|---|
| `kind` | text | No | `visit`, `form_start`, `lead`, `booking`, `payment`, `enrolment` |
| `occurred_at` | timestamptz | No | |
| `event_key` | text | No | Unique per organisation. Shared with the browser event for de-duplication (PRD A-05). |
| `person_id` | uuid | Yes | Foreign key to `person`; empty for anonymous visits |
| `site_id` | uuid | Yes | Foreign key to `site` |
| `landing_page_id` | uuid | Yes | Foreign key to `landing_page` |
| `campaign_id` | uuid | Yes | Foreign key to `campaign` |
| `utm_source`, `utm_medium` | text | Yes | |
| `tracking_consent` | boolean | No | Without consent nothing is sent to Meta (PRD §21.3 item 9) |
| `capi_status` | text | Yes | `not_sent`, `sent`, `failed` |

### 5.11 Payments

#### `payment_request`

| Column | Type | Null | Notes |
|---|---|---|---|
| `person_id` | uuid | No | Foreign key to `person` |
| `programme_id` | uuid | Yes | Foreign key to `programme` |
| `purpose` | text | No | |
| `amount_minor` | bigint | No | Check > 0 |
| `currency` | char(3) | No | |
| `reference` | text | No | Unique per organisation. Carried in the QR (PRD PAY-01). |
| `payee_setting_version` | integer | No | The `payee` setting version shown, so the page can be explained later |
| `status` | text | No | `requested`, `proof_received`, `part_paid`, `verified`, `expired`, `cancelled` |
| `expires_at` | timestamptz | No | |
| `created_by` | uuid | Yes | Foreign key to `staff_user` |

#### `payment_proof`

"I have paid" from the prospect. Never verifies anything by itself (PRD PAY-02).

| Column | Type | Null | Notes |
|---|---|---|---|
| `payment_request_id` | uuid | No | Foreign key to `payment_request` |
| `storage_path` | text | Yes | Private bucket |
| `note` | text | Yes | **P** |
| `submitted_at` | timestamptz | No | |

#### `payment`

A verified credit. Part payments are separate rows (PRD PAY-03).

| Column | Type | Null | Notes |
|---|---|---|---|
| `payment_request_id` | uuid | Yes | Foreign key to `payment_request`; empty for imported history |
| `person_id` | uuid | No | Foreign key to `person` |
| `amount_minor` | bigint | No | Check > 0 |
| `currency` | char(3) | No | |
| `paid_on` | date | No | |
| `channel` | text | No | `upi`, `bank_transfer`, `cash`, `cheque`, `gateway` |
| `receiving_account` | text | No | Which of the business's accounts received it; a key from the `payee` setting |
| `status` | text | No | `verified`, `reversed` |
| `verified_by` | uuid | Yes | Foreign key to `staff_user`; empty for imports |
| `verified_at` | timestamptz | Yes | |
| `import_id` | uuid | Yes | Foreign key to `import` |

- Corrections update the row in the same action that writes an audit entry with a reason (PRD PAY-03).

#### `payment_bank_ref`

**Restricted.** The bank or UPI reference, kept apart so sales roles can never read it (PRD PAY-04, ARCHITECTURE AD-11). Primary key `payment_id`. Has `org_id`, `created_at`.

| Column | Type | Null | Notes |
|---|---|---|---|
| `payment_id` | uuid | No | Foreign key to `payment` |
| `receiving_account` | text | No | Copied from `payment` for the uniqueness rule below |
| `reference_enc` | bytea | No | **R**. Encrypted. |
| `reference_hmac` | bytea | No | Keyed hash for uniqueness |
| `key_id` | text | No | Which encryption key was used (§10.3) |

- Unique: (`org_id`, `receiving_account`, `reference_hmac`). One reference per receiving account is the requirement (PRD §14).

#### `receipt`

| Column | Type | Null | Notes |
|---|---|---|---|
| `payment_id` | uuid | No | Foreign key to `payment`. Unique. |
| `number` | text | No | Unique per organisation, from `number_sequence` |
| `issued_at` | timestamptz | No | |
| `storage_path` | text | Yes | The receipt document, when the document engine arrives (ARCHITECTURE §3.3) |

### 5.12 Signed links, webhooks and limits

#### `signed_link`

Single-purpose, expiring links for prospects and students (PRD CORE-12).

| Column | Type | Null | Notes |
|---|---|---|---|
| `purpose` | text | No | `booking_manage`, `payment_request`, `preferences`, `download`, `proof_upload` |
| `token_hash` | bytea | No | Unique. The token itself is never stored. |
| `person_id` | uuid | No | Foreign key to `person` |
| `subject_type`, `subject_id` | text, uuid | No | Check: `subject_type` matches `purpose` |
| `expires_at` | timestamptz | No | |
| `max_uses` | integer | Yes | |
| `use_count` | integer | No | Default 0 |
| `revoked_at` | timestamptz | Yes | |
| `last_used_at` | timestamptz | Yes | |

#### `webhook_receipt`

Every provider callback, stored before processing (PRD §15, ARCHITECTURE §7.5).

| Column | Type | Null | Notes |
|---|---|---|---|
| `connection_id` | uuid | Yes | Foreign key to `connection` |
| `provider` | text | No | |
| `provider_event_id` | text | No | |
| `received_at` | timestamptz | No | |
| `payload` | jsonb | No | **P**. Removed after the retention period (§12). |
| `status` | text | No | `received`, `processed`, `failed`, `duplicate` |
| `job_id` | uuid | Yes | Foreign key to `job` |
| `processed_at` | timestamptz | Yes | |

- Unique: (`provider`, `provider_event_id`). A duplicate is acknowledged and ignored (PRD §21.3 item 4).
- Requests with a bad signature are rejected before anything is stored.

#### `rate_limit_counter`

The rate limiter's counts (ARCHITECTURE §10.1). Not a business record: no standard columns. Primary key (`bucket`, `window_start`).

| Column | Type | Null | Notes |
|---|---|---|---|
| `bucket` | text | No | The limit name plus a keyed hash of the caller |
| `window_start` | timestamptz | No | |
| `hits` | integer | No | |

- Sign-in attempts are counted before any organisation is known. A system transaction with no organisation may use only buckets that start with `sign_in:` (§8.6).

### 5.13 Import and setup

#### `import`

One import of one file (PRD IMP-01 to IMP-15).

| Column | Type | Null | Notes |
|---|---|---|---|
| `record_type` | text | No | `suppression`, `staff`, `lead`, `activity`, `payment`, `campaign`, `template`, `demo_slot` |
| `file_name` | text | No | **P** |
| `storage_path` | text | Yes | Private bucket; emptied when the file is deleted (PRD IMP-16) |
| `file_sha256` | bytea | No | Warns when the same file is uploaded again |
| `data_source` | text | No | Where the data came from (PRD IMP-08) |
| `contact_basis` | text | No | The basis for contacting these people |
| `mapping` | jsonb | No | Columns to fields |
| `value_mapping` | jsonb | No | Sheet values to system values |
| `defaults` | jsonb | No | |
| `duplicate_rule` | text | No | `skip`, `fill_empty`, `overwrite_selected`, `review` (PRD IMP-06) |
| `saved_mapping_id` | uuid | Yes | Foreign key to `saved_mapping` |
| `status` | text | No | `uploaded`, `mapping`, `dry_run_ready`, `held_for_approval`, `importing`, `completed`, `partly_failed`, `failed`, `undoing`, `undone` |
| `counts` | jsonb | No | Created, updated, skipped, rejected, held |
| `rejected_file_path` | text | Yes | The rejected-rows file |
| `approval_request_id` | uuid | Yes | Foreign key to `approval_request` (PRD IMP-14) |
| `created_by` | uuid | No | Foreign key to `staff_user` |
| `confirmed_at`, `finished_at` | timestamptz | Yes | |
| `undo_until` | timestamptz | Yes | |
| `undone_at` | timestamptz | Yes | |

#### `import_row`

The result for each row, which makes the dry run, the rejected-rows file and undo possible (PRD IMP-05, IMP-12). **Child** of `import`.

| Column | Type | Null | Notes |
|---|---|---|---|
| `import_id` | uuid | No | Foreign key to `import` |
| `row_number` | integer | No | Unique per import |
| `outcome` | text | No | `create`, `update`, `skip`, `reject`, `hold` |
| `reason` | text | Yes | Required for `reject` and `hold` |
| `target_type`, `target_id` | text, uuid | Yes | The record created or changed |
| `before` | jsonb | Yes | **P**. Field values replaced by an update, for undo |
| `raw` | jsonb | Yes | **P**. The source row. Removed after the undo period (§12). |
| `applied_at` | timestamptz | Yes | Empty during the dry run |

#### `saved_mapping`

Reusable mappings (PRD IMP-02, IMP-15).

| Column | Type | Null | Notes |
|---|---|---|---|
| `record_type` | text | No | |
| `name` | text | No | |
| `header_signature` | text | No | A hash of the column headers, to suggest it automatically |
| `mapping`, `value_mapping` | jsonb | No | |
| `created_by` | uuid | Yes | Foreign key to `staff_user`; empty when a pack supplied it |

---

## 6. Constraints and validation

### 6.1 Where validation lives

| Rule | Database | Application |
|---|---|---|
| Required values, value lists, ranges, formats | Not null, check constraints | The same rules in the action's schema, for clear messages |
| Uniqueness that prevents duplicate effects | Unique constraints and indexes | Turned into a conflict error (ARCHITECTURE §15) |
| Relationships | Foreign keys | Checked first, for clear messages |
| Shape of `jsonb` values | Top-level type check only | Full schema validation |
| Cross-row rules (capacity, one active run, one primary contact) | Check constraints, partial unique indexes, conditional updates | Pre-checks for messages |
| Business policy (permitted hours, caps, consent) | Not in the database | The outbound gateway (ARCHITECTURE §5.6) |
| Who may do it | Row-level security | The action pipeline (ARCHITECTURE §5.2) |

The database is the last line. Anything that would corrupt data or duplicate an effect is enforced there, even if the application already checks it.

### 6.2 Duplicate-effect guarantees

| Requirement | Enforced by |
|---|---|
| A repeated form submission creates nothing (PRD §21.3 item 1) | `form_submission` unique `submission_key` |
| One person per identifier (PRD LM-03) | `person_contact` unique (`org_id`, `kind`, `value`) |
| One lead per person | `lead` unique `person_id` |
| No overbooking (PRD BK-02) | `demo_slot` check on `seats_taken`; conditional update |
| No double booking by one person | `booking` partial unique index |
| A duplicate webhook creates nothing (PRD §21.3 item 4) | `webhook_receipt` unique (`provider`, `provider_event_id`) |
| A retry never sends twice (PRD CORE-07) | `message` unique `idempotency_key`; `job` unique `idempotency_key` |
| One bank reference per receiving account (PRD §14) | `payment_bank_ref` unique keyed hash |
| A person is in an automation once at a time (PRD AUT-07) | `automation_run` partial unique index |
| An approver decides once | `approval_decision` unique |
| Gap-free receipt numbers | `number_sequence` row lock |
| Re-uploading an import creates nothing new (PRD §21.3 item 17) | Row matching by `legacy_ref` and contact uniqueness; `file_sha256` warning |

### 6.3 Immutability

| Table | Rule |
|---|---|
| `audit_entry`, `event`, `consent`, `setting`, `lead_stage_change`, `lead_assignment`, `approval_decision`, `automation_version`, `automation_step_result`, `landing_page_revision`, `message_event`, `connection_check`, `tracking_event`, `pack_load` | Append-only: no update or delete rights; a trigger raises an error |
| `template_version` | Locked once `locked_at` is set |
| `form_version` | Locked once `published_at` is set |
| `payment` | Updated only by the correction action, with an audit reason |

The retention jobs in §12 are the only exception. They run as `app_owner` from a scheduled database function and are themselves audited.

---

## 7. Indexes

Each index serves a real query from a screen, job or rule. Primary keys and unique constraints already give an index and are not repeated. All indexes start with `org_id` where the table has one, unless noted.

| Query (where it comes from) | Index |
|---|---|
| Sign-in: the open invitation for a verified email, in any organisation (§8.6) | `invitation (email, org_id) where accepted_at is null and revoked_at is null`, unique. Email first, because sign-in looks it up by email alone. |
| Action centre: overdue and breached tasks (PRD HOME-02) | `task (org_id, due_at) where status = 'open'` |
| Lead list and board, filtered by owner and stage (PRD LM-05) | `lead (org_id, owner_id, stage_id)` |
| Unassigned queue (PRD HOME-02) | `lead (org_id, entered_at) where owner_id is null and closed_at is null` |
| Open leads with no next action (PRD A-16) | `lead (org_id, next_action_at) where closed_at is null` |
| New leads by period, funnel and source reports (PRD REP-01) | `lead (org_id, entered_at)` |
| Global search by name (PRD §12) | `person using gin (full_name gin_trgm_ops)` |
| Global search by email or phone | Covered by the `person_contact` unique index; plus `person_contact using gin (value gin_trgm_ops)` for partial matches |
| A person's contacts | `person_contact (person_id)` |
| Timeline: every entry for a person (PRD LM-08) | `(person_id, <time column>)` on `source_event`, `consent`, `task`, `call_log`, `note`, `booking`, `payment_request`, `payment`, `automation_run`, `conversation` |
| Stage and assignment history for a lead | `lead_stage_change (lead_id, changed_at)`; `lead_assignment (lead_id, assigned_at)` |
| Consent in force for a person, channel and purpose | `consent (person_id, channel, purpose, created_at desc)` |
| Open duplicate candidates | `duplicate_candidate (org_id) where status = 'open'` |
| Inbox: my open conversations, newest first (PRD INB-01) | `conversation (assignee_id, last_message_at desc) where status = 'open'` |
| Unmatched queue | `conversation (org_id, last_message_at desc) where person_id is null` |
| Unanswered conversations (PRD HOME-02) | `conversation (org_id, last_inbound_at) where status = 'open'` |
| Messages in a thread | `message (conversation_id, created_at)` |
| Scheduled view: everything due to go out (PRD AUT-06) | `message (org_id, scheduled_for) where status in ('scheduled', 'queued')` |
| Sent-messages viewer in sandbox (PRD §4A.7) | `message (org_id, created_at desc) where is_sandbox` |
| Worker: claim due jobs (ARCHITECTURE §11) | `job (due_at) where status in ('queued', 'retry')` |
| Failed jobs in the action centre (PRD A-64) | `job (org_id, finished_at desc) where status in ('dead', 'uncertain')` |
| Approval inbox (PRD CORE-05) | `approval_request (org_id, expires_at) where status = 'pending'` |
| Expiring approvals (job) | Same index |
| Proof awaiting verification (PRD HOME-01) | `payment_request (org_id, updated_at) where status = 'proof_received'` |
| Cash collected report (PRD REP-01) | `payment (org_id, paid_on) where status = 'verified'` |
| Payments for a request | `payment (payment_request_id)` |
| Demo slots open for booking (PRD BK-02) | `demo_slot (org_id, starts_at) where status = 'open'` |
| Bookings for a slot | `booking (demo_slot_id) where status = 'booked'` |
| First-party funnel by period and campaign (PRD LG-09) | `tracking_event (org_id, occurred_at, kind)`; `tracking_event (campaign_id, occurred_at)` |
| Automation run log (PRD CORE-08) | `automation_run (automation_version_id, started_at desc)` |
| Waiting sequence steps | `automation_run (org_id) where status = 'waiting'` |
| Active pauses for a person | `automation_pause (person_id) where ended_at is null` |
| Events by type for automation matching and reports | `event (org_id, type, occurred_at)` |
| Events for a record | `event (subject_type, subject_id)` |
| Audit for a record, and the publish history | `audit_entry (subject_type, subject_id, at)`; `audit_entry (org_id, action_name, at)` |
| Unread notifications | `notification (staff_user_id, created_at desc) where read_at is null` |
| Import progress and rejected rows | `import_row (import_id, outcome)` |
| Records created by an import, for undo | `(import_id) where import_id is not null` on `person`, `lead`, `call_log`, `note`, `payment`, `consent`, `suppression`, `source_event` |
| Settings in force | Covered by the unique (`org_id`, `key`, `version`) index, read in descending order |
| Health history for a connection | `connection_check (connection_id, checked_at desc)` |
| Rate limiter clean-up | `rate_limit_counter (window_start)` |
| Expired idempotency records clean-up | `idempotency_record (expires_at)` |
| Signed link lookup | Covered by unique `token_hash` |
| Foreign keys used to find children | An index on every such column, for example `message_attachment (message_id)`, `payment_proof (payment_request_id)`, `form_version (form_id)` |

Rules:

- No index without a query in this table. New screens add their index here with the query.
- Prefer partial indexes for queue-like screens. Most rows are finished, and the screens read the open ones.
- Review slow queries from the database's statistics after launch. Add indexes then, not before.
- No index on `jsonb` content. Custom fields are filtered without an index until a real need appears.

---

## 8. Ownership and authorization

### 8.1 Who owns a record

| Record | Ownership comes from | Used for scope |
|---|---|---|
| `lead` | `owner_id` | Own and team scope for leads, tasks, notes, calls, bookings and payment requests of that person |
| `person` | The person's lead owner. A person without a lead is visible to `all` scope only. | Through `app.can_see_person` |
| `conversation` | `assignee_id`, or the person's lead owner | Inbox scope |
| `task` | `owner_id`, or the linked person's owner | Today queue |
| `automation`, `playbook`, `template`, `form`, `landing_page`, `campaign`, `demo_slot` | Not owned for scope. Controlled by permission only. | |
| `import` | `created_by` | Own imports for roles without `imports.read.all` |
| `saved_view`, `snippet`, `notification`, `push_subscription` | The staff member | Personal rows |

### 8.2 Helper functions

Each is `stable`, `security definer` with a fixed `search_path`, owned by `app_owner`, and executable by `app_user` and `app_system`. Policies call them inside `(select ...)`, so each is evaluated once per statement.

| Function | Returns |
|---|---|
| `app.current_org()` | The organisation from the transaction settings, or null |
| `app.current_staff()` | The staff record, or null |
| `app.actor_kind()` | The actor kind |
| `app.is_active_staff()` | True when the staff record exists, is `active`, belongs to the organisation and has not passed `access_expires_at` |
| `app.scope_for(permission)` | `all`, `team`, `own` or null. The widest scope across the staff member's roles. |
| `app.has_perm(permission)` | True when `scope_for` is not null, or the permission is unscoped and granted |
| `app.in_scope(permission, owner_id)` | True for `all`; for `team` when the owner is in the staff member's team or is them; for `own` when the owner is them |
| `app.can_see_person(permission, person_id)` | `in_scope` applied to that person's lead owner, or a conversation assigned to the staff member for that person, or the finance link below |
| `app.aal()` | `aal1` or `aal2` |

- Helpers read the membership tables on every call. Nothing depends on claims inside a session token, so removing a role or deactivating a user takes effect on the next request (PRD ACC-04).
- Finance sees people linked to payment requests (PRD §13): `can_see_person` returns true for `payments.read` holders when the person has a payment request.

### 8.3 Role matrix

From PRD §13. The permission keys are seeded in `permission`; the preset roles come from the starter pack.

| Data | Owner | Sales lead | Counsellor | Marketer | Finance | Instructor (Phase 2) |
|---|---|---|---|---|---|---|
| People and leads, with contacts | all | team | own | none (totals through reports) | people with payment requests | — |
| Tasks, calls, notes | all | team | own | none | payment tasks | — |
| Conversations and messages | all | team | own | none | none | — |
| Unmatched queue | yes | yes | no | no | no | — |
| Templates, automations | manage | manage sales | read approved | draft marketing | finance recipes | — |
| Forms, pages, campaigns | manage | read | none | draft; publish if granted | none | — |
| Demo slots and bookings | manage | manage | own bookings' outcomes | totals | none | — |
| Payment requests | all | create; status only | create on own; status only | none | manage | — |
| Payments and receipts | if granted | none | none | none | manage | — |
| Bank references (restricted) | if granted, with second factor | none | none | none | with second factor | — |
| Settings, roles, connections, audit | manage | none | none | none | payee setting only | — |
| Imports | all types | leads and activity | none | campaigns and templates | payments | — |

"Status only" is enforced by field projection in the action layer (ARCHITECTURE §5.3), because row security protects rows, not columns.

### 8.4 Table rights

| Role | Rights |
|---|---|
| `app_user` | `select` on tables staff read; `insert` and `update` on tables staff actions write; `delete` only on personal rows (`saved_view`, `push_subscription`, `conversation_read`, `person_tag`). No direct rights on `audit_entry`, `event`, `job`, `idempotency_record`, `signed_link`, `number_sequence`, `webhook_receipt` or `rate_limit_counter`. |
| `app_system` | `select`, `insert` and `update` on the `app` tables it needs; `delete` only on `rate_limit_counter` and `idempotency_record`. No rights on `payment_bank_ref`. |
| `app_owner` | Everything. Used by migrations and retention functions only. |

Append-only tables get `select` and `insert` only, for every role that may write them.

### 8.5 Kernel functions

Every action writes audit entries, events, jobs and an idempotency record in its own transaction (ARCHITECTURE §5.2). Staff must not be able to read or forge those rows directly, so the writes go through a small set of `security definer` functions owned by `app_owner`. Each takes the organisation and actor from the transaction settings, never from its arguments.

| Function | Does |
|---|---|
| `app.record_audit(...)` | Appends an audit entry |
| `app.record_event(...)` | Appends an event |
| `app.enqueue_job(...)` | Inserts a job; a repeated idempotency key returns the existing job |
| `app.idempotency_begin(scope, key, request_hash)` | Returns a stored result, reports a conflict, or claims the key |
| `app.idempotency_finish(scope, key, result)` | Stores the result |
| `app.issue_signed_link(...)` | Creates a link and returns the token once; only its hash is stored |
| `app.next_number(name)` | Takes the next gap-free number under a row lock |
| `app.require_actor()` | Returns the organisation, or raises when the transaction has no actor or the staff actor is not active. Every kernel function calls it first. |

- These are the only `security definer` functions besides the helpers in §8.2 and the sign-in functions in §8.6.
- The application never builds SQL inside them from text it received.

### 8.6 Sign-in functions

A sign-in happens before any organisation is known, and every policy and kernel function needs one. The server therefore calls these two functions in a system transaction with no organisation, under the system reason `sign_in` (ARCHITECTURE §8.1). In that transaction every table policy denies, so these functions are the only thing it can reach. Both are `security definer`, owned by `app_owner`, and executable only by `app_system` (DB-7).

| Function | Does |
|---|---|
| `app.identity_staff(auth_user_id)` | Returns the organisation and staff record linked to a signed-in identity, active or not. Called on every request; the helpers in §8.2 then decide whether that person is active. |
| `app.accept_sign_in(auth_user_id, email, display_name)` | Called once a provider has verified the identity. In order: an identity already linked returns its record; one open, unexpired invitation for the email is accepted (the staff record is created or reactivated, the invited roles granted, the invitation closed); otherwise one active staff record with that email and no linked identity is linked. Anything else returns no row, including an email that matches in more than one organisation or a record linked to another identity. Writes the audit entry (`signIn.acceptInvitation` or `signIn.linkIdentity`) and the event (`invitation.accepted` or `staff_user.linked`) as the staff member who signed in. |

---

## 9. Row-level security

### 9.1 Rules

- Enabled on every table in `app`. A CI test fails if any table lacks it or has no policy (ARCHITECTURE §8.2).
- Default deny: a table with row security and no matching policy returns nothing.
- Every policy includes `org_id = (select app.current_org())`.
- Every `app_user` policy also requires `(select app.is_active_staff())`.
- Policies are written per command (`select`, `insert`, `update`, `delete`) and per role. `with check` repeats the `using` rule, so a row cannot be moved out of scope by an update.
- An insert or update that returns its row (`returning`) must also pass the table's `select` policy. An action that writes a table therefore needs the read permission for it as well.
- `app_system` policies allow every row in the current organisation. The system context is limited by which code may open it (ARCHITECTURE §8.1), not by rows.
- Proven on PGlite on 17 December 2026: per-user filtering, blocked out-of-scope writes, and default deny when no actor is set (ARCHITECTURE §20).
- Proven on PGlite on 18 December 2026, with the roles, helper functions and policy patterns in this document:
  - Own scope showed a counsellor only their leads. Team scope showed a sales lead their team's leads, but not another team's or unassigned ones.
  - A deactivated staff member saw nothing on the next request. No actor meant no rows.
  - A policy on `staff_user` that calls a helper reading `staff_user` did not recurse, because the helper runs as the table owner.
  - A counsellor could not reassign a lead out of their own scope.
  - Staff could not insert into `audit_entry` directly, but `app.record_audit` wrote an entry with the actor taken from the transaction settings.
  - The append-only trigger rejected an update even from the superuser.
  - The conditional seat update gave the last seat to the first booking only, and the check constraint rejected overbooking at the table.

### 9.2 Policy patterns

| Pattern | `using` and `with check` for `app_user` | Tables |
|---|---|---|
| **Owned by lead owner** | `has_perm('leads.read')` and `in_scope('leads.read', owner_id)` | `lead` |
| **Through the person** | `can_see_person('<domain>.read', person_id)` | `person`, `person_contact`, `person_tag`, `source_event`, `consent`, `call_log`, `note`, `booking`, `automation_run`, `automation_pause`, `duplicate_candidate` (both people) |
| **Tasks** | `has_perm('tasks.read')` and (`in_scope('tasks.read', owner_id)` or `can_see_person('tasks.read', person_id)`); an unowned task with no person needs `all` scope | `task` |
| **Through the conversation** | `has_perm('inbox.read')` and (`in_scope('inbox.read', assignee_id)` or `can_see_person('inbox.read', person_id)`); unmatched rows need `inbox.unmatched` | `conversation`, then `message`, `message_attachment`, `message_event`, `conversation_read` through `conversation_id` |
| **Permission only** | `has_perm('<domain>.read')` for select; `has_perm('<domain>.manage')` for writes | `pipeline_stage`, `programme`, `custom_field`, `tag`, `playbook`, `template`, `template_version`, `automation`, `automation_version`, `form`, `form_version`, `landing_page`, `landing_page_revision`, `lead_magnet`, `campaign`, `tracked_link`, `demo_slot`, `site`, `connection`, `connection_check`, `role`, `role_permission`, `team`, `snippet` (shared) |
| **Personal** | The row's staff column equals `current_staff()` | `saved_view` (or `shared`), `notification`, `push_subscription`, `snippet` (personal), `conversation_read` |
| **Payments** | `payment_request`: through the person with `payment_requests.read`. `payment`, `payment_proof`, `receipt`: `has_perm('payments.read')`. | |
| **Restricted** | `has_perm('payments.restricted.read')` and `aal() = 'aal2'` | `payment_bank_ref` |
| **Control** | `approval_request`: the requester, or anyone in its approver set. `audit_entry` and `event`: select with `has_perm('audit.read')`; written only through §8.5. | |
| **Settings** | Select: any active staff for keys the interface needs (labels, modules, admin brand); the rest need `settings.read`. Insert: `settings.manage`, except `payee` (`payments.manage`) and kill switches (`killswitch.use`). | `setting` |
| **Staff** | Select: any active staff sees names and avatars of colleagues; contact columns are projected out for roles without `staff.read`. Writes: `staff.manage`. | `staff_user`, `staff_role`, `staff_absence`, `invitation` |
| **Imports** | `has_perm('imports.read')` and (`all` scope or `created_by = current_staff()`) | `import`, `import_row`, `saved_mapping` |
| **System only** | No `app_user` policy. Staff actions write through the kernel functions in §8.5. | `job`, `idempotency_record`, `webhook_receipt`, `rate_limit_counter`, `signed_link`, `form_submission`, `tracking_event`, `number_sequence`, `pack_load` (select allowed with `settings.read`) |

- Domains of the permission-only tables built so far: `team` uses `staff.read` and `staff.manage`. `role` and `role_permission` use `roles.manage` for reading too, as `roles.list` does (API §11.8); there is no `roles.read`.
- `organisation` and `permission` have no `org_id`. `organisation` is readable when its `id` is the current organisation; `permission` is readable by any active staff member and by the system inside an organisation context. `rate_limit_counter` has no `org_id` either, and its system policy requires an organisation context, except for sign-in buckets (§5.12, §8.6).
- `invitation` follows the staff pattern: any active colleague may read, `staff.manage` writes, and the system reads within its organisation. Acceptance runs only through `app.accept_sign_in` (§8.6).

### 9.3 Supabase-specific policies

Kept in `db/platform`, so they do not affect local runs (ARCHITECTURE §8.3).

- **Live signals:** policies on `realtime.messages` let a staff member join a record's private channel only if the matching `app` policy would let them read that record (ARCHITECTURE §6.5). Signals carry a record type and identifier only (AD-3).
- **Storage:** policies on `storage.objects` deny all browser access to the private bucket. Files are reached only by server-issued signed links. The public bucket allows reads only.
- **Sign-in hook:** a `before user created` function rejects any Google account without an open invitation or an active staff record (ARCHITECTURE §9.1) **[VERIFY]**. Written in `db/platform/sign-in-hook.sql` as `app.before_user_created`. Until it is proven, the sign-in callback removes an account that has no staff record and ends its session (ARCHITECTURE §20, item 4).

---

## 10. Sensitive-data handling

### 10.1 Classification

From PRD §16. Every column has a class. **P** and **R** are marked in §5.

| Class | Meaning | Examples | Handling |
|---|---|---|---|
| Public | May appear on public pages | Published page blocks, programme names | No limits beyond integrity |
| Internal | Staff only | Stages, templates, settings, payee details | Row security and permissions |
| Personal (**P**) | About an identifiable person | Names, contacts, message bodies, form answers, notes, file names | Row security; never in logs, events, job payloads, addresses, analytics or AI prompts (PRD §14); masked where D-15 decides |
| Restricted (**R**) | Extra protection | Bank and UPI references, push secrets; tax identifiers and contractor documents in Phase 4 | Separate table, application encryption, second factor to read, every read audited |
| Secret | Credentials | Provider tokens, keys | Never in `app` tables. Vault on hosted deployments; environment variables for deployment keys (ARCHITECTURE §14). |

### 10.2 Rules

- Event `data`, job `payload`, notification `params` and audit `before`/`after` hold identifiers, counts and changed field names only. Personal values never go into them, except sensitive-field audit values, which are masked.
- Network addresses are stored only as keyed hashes: `form_submission.client_hash`, `audit_entry.client_hash`, rate-limit buckets.
- Signed-link tokens and invitation tokens are stored as hashes only.
- Suppression entries store a keyed hash and a masked hint, not the raw identifier (§5.4).
- Personal data in `webhook_receipt.payload` and `import_row.raw` is removed after short retention (§12).
- Logs never contain message bodies, form answers, contacts or secrets (PRD INB-07).
- Exports run through actions with permission, audit and, above a size, approval (PRD §16). Formula content is neutralised on export.

### 10.3 Encryption and keyed hashes

| Item | Method |
|---|---|
| Restricted columns | Encrypted by the application with an authenticated cipher and a deployment key from `FIELD_ENCRYPTION_KEYS` (ARCHITECTURE §14.3). Each value records its `key_id`. |
| Key rotation | A new key is added and becomes the writing key. A job re-encrypts old rows; the old key is removed once no row uses it. |
| Lookup hashes | HMAC with a separate deployment key. Rotating it means recomputing every hash in one job, so it is rotated only after a suspected leak. |
| At rest and in transit | Provided by Supabase for the database, backups and storage; TLS for every connection |
| Local and test | A fixed development key. Local data comes only from the demo pack (ARCHITECTURE §14.1). |

### 10.4 Masking

- Phone masking for counsellors is optional (PRD D-15). If enabled, queries project a masked phone and the call button uses a click-to-call address issued by the server.
- Restricted values are shown masked by default, with an audited reveal.

### 10.5 Erasure and data requests

- A person is never deleted, because payments, consent history and audit must remain (PRD §14). Erasure anonymises:
  - Personal columns on `person` are replaced.
  - `person_contact` rows are deleted, after their keyed hashes are added to `suppression`, so the person is never contacted again.
  - Message bodies, notes, call notes, form answers, proof files and attachments are removed.
  - `person.anonymised_at` is set.
  - Financial records keep amounts and dates as the law requires.
- The data-request workflow and its table arrive in Phase 2 (PRD §10). Until then, erasure is an owner action with approval and audit.

---

## 11. Migrations and seed data

### 11.1 Migrations

- Tables are defined in TypeScript in `db/schema`, one file per data group (ARCHITECTURE §4.2).
- SQL migrations in `db/migrations` are generated from those definitions, plus hand-written migrations for roles, functions, triggers, policies, grants and partial indexes. All are reviewed like code.
- Supabase-only setup lives in `db/platform`: scheduler, Vault, storage buckets and policies, live-signal policies, the sign-in hook. Local and CI runs skip it.
- Forward-only. Expand, then contract: a release adds what it needs and keeps what the previous release needs; removal comes a release later (PRD PROV-02).
- Each migration is safe on a table with data: new columns are nullable or have defaults; constraints that need a backfill are added unvalidated, backfilled by a job, then validated.
- One runner everywhere. Hosted databases are migrated only by CI (ARCHITECTURE AD-5).
- CI checks on every change:
  - Migrations apply to an empty database.
  - Migrations apply to a database at the previous release with demo data.
  - The schema produced matches the TypeScript definitions.
  - Every table has row security and at least one policy.
  - Every foreign key used for lookups has an index.
  - The `app_server` login role can read and write nothing until it switches role. This runs only on real Postgres (§2.2).

### 11.2 Seed data

| Kind | Source | How it gets in |
|---|---|---|
| Product data: the permission catalogue | The repository | Migrations. The same in every deployment. Each phase adds the keys its policies and actions use. |
| The organisation row and first owner invitation | Provisioning | The provisioning workflow (ARCHITECTURE §18.4) |
| Business configuration: stages, roles, labels, templates, automations, rules, programmes | The starter pack, the demo pack or the business's private pack | The pack loader, through actions, with a preview (PRD PACK-01). Never raw SQL. |
| Demo records: fictional people, leads, conversations, bookings | The demo pack | The pack loader; resettable in one action (PRD PACK-05) |
| Local development data | The demo pack | The local reset script (ARCHITECTURE §14.4) |
| Test fixtures | `tests/fixtures` | Created by each test through actions where possible |
| Real business data | The business's files | The import centre only (PRD §9.18) |

- No real personal data is ever seeded, committed or used in development or tests.
- Packs are data. Loading a pack can never run SQL or code (PRD §16).
- Test and sample records carry `is_test` and are left out of reports (PRD SETUP-06).

---

## 12. Retention

Periods marked **[D-12]** are set with the legal adviser before production (PRD D-12) and stored in the `retention` setting. Periods without that mark hold no personal data and are approved as listed (DB-2).

| Data | Kept for | Then |
|---|---|---|
| `rate_limit_counter` | 2 days | Deleted |
| `idempotency_record` | 7 days | Deleted |
| `job` that succeeded or was cancelled | 30 days | Deleted |
| `job` that is dead or uncertain | Until resolved, then 90 days | Deleted |
| `connection_check` | 30 days | Deleted |
| `webhook_receipt.payload` | 30 days **[D-12]** | Payload removed; the row is kept for de-duplication |
| `import_row.raw` and import files | Until the undo period ends **[D-12]** | Removed (PRD IMP-16) |
| `tracking_event` for anonymous visits | **[D-12]** | Deleted |
| Quarantined `form_submission` | **[D-12]** | Deleted |
| Messages, notes, form answers of closed leads | **[D-12]** | Anonymised |
| `audit_entry`, `event` | **[D-12]** | Kept at least as long as the records they describe |
| Payments and receipts | As the law requires **[D-12]** | Kept |

Retention runs as scheduled jobs (PRD A-67). Each run writes an audit entry with counts.

---

## 13. Backup and recovery

| Item | Approach |
|---|---|
| Database | Supabase point-in-time recovery on the paid plan for every production deployment (PRD §15) |
| Recovery targets (DB-1) | Data loss: no more than the point-in-time recovery interval of the plan, a matter of minutes; the exact interval is recorded at provisioning **[VERIFY]**. Restore: within one working day, run by one person from the runbook. The restore drill measures both. |
| Restore drill | Into a non-production project before launch and on a schedule (PRD §21.3 item 16). The drill checks that a sample of encrypted fields can be read. |
| Files | Supabase Storage is not covered by database point-in-time recovery **[VERIFY]**. If confirmed, a scheduled job copies the private bucket to a second location. |
| Encryption keys | `FIELD_ENCRYPTION_KEYS` and the hash key are backed up outside Supabase and Vercel, under the owner's control. Without them, restored restricted fields cannot be read and suppression matching breaks. |
| Vault secrets | Restored with the database. Provider tokens may still need reconnecting; the connection checks show which. |
| Owner export | An owner can export everything the business owns at any time (PRD PROV-06). This is also the exit path. |
| Demo deployment | Reset from the demo pack. No backup needed. |
| Local | Rebuilt from migrations and the demo pack in one script. Nothing to back up. |
| Mistakes in data | Imports have whole-import undo (PRD IMP-12). History tables and audit show what changed. A single-record restore is done by hand from a point-in-time copy in a non-production project. |

---

## 14. MVP and future

| Concern | In the MVP | Seam for later |
|---|---|---|
| Tenancy | One organisation row per deployment; `org_id` on every row and policy | Composite organisation keys and an organisation switcher, when a shared service is approved (PRD §4A.1) |
| Volume | Plain tables and partial indexes | Partitioning `event`, `audit_entry`, `tracking_event` and `message` by month, if they reach tens of millions of rows |
| Reports | SQL over live tables | Summary tables refreshed by jobs, if reports pass the 3-second target (PRD §17) |
| Search | Trigram indexes | A search port (ARCHITECTURE §19) |
| Custom fields | `jsonb` without indexes | Expression indexes on keys that are filtered often |
| Catalogue | `programme` only | Offerings, batches and fee plans in Phase 2 |

---

## 15. Later phases

Named here so the Phase 1 model leaves room for them. Each gets a full design, with its own policies and indexes, before its phase starts.

| Phase | Tables | Connects to |
|---|---|---|
| 2 | `offering`, `batch`, `session`, `enrolment`, `fee_plan`, `instalment`, `attendance`, `survey`, `survey_response`, `certificate`, `onboarding_item` | `person`, `programme`, `payment` |
| 2 | `invoice`, `expense`, `statement_line`, `statement_match`, `incentive_line`, `distribution_statement`, `refund` | `payment`, `payment_request`, `staff_user` |
| 2 | `brand_kit_version`, `document_template`, `resource`, `resource_version`, `review_decision`, `share`, `share_recipient`, `reference_document`, `memory_rule` | `person`, `batch`, `staff_user` |
| 2 | `alumni_outcome`, `referral`, `testimonial`, `data_request`, `content_item` | `person` |
| 3 | `flow_canvas` layout (same `automation_version` format), `ad_spend`, `call_record`, `event_registration`, `outbound_endpoint` | `automation`, `campaign`, `person` |
| 3–4 | `ai_provider`, `ai_request_log`, `reference_passage` (with vector search), `mcp_client`, `api_key` | `staff_user` |
| 4 | `staff_profile`, `staff_document` (restricted), `performance_measure`, `payout_statement` | `staff_user` |

---

## 16. Decisions

| ID | Status | Decision | Reason |
|---|---|---|---|
| DB-1 | Approved 18 Dec 2026 | Recovery targets: data loss no more than the point-in-time recovery interval; restore within one working day (§13) | Point-in-time recovery gives minutes of data loss. One working day is realistic for one person running the restore. |
| DB-2 | Approved 18 Dec 2026 | Retention for operational data with no personal content, as listed in §12 | Keeps tables small without losing anything needed to explain past behaviour |
| DB-3 | Approved 18 Dec 2026 | Suppression stores a keyed hash and a masked hint, not the raw identifier | Staff can still check a number against the list; nobody can read the list out. |
| DB-4 | Approved 18 Dec 2026 | Status and kind values as text with check constraints, not Postgres enums | Adding a value is a simple migration and works the same on PGlite. |
| DB-5 | Approved 18 Dec 2026 | One `setting` table with versioned `jsonb` values for all configuration, instead of a table per setting | History, packs and export work the same way for every setting. Stages, custom fields and templates stay as tables because other rows refer to them. |
| DB-6 | Approved 18 Dec 2026 | Publish history read from the audit log; no separate publish table | It removes a duplicate record of the same fact. |
| DB-7 | Approved 18 Dec 2026 | Sign-in links an identity to a staff record through two `security definer` functions run in a system transaction with no organisation (§8.6). The rate limiter may count `sign_in:` buckets in that transaction (§5.12). | Sign-in happens before any organisation is known, and every policy needs one. Everything else stays denied in that transaction. |

Depends on PRD decisions: D-12 (retention), D-15 (phone masking), D-18 (group approvals), D-24 (old leads without consent).
