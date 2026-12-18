# Cohort Management System — Architecture

*Working name. How the product is built: the stack, the structure, the boundaries and the rules that keep it simple.*

| | |
|---|---|
| **Version** | 0.5 (0.5 recorded staff sign-in as built: the sign-in flow, the development session cookie (AD-13), the organisation-less sign-in context and the Supabase client packages; 0.4 recorded the scaffold tooling and the wording-catalogue exception approved by the owner; 0.3 recorded the owner's approval of every decision, added the rate limiter design and switched image delivery to on-request resizing; 0.2 moved development to a local database and made CI run every deployment; 0.1 was the first draft) |
| **Status** | Approved by the owner on 18 December 2026. Every decision in section 21 is approved. Items marked **[VERIFY]** are still proven by a short spike in Phase 0 before anything is built on them. |
| **Constraint** | The development machine is a corporate PC where Docker and other container tools cannot be installed. Nothing in development may depend on containers. |
| **Sources of truth** | [PRD.md](./PRD.md) (v3.1) for what the product does. [DESIGN.md](./DESIGN.md) (v1.0) for how it looks and behaves. This file for how it is built. |
| **Owner** | Wishvesh Ujawane |
| **Precedence** | The PRD outranks this file. Where this file refines PRD §19, the difference is listed in §21 and waits for approval. |

---

## 1. Purpose and scope

- Define one way to build each kind of thing, so every feature is built the same way.
- Cover Phase 0 and Phase 1 (the MVP) in build detail. Cover later phases only as the seams the MVP must leave for them.
- Keep the system small enough for one developer to run: one codebase, one deployable, one database, no extra infrastructure.

Out of scope here: screen design (DESIGN.md), feature rules (PRD), and each business's configuration.

---

## 2. Architecture in brief

**One sentence:** a single Next.js application on Vercel, backed by one Supabase project per business, where every operation runs through one action layer inside one database transaction, and anything slow or external runs as a job from a table in the same database.

Guiding rules:

1. **One deployable.** The admin panel, the APIs, the hosted public pages and the job worker are the same application. No microservices.
2. **One action layer.** Screens, automations, public endpoints, and later AI and MCP all call the same named, validated, permission-checked, audited actions (PRD CORE-02). Nothing writes to the database any other way.
3. **The database is the only state.** Jobs, events, schedules, rate limits, idempotency records and settings all live in Postgres. No cache server, no queue service.
4. **Store first, act second.** Accepted work is committed before it is acknowledged. External calls happen after commit, as jobs, never inside a transaction.
5. **Default deny, twice.** Permissions are checked in the action layer and again by row-level security in the database.
6. **The core does not know the framework.** Business logic depends on nothing from Next.js, React, Supabase or any provider.
7. **Idle costs nothing.** Nothing polls. The scheduler calls the application only when work is due.
8. **Configuration, not code.** Anything that would differ at another institute is a setting or a pack entry (PRD §3, principle 11).

Runtime components:

| Component | What it is | Where it runs |
|---|---|---|
| Web application | Admin panel, hosted pages, all HTTP endpoints, job worker endpoint | Vercel, one project per business |
| Database | System of record, row security, scheduler, secret storage, live signals | Supabase Postgres, one project per business |
| File storage | Private files and public page images | Supabase Storage |
| Sign-in | Staff identity and sessions | Supabase Auth with Google |
| Embed script | One small file loaded by the institute's own website | Served by the web application |
| Providers | Email, messaging, tracking, bot check, error tracking | External, each behind a connector |

---

## 3. Tech stack

The stack follows PRD D-3 and PRD §19.2. Reasons are given so a choice can be revisited on its merits.

### 3.1 MVP stack

| Layer | Choice | Why |
|---|---|---|
| Language | TypeScript 6.0, strict mode, everywhere | One language for server, client, embed and scripts. Shared types and schemas. Held below 6.1 because the lint toolchain supports nothing newer yet. |
| Application framework | Next.js, App Router | Admin, API and server-rendered hosted pages in one deployable (PRD §19.1). |
| Hosting | Vercel, functions in the Mumbai region | Matches PRD D-3. Compute sits beside the database. |
| Database | Supabase Postgres, Mumbai region | Confirmed in the PRD. Row security, scheduler, secret storage and extensions in one place. |
| Database access | Drizzle ORM over a pooled Postgres connection (AD-1) | Typed SQL with real transactions in TypeScript. The same code runs against the local PGlite database and the hosted one. |
| Sign-in, storage, live signals | Supabase Auth, Storage and Realtime through the Supabase client (`@supabase/supabase-js`, and `@supabase/ssr` for cookie sessions; both MIT, added 18 Dec 2026 with the owner's approval) | Confirmed in the PRD. Used for these three jobs only, not for reading or writing tables. |
| Validation | Zod | One schema per action, shared by server, forms and API description. |
| Interface | React, Tailwind, shadcn/ui on Radix, restyled with DESIGN.md tokens; clsx and tailwind-merge for class merging | PRD §19.2. Accessible primitives; the look is ours. |
| Server state in the browser | TanStack Query | Caching, refetch on signal, pending states for shimmer (DESIGN §6.6). |
| Tables and long lists | TanStack Table and TanStack Virtual | PRD §19.2. |
| Forms | React Hook Form with Zod | PRD §19.2. |
| Drag and drop | dnd-kit | PRD §19.2. Keyboard alternative required by DESIGN §8. |
| Command palette | cmdk | PRD §19.2. |
| Charts and shaped visuals | Recharts | PRD §19.2. Custom shapes only where Recharts has none. |
| Icons and fonts | Tabler Icons; Source Sans 3 and Source Code Pro, self-hosted from the Fontsource packages | DESIGN §4.3, §4.6. No font download at build time. |
| Image delivery | Supabase Storage image transformations, resizing on request (AD-8) | Images arrive at the size of their slot with no extra service. Next.js image optimisation stays off, so images are never resized twice or billed twice. |
| Email | Resend, with React Email for system templates | Confirmed in the PRD. |
| Bot check | Cloudflare Turnstile | PRD §19.2. |
| Phone numbers, dates | libphonenumber-js; date-fns with its time-zone add-on | PRD §19.2. |
| Import parsing | Papa Parse for CSV; read-excel-file for Excel **[VERIFY]** | PRD §19.2. Read-only Excel parsing has the smaller surface. |
| Display sanitising | DOMPurify | PRD §19.2. |
| QR codes | qrcode | PRD §19.2. |
| Landing page editor | Puck **[VERIFY]** | PRD §19.2, after its spike. |
| Embed build | esbuild | One dependency-free output file. |
| Local database | PGlite (Postgres compiled to WebAssembly) behind its socket server | Real Postgres on the developer's machine with no install and no containers. Tested on 17 December 2026 (§20). |
| Tests | Vitest, PGlite, Playwright with axe | PRD §19.2. No containers needed. |
| Lint and format | ESLint 9 with the Next.js configuration; Prettier, excluding Markdown | ESLint also enforces the layer boundaries (§4.1). ESLint 10 waits until Next.js's lint plugins support it. |
| Error tracking | Sentry (PRD D-22) | One SDK for server and browser. |
| CI and deployment | GitHub Actions, deploying with the Vercel command-line tool | The repository is on GitHub. CI runs every test and every deployment (§18). |
| Package manager | npm, one package, one lockfile | No workspace tooling (AD-4). |

### 3.2 Deliberately not used

| Not used | Instead | Why |
|---|---|---|
| Microservices, separate API service | One Next.js application | PRD §3, principle 10. |
| Redis or any cache server | Postgres tables | Volume is low thousands of leads a month (PRD §17). |
| Queue or workflow service | Job table in Postgres (PRD D-4) | State stays visible in the admin. A managed service is the fallback. |
| Global client state library | TanStack Query, the address bar, local component state | Server state is the only shared state. |
| Permission library | A small in-house permission map (AD-6) | The model is role, scope and field class. A library adds nothing. |
| Search service | Postgres full-text and trigram search | Enough for one institute. |
| A separate image service or CDN | Supabase Storage's own image transformations (AD-8) | Already part of the confirmed database platform. |
| Feature-flag service | Module and feature settings in the database | Already required by PRD SET-09. |
| Translation library | One in-house wording catalogue | English only; labels change per deployment at run time (PRD §12). |
| Containers, locally or in CI | A local PGlite database for development; PGlite and the PostgreSQL server preinstalled on GitHub's Ubuntu runners for CI | Docker cannot be installed on the development machine. Keeping CI container-free too means one way of working. |
| A hosted development database | The local database | Development works offline and costs nothing. Supabase-only features are proven on the preview deployment instead (§14.4). |

### 3.3 Later, when its phase arrives

| Phase | Addition | Note |
|---|---|---|
| 2 | PDF engine for receipts, certificates and resources | After the rendering spike (PRD §19.2). |
| 2 | Tiptap resource editor, Shiki, payment gateway connector | Each needs its phase acceptance. |
| 2–3 | Provider-neutral AI layer, pgvector | §13. |
| 3 | React Flow canvas, telephony connector, outbound notifications | Same stored recipe format as Phase 1. |
| 3–4 | MCP endpoint, Admin API | Generated from the action registry. |

Versions are the current stable releases when Phase 0 starts, pinned by the lockfile. Every dependency passes the licence check (PRD §16).

---

## 4. System structure

### 4.1 Layers

| Layer | Holds | May depend on |
|---|---|---|
| **Core** | Actions, queries, business rules, guardrails, job handlers, permission map, wording catalogue, pack loader | Nothing outside itself except Zod and small pure libraries |
| **Ports** | The interfaces the core needs: database, connectors, storage, secrets, clock | Part of the core |
| **Connectors** | One implementation per provider, each with a live and a sandbox version | Ports only |
| **Server** | Wiring: database client, session, environment, logging, the action and query registry | Core, connectors |
| **Application** | Routes, pages, HTTP handlers | Server, interface |
| **Interface** | Design system, product components, screens | Types from the core, never its logic. Exception: the wording catalogue in `src/core/wording`, which holds data only. |

Rules:

- The core never imports from the framework, the interface, a connector or the Supabase client.
- A connector never imports another connector or any business module.
- Only the outbound gateway (§5.6) may ask a connector to send anything.
- Routes hold no business logic. A route resolves the caller, calls one action or query, and shapes the response.
- Screens, components and routes may import the wording catalogue at run time, because every visible string comes from it (DESIGN §7.1). Approved by the owner on 18 December 2026.
- These boundaries are enforced by lint rules that fail the build. Imports across folders use the `@/` alias, so the rules can check them by path.

### 4.2 Folder structure

```text
.
├── docs/                   PRD, DESIGN, ARCHITECTURE, guides, runbooks
├── packs/
│   ├── starter/            neutral starter pack, data only
│   └── demo/               fictional demo pack, data only
├── db/
│   ├── schema/             table definitions, one file per data group in PRD §14
│   ├── migrations/         generated and hand-written SQL, applied in order
│   └── platform/           Supabase-only setup: scheduler, secrets, storage, live signals, sign-in hook
├── embed/                  embed script source, built to one file
├── scripts/                provision, migrate, local database, pack tools, repository checks
├── src/
│   ├── core/
│   │   ├── kernel/         action and query runtime, actor, permissions, errors, events, audit, idempotency
│   │   ├── modules/        one folder per domain (see below)
│   │   ├── outbound/       the single send gateway and its guardrails
│   │   ├── jobs/           job engine and handlers
│   │   ├── ports/          interfaces for database, connectors, storage, secrets, clock
│   │   └── wording/        catalogue and label resolution
│   ├── connectors/         one folder per provider, each with live and sandbox
│   ├── server/             database client, session, environment, logging, registry
│   ├── app/
│   │   ├── (admin)/        staff panel
│   │   ├── (auth)/         sign-in, invitation, second factor
│   │   ├── (public)/       hosted pages
│   │   └── api/            app, public/v1, webhooks, worker
│   ├── ui/                 tokens, shared components, product components, shaped visuals
│   └── features/           screen-level client code, one folder per module
├── tests/                  database tests, end-to-end tests, fixtures
├── .local/                 local database files and stored uploads; ignored by Git
└── .github/workflows/      tests and every deployment
```

- **Core modules** (Phase 1): people, consent, leads, tasks, inbox, templates, automation, booking, forms, pages, tracking, payments, approvals, notifications, imports, reports, settings, packs, access.
- **Inside each module:** its actions, its queries, its pure rules, its input schemas and its events. Nothing else.
- **Design system paths** (to be recorded in the DESIGN.md header): tokens in `src/ui/tokens`, shared components in `src/ui/components`, the component gallery as an admin route that exists only outside production.
- **Packs** are data folders validated on load. A pack can never contain code (PRD §16).
- The repository holds no business's names, prices, scripts or templates outside `packs/starter` and `packs/demo`. A pipeline check enforces this (PRD §21.3, item 22).

---

## 5. The action layer

This is the centre of the system. Every feature is built as actions and queries.

### 5.1 What an action is

Each action declares:

| Part | Purpose |
|---|---|
| Name | Stable identifier, such as "leads.assign". Used in audit, approvals, automation recipes and later MCP tools. |
| Input schema | Validated and size-limited. Unknown fields are rejected. |
| Permission | The permission key and record scope the caller needs. |
| Risk class | Read, routine write, external send, money, publish or access (PRD CORE-02). |
| Handler | The change itself, written against the database port. |
| Description | Plain text, used for the approval inbox and later for AI tools. |

### 5.2 How an action runs

Every action runs through the same pipeline, in this order:

1. **Resolve the actor:** who is calling, with which roles and permissions, through which interface (screen, automation, public, system, later AI or MCP).
2. **Validate** the input against the schema.
3. **Authorise:** permission, record scope, module switch and kill switches.
4. **Check idempotency:** a repeated key returns the stored result and does nothing else.
5. **Decide:** the risk class, the automation's autonomy level and the approval policy decide whether to run now or to create an approval request and stop.
6. **Commit in one transaction:** the change, the audit entry, the business events, any queued jobs and the idempotency record. All or nothing.
7. **After commit:** publish a change signal (§6.5) and wake the worker if a job is due now.
8. **Return** a typed result. Failures use the error types in §15.

Rules:

- No external call inside the transaction. Sending is always a job.
- An action can call other actions only inside the same transaction and as the same actor.
- A handler never checks permissions itself. The pipeline does.

### 5.3 Queries

- A query is a named read with a permission, a record scope and a field projection.
- The projection removes fields the caller's role may not see, by field class: public, internal, personal, restricted (PRD §16).
- Reads of restricted fields are logged. Counsellor record views are counted for rate monitoring (PRD §13).
- Queries page their results and never return unbounded lists.

### 5.4 Actors

| Actor | Identity | Database context |
|---|---|---|
| Staff user | Signed-in session | Row security applies as that user |
| Automation | The recipe and its version | System context; permissions come from the recipe's class |
| Public caller | A site key or a signed link | System context, limited to the public actions |
| System | Scheduler, webhook intake, provisioning | System context |
| AI assistant or MCP client (later) | The signed-in user it acts for | Same as that user, never more |

Every audit entry records the actor and the interface (PRD ACC-05).

### 5.5 Approvals, events and audit

- **Approvals.** An approval request stores the action name and the exact validated input. Approving runs that stored action through the same pipeline. Expiry does nothing and says so (PRD CORE-05).
- **Events.** Each meaningful change writes a business event in the same transaction (PRD CORE-01). Automations react to events. Nothing polls tables.
- **Audit.** Append-only. The table accepts inserts only, and a database rule rejects updates and deletes. No secrets and no message bodies are written to it.
- **Settings history.** Business rules are versioned rows. An action reads the version in force (PRD SET-05).

### 5.6 The outbound gateway

Every message to a prospect or student passes through one gateway in the core:

1. Guardrails run in order: kill switch, consent and opt-out, do-not-contact, permitted hours, frequency cap, channel eligibility, duplicate suppression, volume and spend caps, brand rules (PRD CORE-04).
2. A blocked send records its reason and is never reported as sent.
3. An allowed send becomes a message record in the queued state and a job.
4. The job calls the connector. The provider's own events move the message through its states (PRD INB-06).
5. In every non-production environment the gateway uses sandbox connectors or an allow-list of internal recipients. This is fixed by environment, not by a setting (§14).

---

## 6. Frontend architecture

### 6.1 Rendering

- Server components load the first view of every admin screen by calling queries directly.
- Client components handle interaction. They read and write only through the two internal endpoints in §10.
- Admin pages are never cached between users. They are rendered per request.
- Published hosted pages are rendered on the server and cached until the page is published again.
- Personal pages opened by signed link are never cached and never indexed.

### 6.2 Data in the browser

- TanStack Query holds all server state. One read hook and one write hook wrap the internal endpoints.
- The write hook exposes the pending state per affected record. Components use it to show shimmer, with the 300 ms minimum from DESIGN §6.6.
- Optimistic updates are allowed only for routine, reversible writes (DESIGN §6.4).
- View state lives in the address bar: filters, saved view, selected tab, open record (DESIGN §5.4).
- Drafts are kept in the browser's local storage until saved. There is no offline write queue.
- No global store library.

### 6.3 Design system

- Tokens are one file, published as CSS custom properties and consumed by the Tailwind theme. Components use semantic tokens only.
- Shared components are restyled shadcn/ui components. Product components and shaped visuals sit beside them (DESIGN §5.3, §5.8).
- Every visible string comes from the wording catalogue. Labels changed by a deployment are read from settings at request time.
- Every interactive element carries a test identifier.
- The component gallery shows every component in every state, under two brand configurations.

### 6.4 Brand theming

- The owner saves a name, logo and one accent colour. The server derives the accent set by the method in DESIGN §4.8, checks contrast and stores the result.
- The root layout writes the stored accent set as CSS custom properties on each request. No rebuild is needed.
- The web app manifest, favicon and installed app name are generated from the same settings.
- Hosted pages, emails and documents read the brand kit instead. They never use the admin tokens.

### 6.5 Live updates

- After a change commits, the database publishes a signal that carries only a record type and identifier (AD-3) **[VERIFY]**.
- Signals go to private channels. A user can join a channel only if the same row-security rules would let them read the record.
- The browser reacts by refetching through the server, so field rules always apply. No record data travels over the live channel.
- Presence on a conversation channel shows who else is viewing or replying (PRD INB-02).
- If the live connection drops, screens refetch when the window regains focus. Local development has no live service and always works this way (§14.4).

### 6.6 Phone and installed app

- The same application is installable, with a service worker for push notifications and the offline notice.
- Push uses the Web Push standard. Subscriptions are stored per user and device.
- Call and WhatsApp buttons are ordinary links that open the phone's own apps.

### 6.7 Embed script

- One file with no dependencies, loaded asynchronously, served from a versioned address with long caching.
- It renders forms and the booking widget inside a shadow root, so host styles do not leak in, while font and text colour are inherited from the host page (PRD HL-02).
- It holds only the public site key. It captures source and campaign parameters and passes on the host site's consent state.
- It talks only to the public API. All validation happens on the server.
- If the API cannot be reached, it shows an honest message and the fallback contact link, and never shows success (PRD §17).
- Size budget: set in Phase 0 and checked in the pipeline **[VERIFY]**.

---

## 7. Data flow

### 7.1 A staff member reads a screen

1. The browser requests the page with its session cookie.
2. The server resolves the actor and runs the screen's queries as that user.
3. Row security filters rows. The query projects fields by role.
4. The page renders on the server and the browser takes over.
5. Later reads use the internal query endpoint through TanStack Query.

### 7.2 A staff member changes something

1. The form validates with the action's schema and calls the internal action endpoint with an idempotency key.
2. The affected element shimmers.
3. The pipeline in §5.2 runs and commits.
4. The response returns. The shimmer stops and the confirmed value shows.
5. Other users viewing the record receive a signal and refetch.

### 7.3 A lead arrives from a website

1. The embed script or a hosted form posts to the public API with the site key, a submission identifier and the bot-check token.
2. The server checks the origin against the allow-list, the rate limit and the bot check, then validates the answers against the published form version.
3. One transaction creates or updates the person, records source, consent evidence and form version, writes the event and queues the follow-up jobs.
4. Only then does the visitor see success. A repeat of the same submission identifier creates nothing (PRD §21.3, item 1).
5. Jobs assign the lead, queue the acknowledgement through the outbound gateway and create the first-contact task with its deadline.
6. Tracking events are sent as separate jobs. Their failure never affects the lead (PRD LG-08).

### 7.4 A message goes out

1. An action or automation asks the outbound gateway to send.
2. Guardrails run. Blocked sends stop here with a reason.
3. The message is stored as queued and a job is created, in one transaction.
4. The worker calls the connector with an idempotency key.
5. Success, permanent failure or an uncertain outcome is recorded. Uncertain outcomes are marked for reconciliation and are not re-sent blindly (PRD CORE-07).
6. Provider webhooks later update the message to delivered, read or failed.

### 7.5 A provider calls a webhook

1. The endpoint verifies the provider's signature on the raw payload. An invalid signature is rejected.
2. The payload is stored with the provider's event identifier. A duplicate identifier is acknowledged and ignored.
3. The endpoint answers at once.
4. A job processes the stored copy through actions.

### 7.6 Scheduled and automated work

1. An event or a schedule creates job rows with a due time.
2. Once a minute the database scheduler looks for due jobs. If there are none, it does nothing.
3. If work is due, the database calls the worker endpoint with a secret.
4. The worker claims a batch, runs each job through the action layer and records the outcome.
5. Failures retry with back-off. Repeated failure moves the job to the failed queue shown in the action centre (PRD A-64).

### 7.7 A file is imported

1. The browser uploads the file to private storage through a short-lived upload link.
2. An action records the import. Jobs parse the file on the server with size limits and neutralise formula content.
3. The dry run writes row results only. Nothing else changes before confirmation.
4. On confirmation, jobs import rows in batches. Progress is stored, so it survives a closed browser.
5. Every created or changed record points to its import, which makes undo possible (PRD IMP-12).
6. Imports are silent: the import actions emit events that no outreach automation listens to (PRD IMP-07).

---

## 8. Database interaction

### 8.1 Access path

- The server is the only thing that reads or writes application tables (AD-2, approved).
- Application tables live in a schema that Supabase's auto-generated data API does not expose. The browser has no route to them.
- On hosted deployments the server connects through the connection pooler in transaction mode. Prepared statements are off, as that mode requires. Locally it connects to the PGlite socket server with the same driver and settings.
- Database code can obtain a connection only through two entry points:
  - **As an actor:** opens a transaction, sets the signed-in user's identity and the restricted database role for that transaction, then runs. Row security applies. Proven on the local database; still to prove through the hosted pooler **[VERIFY]**.
  - **As the system:** for the worker, webhook intake, public capture and provisioning. Each use names its reason. Only listed core modules may call it.
  - **Sign-in** is the one system use with no organisation, because none is known yet. In that transaction every table policy denies; only the sign-in functions and the sign-in rate-limit buckets are reachable (DATABASE §8.6, DB-7).
- There is no way to run a query outside one of these two entry points. A lint rule and a test enforce this.

### 8.2 Row-level security

- On for every table, default deny, and every policy includes the organisation identifier (PRD ACC-02).
- Policies check three things: the organisation, an active staff membership, and the permission for that table's domain. Tables with ownership also check record scope: own, team or all.
- Policies call small helper functions that read the membership tables. They do not rely on claims baked into the session token, so removing a user takes effect on the next request (PRD ACC-04).
- Helpers treat a missing actor setting and an empty one the same way, as no actor. Once a transaction has set a value, Postgres reports an empty string, not null, on that connection afterwards. Casting that empty string to an identifier raises an error instead of denying access (found in the §20 test).
- Restricted fields live in their own tables with stricter policies, because row security protects rows, not columns (AD-11).
- Restricted values are also encrypted by the application with a deployment key. A keyed hash supports uniqueness checks, such as one bank reference per account.
- A test fails the build if any table lacks row security or a policy.

### 8.3 Schema and migrations

- Tables are defined in TypeScript, one file per data group in PRD §14. Types flow from there.
- Migrations are SQL files in the repository: generated from the table definitions, plus hand-written ones for functions, triggers and policies. They are reviewed like code.
- Supabase-only setup (scheduler, secret storage, storage buckets, live signals, sign-in hook) is kept apart in `db/platform`, so the portable schema also runs on the local database and in tests.
- Migrations are forward-only and follow expand, then contract: a release adds what it needs and keeps what the previous release needs. Removal happens one release later (PRD PROV-02).
- One migration runner is used everywhere: production, preview, demo, local development and tests.
- Hosted migrations are applied only by CI (§18). Nobody applies them from a developer's machine.
- PGlite may run a newer Postgres major version than Supabase; the tested build reported version 19. Use only features available in the production database's major version. The CI concurrency job runs that same version (§17).

### 8.4 Conventions

- Every business record carries the organisation identifier, created and updated times, and a stable identifier generated by the database.
- Times are stored in UTC. Money is stored in the smallest unit with its currency code (PRD §14).
- History is never overwritten: stage, assignment, template, price and consent wording changes add rows.
- Uniqueness is enforced by the database: provider event identifiers, bank references, idempotency keys, one booking per seat.
- Operations that must not race use row locks inside a transaction: seat booking, job claiming, payment verification (PRD §19.1).
- Search uses Postgres full-text and trigram indexes.
- Reports are SQL over the same tables. A report states the time of its data.

### 8.5 Files

- Private bucket: payment proofs, message attachments, import files, private packs. Access is by short-lived links issued after a permission check.
- Public bucket: published page images and logos only.
- Uploads are checked for type and size on the server. SVG files are sanitised. The original is stored once.

Image delivery (AD-8):

- Images are resized on request by Supabase Storage's image transformations. No copies are made at upload.
- Only the server builds image addresses, and only at the slot sizes in DESIGN §4.6, at one and two times their size. The browser can never request an arbitrary size, which keeps costs and caches bounded.
- Format is chosen automatically for the browser. Quality is one fixed setting.
- Public images (logos, page images) use public transformation addresses and are cached at the edge.
- Private images use short-lived signed addresses with the transformation applied, issued after a permission check.
- SVG logos and marks are served as sanitised originals, not transformed.
- Next.js image optimisation is switched off, so Vercel never resizes images as well.
- Upload limits per image type are settings. Logos are capped at 1 MB (DESIGN §4.8). Transformation accepts source images up to 50 MB and 110 megapixels, so uploads are refused above those limits.
- Cost: the paid Supabase plan includes 100 source images a month, then $5 per 1,000 (Supabase documentation, checked 18 December 2026). The system status screen shows the month's count.
- Locally, the storage adapter serves originals without resizing. Slots have fixed shapes (DESIGN §4.6), so layout is unchanged.
- Import files are deleted after the retention period by a scheduled job (PRD IMP-16).

### 8.6 Backup and retention

- Point-in-time recovery on the paid database plan for every production deployment (PRD §15).
- A restore drill into a non-production project before launch and on a schedule (PRD §21.3, item 16).
- Retention, anonymisation and data-request jobs run as scheduled jobs once PRD D-12 sets the periods.
- An owner can export everything the business owns (PRD PROV-06).

---

## 9. Authentication and authorization

### 9.1 Sign-in

- Staff sign in with Google through Supabase Auth. No passwords, no public registration (PRD ACC-01).
- **Invitation only.** A sign-in hook rejects any Google account whose email has no pending invitation and no existing staff record **[VERIFY]**. The server repeats the check on every request.
- The first owner is created by the provisioning script. Two owners are required before go-live (PRD ACC-06).
- Sessions are cookie-based, valid only on the admin host, and never readable by scripts.
- Local development and CI tests have no Supabase sign-in. They use a development sign-in that picks a seeded staff user from the demo pack (§14.4). It exists only when `APP_ENV` is development or test, and the application refuses to start with either value on a hosted deployment.

How it is built (code in `src/server/auth`, `src/server/session.ts`):

| Step | Rule |
|---|---|
| Start | `GET /auth/sign-in` asks Supabase Auth for the Google address, with the PKCE verifier in a cookie, and redirects there (API §3.1). |
| Callback | `GET /auth/callback` exchanges the code. The account must be a Google account with a verified email. `app.accept_sign_in` accepts the invitation or links the staff record (DATABASE §8.6). An account with no access keeps no session. An account with no staff record at all is also removed from Supabase Auth, the fallback in §20 item 4. |
| Every request | A proxy renews an expiring Supabase session before rendering, because pages cannot write cookies. Each page and endpoint then resolves the caller itself: the session is verified (`getClaims`) and checked as still open (`getUser`), then `app.identity_staff` and the helper functions load the staff member, roles and assurance level. A provider outage answers `unavailable`, never signed out. |
| Cookies | Every session cookie is written `HttpOnly`, `SameSite=Lax`, `Path=/`, without a domain, and `Secure` over HTTPS, whatever the library asks for. Sign-in responses are `no-store`. |
| Sign-out | `POST /auth/sign-out`, same origin only, ends the session at Supabase and expires its cookies. |
| Return address | Only a path on the admin host. Other hosts, `//` and the sign-in routes are replaced by `/account`. |
| Framing | Every response forbids framing (`frame-ancestors 'none'`, `X-Frame-Options: DENY`) (§16.2). |

### 9.2 Second factor and sessions

- A second factor is required for owners, finance and anyone who can publish, export or change integrations (PRD ACC-03).
- The actor's assurance level is checked by the pipeline and by row security on finance and settings tables.
- Privileged actions also require a recent second-factor check. This gives privileged roles a shorter effective session (PRD §16).
- Users can see and end their own sessions. Owners can end anyone's.
- Deactivation takes effect on the next request, because membership is read from the database each time.
- Not built yet: the second-factor enrolment and challenge screens, the "recent" window for privileged actions, and the session list. They arrive with the first access-class actions in Phase 0H, because every permission that needs a second factor is access-class. Until then the pipeline refuses those permissions below `aal2`.

### 9.3 Authorisation model

| Concept | Meaning |
|---|---|
| Permission | A named capability, such as "payments.verify" |
| Role | A set of permissions. Presets come from the pack; custom roles are built from the same permissions (PRD §13). |
| Record scope | Own, team or all, per permission |
| Field class | Public, internal, personal, restricted |
| Explicit grants | Finance, people and publishing are never implied by being an owner |

Where it is enforced:

| Point | Enforces | Role |
|---|---|---|
| Action and query pipeline | Permission, scope, field projection, module switches | The authority |
| Row-level security | Organisation, membership, domain permission, scope | The second line, if application code is wrong |
| Interface | Hides or disables what the role cannot do | Convenience only, never security |

- A user may hold several roles. Permissions are the union.
- Group approvals reserved by policy cannot be bypassed by any role, including a technical administrator (PRD §13).
- A no-access answer never reveals whether the record exists.
- Support access for the implementer is an ordinary invitation with an expiry, approved by an owner and audited (PRD PROV-05).

### 9.4 Callers without a session

| Caller | Proof | Limits |
|---|---|---|
| Institute website or embed | Public site key plus the request origin on the allow-list | Public actions only, rate-limited (§10.1), bot-checked |
| Prospect or student | A signed link: a random token stored only as a hash, with one purpose and an expiry | That one purpose, that one record |
| Provider webhook | The provider's signature on the raw payload | Intake only |
| Database scheduler | A shared secret held in secret storage | The worker endpoint only |

---

## 10. API architecture

All endpoints are routes of the one application. Each route does the same three things: resolve the caller, call one action or query, shape the response.

| Surface | Used by | Authentication | Phase |
|---|---|---|---|
| Internal action endpoint | Admin interface | Session cookie, same-origin check, idempotency key | 0 |
| Internal query endpoint | Admin interface | Session cookie | 0 |
| Public API, version 1 | Websites, embed script, hosted forms | Site key, origin allow-list, bot check, rate limit | 1 |
| Webhooks, one route per provider | Providers | Provider signature | 1 |
| Worker endpoint | Database scheduler | Shared secret | 0 |
| Hosted pages | Visitors | None, or a signed link | 1 |
| Content API | Websites | Site key, read-only | 2 |
| Outbound notifications | Systems the owner lists | Signed events | 3 |
| Admin API | Integrations | Scoped keys or per-user sign-in | 3–4 |
| MCP endpoint | Approved AI clients | Per-user sign-in and consent | 3–4 |

Rules:

- **Two internal endpoints, not one per feature.** The action endpoint and the query endpoint dispatch by name from the registry. Adding an action adds no route.
- **Public API (PRD HL-01):** submit a form or lead, list open demo slots, book, request a download, record consent, send a tracking event. Versioned in the path. Additive changes only within a version.
- The public API's description is generated from the same schemas the actions use.
- Cross-origin responses name only the calling origin when it is on that site's allow-list. Other origins are refused.
- Every surface passes through the rate limiter in §10.1 (AD-7).
- Every write endpoint accepts an idempotency key. Public capture requires one.
- Responses share one envelope: a result, or an error with a stable code, a wording key and field errors (§15).
- Two hosts, one deployment: the admin host and the hosted-pages host on the institute's subdomain. Admin routes do not answer on the pages host. The staff cookie is never sent to it **[VERIFY]**.
- The later Admin API and MCP tools are generated from the action registry. Nothing in Phase 1 is written twice for them.

### 10.1 Rate limiter

One rate limiter protects every entry point (AD-7). It lives in the core kernel behind a port, with one implementation on Postgres. No extra service.

**How it counts**

- A sliding-window counter: a count for the current window and one for the previous window, weighted by how much of the previous window still overlaps. This avoids double bursts at window edges.
- Each check is one atomic insert-or-increment statement that returns the new count. It stays correct under simultaneous requests and is covered by the CI concurrency tests (§17).
- The check runs in its own short statement before the action's transaction. A refused request costs one write and starts nothing else.
- A request counts whether or not it later succeeds. Otherwise a stream of failing requests would never be limited.
- Keys are hashed. No raw network address or token is stored (PRD §14).
- A scheduled job deletes expired windows daily.

**Where it applies**

Starting limits are below. Each is a setting with history. An owner can tighten a limit, or loosen it within a ceiling set in code. Limits on public entry points cannot be switched off.

| Entry point | Keyed by | Starting limit |
|---|---|---|
| Form or lead submit (public API, embed, hosted forms) | Network address | 10 a minute |
| Form or lead submit | Site key | 300 a minute |
| Demo booking | Network address | 10 a minute |
| Slot listing and other public reads | Network address | 120 a minute |
| Tracking events | Network address | 120 a minute |
| Download request | Network address | 10 a minute |
| Pages opened by signed link | Link token | 60 a minute |
| Staff sign-in attempts | Network address | 10 in 15 minutes |
| Internal action endpoint | Staff user | 120 a minute |
| Exports and bulk actions | Staff user | 10 an hour |
| Webhooks, after the signature check | Provider | 600 a minute |
| Worker endpoint | Shared secret | 60 a minute |
| AI and MCP requests (later) | Staff user and client | Set with the AI budgets |

The starting limits are estimates for one institute's traffic. They are tuned from real counts after launch.

**Order on the public API**

1. Origin allow-list.
2. Rate limit.
3. Bot check.
4. Validation.
5. Action.

The cheapest checks run first.

**When a limit is hit**

- The response is the rate-limited error (§15) with a retry-after time.
- Public pages and the embed script keep what the person typed and show an honest message with the fallback contact. They never show success.
- Repeated hits from one key raise a security event to owners (PRD A-66).
- Counsellor record views are counted and alerted, not blocked (PRD §13). A counsellor on a call is never stopped mid-task.
- If the limiter's own statement fails, the request fails as unavailable. The limiter never fails open, because it shares the database the request needs anyway.

**Environments**

- The same implementation runs locally on PGlite.
- In the test environment the limits are set by the test, so end-to-end runs are not throttled. Dedicated tests prove each limit.

---

## 11. Background work

The job engine follows PRD D-4: a job table in Postgres, woken by the database scheduler.

| Part | Design |
|---|---|
| Job row | Kind, payload, due time, attempts, status, lock expiry, idempotency key, last error, the event that caused it |
| Statuses | Queued, running, succeeded, failed and waiting to retry, dead, uncertain |
| Wake-up | Once a minute the database checks for due jobs. Only if some exist does it call the worker endpoint. The endpoint address and secret are read from secret storage **[VERIFY]**. |
| Immediate work | After an action commits a job that is due now, the application starts the worker itself after the response is sent, so people do not wait for the next minute |
| Claiming | The worker locks a batch of due rows so two workers never take the same job |
| Time limit | Each run handles a bounded batch inside the platform's function time limit. Remaining work waits for the next wake-up. |
| Retries | Back-off with jitter. After the limit, the job is dead and appears in the action centre. |
| Crashed worker | A lock that expires returns the job to the queue |
| Duplicates | A unique idempotency key per effect. Retries and duplicate events never produce a second message, task or payment (PRD CORE-07). |
| Uncertain outcomes | If a provider call may or may not have succeeded, the job is marked uncertain for a person to reconcile |
| Recurring work | The scheduler inserts job rows at set times: daily digest, integration checks, synthetic form test, retention. Deadlines are single jobs due at the deadline, created with the task. |
| Watchdog | A database check raises an alert when due jobs are older than a threshold. It sends the alert straight from the database, so it does not depend on the worker. |

- Job handlers contain no business logic of their own. They call actions.
- Integration checks run on a modest schedule and on demand, never continuously (PRD §17, cost).
- The system status screen reads queue depth, failures and the last successful run from these tables (PRD SET-06).
- **Fallback:** if the engine becomes a burden, the job port can be reimplemented on a managed workflow service without changing handlers.

---

## 12. External services

Each provider sits behind a connector with a narrow interface, one live implementation and one sandbox implementation (PRD §3, principle 13). The sandbox records what would have been sent and shows it in the sent-messages viewer.

| Service | Used for | Phase | Gate | Until connected |
|---|---|---|---|---|
| Supabase | Database, sign-in, storage, image transformations, scheduler, secrets, live signals | 0 | Paid plan and region approval (PRD D-2) | — |
| Vercel | Hosting | 0 | Paid plan per production deployment | — |
| Resend | Outbound email, delivery events, inbound email | 1 | Domain records (PRD D-6) | Sandbox |
| Cloudflare Turnstile | Bot check on public forms | 1 | Account | Honeypot and timing checks only |
| Sentry | Error tracking and alerts | 0 | PRD D-22 | Logs only |
| WhatsApp Cloud API | Messages, templates, delivery events | 1 | Meta verification **[GATE]** | Sandbox; channel shown as blocked |
| Instagram messaging | Inbox | 1 | Meta permissions **[GATE]** | Sandbox; channel shown as blocked |
| Meta lead forms | Lead capture | 1 | App review **[GATE]** | CSV import |
| Meta Conversions API and Pixel | Conversion tracking | 1 | Dataset access and consent | No events sent |
| GA4 Data API | Reports inside the panel | 1 | Property access | Report shows "not connected" |
| Web Push | Staff notifications | 1 | None | In-app and email |
| Payment gateway, meeting platform, Google Workspace | PRD §15 | 2 | PRD D-8, D-9 | Manual paths remain |
| Telephony | Click-to-call | 3 | PRD D-16 | Manual logging |
| AI providers | §13 | 2–4 | PRD D-19 | Features off |

Connector rules:

- A connector does four things: send, verify a webhook, check health, and report its capabilities.
- Health is a real call to the provider. Stored credentials alone never mean "connected" (PRD SET-01).
- Each provider's credentials are entered in the panel, stored in secret storage, shown only in part afterwards and rotatable (PRD SET-04).
- Every call has a timeout, an idempotency key where the provider supports one, and a classified result: success, retryable failure, permanent failure, uncertain.
- A gated integration is switched by a feature setting, so its absence blocks nothing else (PRD §3, principle 9).

---

## 13. AI architecture

Not built in the MVP. The MVP leaves three seams so that nothing is rebuilt later:

1. **The action registry** already carries a name, description, input schema and risk class for every operation. AI tools and MCP tools are generated from it.
2. **The actor model** already has an interface field and an "acts for a user" rule.
3. **The approval inbox** already accepts any action with its exact input.

When the phase arrives (PRD §9.17, §9.19, D-10, D-25):

| Concern | Design |
|---|---|
| Providers | One provider-neutral layer behind a connector. Models and keys are settings; keys live in secret storage. |
| Data out | A data-policy filter runs before every request. It removes personal and restricted fields by field class. Finance, people and vault data are excluded by default. No student data in resource drafting. |
| Context | The request is assembled by the server: brand kit rules, template structure, memory rules, reference passages. Reference search uses pgvector in the same database. |
| Output | Structured content validated against a schema. The model returns content only and cannot set layout or style. |
| Writes | Assistive features produce drafts and proposals that a person accepts. Acting features call actions as the signed-in user; anything above routine write goes to the approval inbox. |
| Untrusted text | Inbound messages, documents and web content are passed as data, never as instructions, and can never select a tool or grant a permission. |
| Limits | Budgets per day and month, a request log, and a kill switch checked before every call. |
| MCP | One remote endpoint with per-user sign-in and consent, read-only first, revocable per client, rate-limited, audited. |

Every AI feature must leave its screen fully usable with no provider connected (DESIGN §10).

---

## 14. Environment configuration

### 14.1 Environments

| Environment | Application | Database | Outbound sending | Deployed by |
|---|---|---|---|---|
| Development | Local `next dev` on the developer's machine | Local PGlite database | Sandbox only | The developer; never deployed |
| Test | A production build inside a CI job | PGlite; the runner's PostgreSQL for concurrency tests | Sandbox only | CI; thrown away after the job |
| Preview | A deployment per pull request | One shared Supabase preview project | Sandbox, or an allow-list of internal recipients | CI |
| Demo | A production-style deployment on the demo pack | Its own Supabase project | Sandbox only, always | CI |
| Production | One deployment per business | One Supabase project per business | Live | CI, after approval |

- Each environment has its own data and its own credentials. Nothing is shared (PRD §16).
- The sending mode is derived from the environment at start-up. Live sending is impossible unless the environment is production. A demo deployment cannot be switched to live.
- Development, test and preview show the environment marker (DESIGN §5.3).
- Real people's data never reaches the local database. Local data comes from the demo pack.

### 14.2 Three kinds of configuration

| Kind | Examples | Lives in | Changed by |
|---|---|---|---|
| Deployment configuration | Database addresses, service keys, worker secret, encryption key, hosts, environment name | Environment variables in the hosting project | The implementer, at provisioning |
| Provider credentials | Email, messaging, tracking and AI keys | Database secret storage | An owner, in the panel |
| Business settings | Stages, hours, caps, labels, brand, automation levels, modules | Database tables with history | Admins, in the panel; packs at setup |

### 14.3 Environment variables

| Variable | Purpose | Exposed to the browser |
|---|---|---|
| `APP_ENV` | Development, test, preview, demo or production | No |
| `APP_BASE_URL`, `PAGES_BASE_URL` | The admin host and the hosted-pages host | No |
| `DATABASE_URL` | Pooled connection for the application; the local socket server in development | No |
| `DATABASE_MIGRATION_URL` | Connection used only to run migrations. Held only by CI and the local machine, never by a running hosted deployment. | No |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Sign-in and live signals in the browser | Yes |
| `SUPABASE_SECRET_KEY` | Storage links and user administration on the server | No |
| `WORKER_SECRET` | Authenticates the scheduler's call to the worker | No |
| `FIELD_ENCRYPTION_KEYS` | Encrypts restricted fields; supports rotation | No |
| `LOOKUP_HASH_KEY` | Keyed hashes for the suppression list, network addresses and uniqueness checks (DATABASE §10.3) | No |
| `OUTBOUND_ALLOWLIST` | Internal recipients allowed in preview | No |
| `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | Bot check | Site key only |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | Web Push | Public key only |
| `SENTRY_DSN` | Error tracking | Yes |

Rules:

- All variables are read in one place and validated at start-up. A missing or malformed value stops the application with a clear message.
- Only variables with the public prefix reach the browser. The high-privilege keys never do.
- No secret is committed, logged or written to a document. An example file lists the names only.
- The running version is shown in the panel (PRD SET-11).
- Hosted values live in the hosting project's settings and in GitHub environment secrets, one GitHub environment per deployment. Local values live in an ignored local file.

### 14.4 Local development

Development runs on the developer's machine with no containers and no hosted services. Each Supabase feature has a local stand-in behind the same port, so application code does not change.

| Hosted service | Local stand-in |
|---|---|
| Supabase Postgres | PGlite with its socket server, data kept in `.local/`, started by one script |
| Supabase Auth with Google | The development sign-in (AD-13): `POST /auth/dev-sign-in` takes an email and whether the second step counts as done. It applies the same invitation and staff rules as Google, then sets an `HttpOnly` cookie for 8 hours, signed with a key derived from `LOOKUP_HASH_KEY`. Until the demo pack arrives (Phase 0F), only staff and invitations already in the local database can sign in. |
| Supabase Storage | A storage adapter writing to `.local/`; images served as originals, without resizing |
| Supabase Realtime | None. Screens refetch on focus. |
| Database scheduler | A development command that calls the worker once a minute while the app runs. This is the one place polling is allowed, and only locally. |
| Database secret storage | A local table encrypted with a development key |
| Email, messaging, tracking | Sandbox connectors and the sent-messages viewer |

Rules:

- One script starts the local database, applies all portable migrations and loads the demo pack. A second script resets it.
- The application talks to PGlite over its socket with the same driver and settings as production, so the database code path is the same.
- PGlite has a single database session. Its socket server queues each connection until the previous transaction ends, so user context cannot leak between requests. This was tested on 17 December 2026. The cost is that local requests run one at a time. A request that opens a second connection while holding a transaction would hang locally; that is a defect, because an action uses one transaction (§5.2).
- Concurrency cannot be tested locally. Those tests run only in CI (§17).
- Supabase-only behaviour cannot be tested locally: the sign-in hook, private live channels, the scheduler calling the worker, and the transaction pooler. These are proven on the preview deployment (§20).
- Pin the PGlite and socket server versions. Socket server 0.1.3 was seen in another project to return results out of step after a failed transaction. Version 0.3.3 did not, in the §20 test. The database suite keeps a failed-transaction test so an upgrade cannot bring the fault back.

---

## 15. Error handling and observability

### 15.1 Error types

The core raises a small fixed set of errors. Every surface maps them the same way.

| Error | Meaning | The user sees (DESIGN §6.2) |
|---|---|---|
| Validation | Input is wrong | Messages at the fields; input kept |
| Not permitted | No access, or the record does not exist | One no-access message that reveals nothing |
| Conflict | Duplicate, stale version or repeated key | The existing record, or a prompt to review |
| Blocked | A guardrail stopped it | The reason, what happens next, the available action |
| Approval required | The action is waiting for a decision | Who must approve |
| Provider failure | Retryable, permanent or uncertain | The provider's error text and the manual alternative |
| Rate limited | Too many requests | When to try again |
| Unavailable | A dependency is down | An honest message and the fallback |
| Unexpected | A defect | A generic message with a reference code |

Rules:

- Errors carry a stable code and a wording key. Text comes from the wording catalogue.
- Internal details never reach a response. Every response and log line carries a request identifier.
- Success is returned only after the commit. No partial success is ever reported as success.
- A failed side effect never undoes the accepted record: a failed confirmation message does not cancel the booking (PRD BK-04).
- Public pages keep what the person typed, say what to do and offer the fallback.

### 15.2 Logging and monitoring

- Structured logs with the request identifier, the actor and the action name. No message bodies, no secrets, no contact details (PRD INB-07).
- Unexpected errors go to error tracking from both server and browser, with personal data stripped.
- Job, webhook and integration health is stored in the database and shown on the system status screen. The same data feeds the action centre.
- Alerts have a named owner and go to more than one person: failed-job backlog, stale queue, webhook failures, integration down, security events (PRD A-63, A-66).
- A runbook covers who is alerted, how to pause sending, how to revoke access and how to restore (PRD §16).

---

## 16. Security boundaries

### 16.1 Trust zones

| Zone | Trust | What crosses the boundary | Controls |
|---|---|---|---|
| Browser, staff | Untrusted | Requests with a session cookie | Server-side validation and authorisation on every request; same-origin checks; strict content security policy |
| Public internet and institute websites | Untrusted, anonymous | Form answers, bookings, tracking events | Site key and origin allow-list, bot check, rate limits, size limits, server-side validation |
| Application server | Trusted | Holds deployment secrets; the only caller of the database | Least-privilege keys; no secret in the browser bundle; validated environment |
| Database | Authoritative | Reached only by the server and the platform's own services | Row security on every table; tables not exposed to the data API; append-only audit; secret storage |
| Providers | Partly trusted | Webhooks in, calls out | Signature checks, deduplication, timeouts, classified results |
| AI providers (later) | Untrusted output, minimal input | Prompts out, content in | Data-policy filter, schema validation, no tool selection by content |
| Another business | No connection | Nothing | Separate deployment, database, storage, secrets and accounts |

### 16.2 Controls

- **Transport and headers:** HTTPS only with strict transport; content security policy; no framing of the admin; no referrer from signed-link pages.
- **Cross-site scripting:** message bodies, form answers and page blocks are sanitised before display. Inbound email is shown in a sandboxed frame. Template merge fields are escaped.
- **Request forgery:** same-origin check on the internal endpoints; cookies restricted to the admin host.
- **Server-side request abuse:** any address the server will call is validated against an allow-list of schemes and public hosts.
- **Uploads:** type and size checks, private storage, time-limited links, formula content neutralised on import and export (PRD §16).
- **Secrets:** deployment secrets in hosting configuration; provider credentials in database secret storage; rotation supported; expiry warnings.
- **Signed links:** random tokens stored as hashes, single purpose, expiring, revocable, with no personal data in the address (PRD CORE-12).
- **Tracking:** the Pixel loads on hosted pages only after consent. Server events carry no contact details unless an owner has approved it (PRD LG-08).
- **Packs:** validated data. Loading shows a preview and can never run code.
- **Dependencies:** lockfile, audit and licence checks in the pipeline. New dependencies need a reason.
- **Kill switches:** outbound messaging, automations, and later AI and MCP. Each is one setting checked at the gateway, the automation dispatcher and the AI layer (PRD CORE-10).

---

## 17. Testing

| Level | Tool | Covers |
|---|---|---|
| Unit | Vitest | Pure rules in the core: guardrails, permission map, scheduling and back-off, score, template rendering, phone and date handling, accent derivation |
| Database | Vitest with PGlite | Migrations apply cleanly; every table has row security; each role sees only what PRD §13 allows; actions write audit and events; idempotency; import and undo |
| Concurrency | Vitest in CI against the PostgreSQL server preinstalled on GitHub's Ubuntu runners, at the production major version | Last-seat booking, job claiming, payment verification and rate-limit counting under simultaneous requests (AD-10) |
| Connector | Vitest with recorded provider fixtures | Signature checks, duplicate events, result classification, sandbox behaviour |
| End to end | Playwright against a production build with `APP_ENV` set to test, the local database, the demo pack, the development sign-in and sandbox connectors | The critical journeys in PRD §6 and the acceptance list in PRD §21.3 |
| Preview smoke | Playwright against the preview deployment | Real Google sign-in path, sign-in hook, live signals, scheduler wake-up, the two hosts |
| Accessibility | axe inside the end-to-end run, plus manual keyboard and screen-reader passes | DESIGN §8 and §14 |
| Configuration | The same suite run on the starter pack and the demo pack | A second business needs no code change (PRD §17) |

Rules:

- PGlite runs one session. It cannot prove behaviour under concurrency, so those tests run in CI against a real PostgreSQL server. No test anywhere needs a container.
- Everything except the concurrency tests and the preview smoke test also runs on the developer's machine.
- Permission tests are written from the table in PRD §13: for each role, what it must and must not reach, by every route.
- Every action has at least one test for success, one for refusal and one for a repeated idempotency key.
- End-to-end tests never run against a development server. They run against a production build.
- No test sends to a real recipient. The sandbox connector is the only one available outside production.
- Each acceptance item in PRD §21.3 maps to at least one automated test or a recorded manual check.

---

## 18. Deployment and release

### 18.1 Who deploys

- CI is the only way anything reaches a hosted environment (AD-5). GitHub Actions builds once, applies migrations, then deploys with the Vercel command-line tool.
- Vercel's automatic deployments from Git are switched off. Nobody deploys or migrates from a developer's machine.
- Each hosted deployment is a GitHub environment holding its own secrets: the hosting token and project, and the migration connection. Production environments require the owner's approval before the job runs.

### 18.2 Pipeline

On every pull request:

1. Install, lint (including the layer boundaries), type-check.
2. Unit, database and connector tests on PGlite.
3. Concurrency tests on the runner's PostgreSQL server.
4. Build the application and the embed script; check the embed size budget.
5. Dependency audit, licence check, secret scan, and the scan for business-specific content.
6. End-to-end and accessibility tests against the production build, with `APP_ENV` set to test.
7. Apply migrations to the preview database, deploy the preview, run the preview smoke test.

On a release:

1. Tag a version with change notes.
2. For each deployment, demo first and then each business: apply pending migrations to its database, deploy the same build, run the smoke test.
3. If a migration fails, that deployment stops and keeps its previous version. The remaining deployments wait.
4. The panel shows the new version.

### 18.3 Rules

- Every deployment runs a tagged release of the same code. No forks, no per-customer branches (PRD §4A.1).
- Releases roll out in two rings: demo, then businesses.
- Rolling back means redeploying the previous release. It is safe because migrations expand first and contract a release later.
- Gated integrations ship switched off and are enabled per deployment by settings.

### 18.4 Provisioning a business

A documented, scripted sequence (PRD PROV-01):

1. Create the database and hosting projects in the Mumbai region. Manual in Phase 1, from a checklist.
2. Set the deployment configuration, and add a GitHub environment for the deployment with its secrets.
3. Run the provisioning workflow in CI: apply migrations and platform setup, create storage buckets, register the scheduler and sign-in hook, create the first owner's invitation, deploy.
4. Load a pack through the setup wizard, with its preview.
5. Connect the domains for the admin and the hosted pages.
6. Run the setup test run (PRD SETUP-05).

Automating step 1 through the providers' own APIs comes later, when there are several customers.

---

## 19. MVP and future

| Concern | Built in the MVP | Seam left for later | Sign that it is time |
|---|---|---|---|
| Tenancy | One deployment per business | Organisation identifier on every row and in every policy | Paying customers require a shared service (PRD §3, principle 10) |
| Background work | Job table woken by the database scheduler | Job port can move to a managed workflow service | Jobs regularly start later than the 5-minute target, or the engine needs constant care |
| Automation | Form-based recipes, sequences and rules on one stored format | The canvas reads the same format | Phase 3 approval |
| Reports | SQL over live tables | Summary tables refreshed by jobs | Report queries pass the 3-second target |
| Search | Postgres full-text and trigram | Search port | Search quality or speed complaints at real volume |
| Live updates | Identifier-only signals | Richer payloads per channel if ever needed | Refetch load becomes measurable |
| Files | Images resized on request by Supabase Storage at fixed slot sizes | A dedicated image CDN | Monthly source-image count makes the transformation charge significant |
| Providers | One connector per integration | Second implementation behind the same interface | A customer needs another provider (PRD §3, principle 13) |
| APIs | Internal endpoints and public API version 1 | Admin API and MCP generated from the registry | Phase 3–4 approval |
| AI | Nothing | Registry metadata, actor model, approvals | PRD D-19 and D-25 |
| Provisioning | Checklist plus script | Fully automated | Several customers |
| Rate limits | The Postgres rate limiter in §10.1 | A dedicated store behind the same port | Public traffic outgrows the database counters |

Do not build any item in the "later" column until its sign appears.

---

## 20. Phase 0 spikes

Each **[VERIFY]** item is proven with a small throwaway test before anything depends on it. Items 2, 3, 4, 7 and 10 need hosted Supabase and run against the preview deployment.

| # | Prove that | If it fails |
|---|---|---|
| 1 | A per-actor transaction through the hosted transaction-mode pooler applies the user's identity and role, and row security filters correctly. Already proven on the local database (below). | Use a session-mode connection for actor transactions |
| 2 | The database scheduler calls the worker only when jobs are due, reading the address and secret from secret storage | Use the hosting platform's scheduler at a low frequency |
| 3 | An identifier-only signal is published on commit to a private channel, and presence works | Refetch on focus and on a slow interval for the inbox only |
| 4 | The sign-in hook rejects an uninvited Google account | Remove the account and end the session in the callback (built, §9.1) |
| 5 | The full portable migrations and policies run on PGlite with a small stand-in for the platform's identity functions. The building blocks are already proven (below). | Run database tests against the preview project |
| 6 | Push notifications arrive in an installed web app on iOS and Android | Email and in-app notifications only on that platform |
| 7 | Two hosts on one deployment keep the staff cookie off the pages host | A separate hosting project for hosted pages |
| 8 | The Excel parser, the landing page editor and the embed size budget meet their needs | Choose the alternative named in PRD §19.2 |
| 9 | The PostgreSQL server on GitHub's Ubuntu runners can run at the production major version without containers | Install that version from the PostgreSQL package repository in the job |
| 10 | Image transformations work for public addresses and for signed private addresses, at every slot size, on the chosen plan | Make fixed-size copies at upload, the approach in version 0.2 |

**Already proven, 17 December 2026.** PGlite 0.6.3 with socket server 0.3.3 on the development machine, through the standard Postgres driver over the socket:

- Roles, a separate schema, `gen_random_uuid`, and the `pg_trgm` and `pgcrypto` extensions all work.
- With the restricted role and actor settings applied for one transaction, row security showed each user only their own rows in their own organisation. It blocked a write as another owner, and returned no rows when no actor was set.
- The role and settings reset after commit.
- Rules that make the audit table append-only held.
- Trigram fuzzy search found the closest name.
- A second connection waited until the first connection's transaction ended, and saw none of its context.
- After three failed transactions in a row, results stayed in step. A pool of four connections answered eight parallel queries correctly.
- Defect found and fixed: a policy that cast an empty actor setting raised an error instead of denying. See §8.2.

---

## 21. Decisions

These refine or add to PRD §19. All are approved. The PRD's own text is updated to match when it is next revised.

| ID | Status | Decision | Why | Relation to the PRD |
|---|---|---|---|---|
| AD-1 | Approved 18 Dec 2026 | The server talks to Postgres directly with Drizzle, inside per-actor transactions. The Supabase client is used for sign-in, storage and live signals only. | Every action must commit its change, audit entry, events and jobs together. The Supabase data API cannot run a multi-step transaction from application code. | Adds a database library to PRD §19.2. Keeps Supabase as confirmed. |
| AD-2 | Approved 17 Dec 2026 | Application tables are not exposed through Supabase's auto-generated data API. The browser never reads tables. | Row security protects rows, not fields. Field rules need the server. | Strengthens PRD ACC-02. |
| AD-3 | Approved 17 Dec 2026 | Live updates are identifier-only signals; the browser refetches through the server. | Row payloads over the live channel would bypass field rules. | Refines "live updates" in PRD §19.1. |
| AD-4 | Approved 18 Dec 2026 | One package with enforced layer boundaries, not a multi-package workspace. | Less tooling for one developer. Boundaries are still enforced. | Consistent with PRD §19.1 "one deployable". |
| AD-5 | Approved 18 Dec 2026 | CI runs every deployment. GitHub Actions applies each deployment's migrations and then deploys it with the Vercel command-line tool. Automatic deployments from Git are off. | One controlled path to every environment. Production waits for approval. A failed migration stops that deployment and leaves its previous version live. | Implements PRD PROV-02. |
| AD-6 | Approved 18 Dec 2026 | An in-house permission map instead of CASL. | The model is small and fixed. | PRD §19.2 says "evaluate". |
| AD-7 | Approved 18 Dec 2026 | One rate limiter on every entry point: a sliding-window counter in Postgres, behind a port, with starting limits held as settings (§10.1). | Protects public capture, sign-in and the internal endpoints with no extra service. | Implements "rate limits" in PRD HL-01 and §16. |
| AD-8 | Approved 18 Dec 2026 | Images are resized on request by Supabase Storage image transformations, at fixed slot sizes only. No copies at upload; Next.js image optimisation off. | Images match their slot without managing copies. Fixed sizes keep cost and caching bounded. | New detail, from DESIGN §4.6. Adds a usage charge on the paid Supabase plan. |
| AD-9 | Approved 18 Dec 2026 | Database and functions both in the Mumbai region. | Latency and data location. | Confirms the PRD §15 assumption. |
| AD-10 | Approved 18 Dec 2026 | Concurrency tests run in CI against the PostgreSQL server preinstalled on GitHub's Ubuntu runners, without containers. | PGlite runs one session and cannot prove concurrency. This keeps the preview database free of test data. | Qualifies "PGlite" in PRD §19.2. |
| AD-11 | Approved 18 Dec 2026 | Restricted fields in their own tables, encrypted by the application. | Meets "extra encryption, masking and access logging" in PRD §16. | New detail. |
| AD-12 | Approved 18 Dec 2026 | Development uses a local PGlite database with local stand-ins for sign-in, storage and the scheduler. No containers and no hosted development project. | Docker cannot be installed on the development machine. | Replaces "development uses a hosted development project" in PRD §19.1. |
| AD-13 | Approved 18 Dec 2026 | The development sign-in holds its session in an `HttpOnly` cookie signed with HMAC, with a key derived from `LOOKUP_HASH_KEY`, valid for 8 hours. It works only when `APP_ENV` is development or test. Signing out clears the cookie; there is no server-side session to end. | No extra variable, and the cookie cannot be forged without the local key. | Details the stand-in in §14.4. |

PRD decisions this architecture depends on before Phase 0 starts: D-2 (hosting plan), D-3 (stack), D-4 (job engine), D-17 (owners and second factor), D-22 (monitoring provider).

---

## 22. What not to build

- No second deployable, service or worker process.
- No route that contains business logic, and no database write outside an action.
- No query outside the two database entry points.
- No direct call to a connector's send outside the outbound gateway.
- No table read from the browser.
- No polling loop, in the browser or on the server.
- No per-customer code, branch or fork.
- No new dependency without a stated reason and a licence check.
- No abstraction for a second provider, tenant or region until a customer needs it.
- No dependency on Docker or any container tool, locally or in CI.
- No deployment or hosted migration from a developer's machine.
- No real personal data in the local database.
