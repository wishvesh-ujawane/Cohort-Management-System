# Cohort Management System — API

*Working name. How the application talks to itself, to websites, to prospects' browsers and to external services.*

| | |
|---|---|
| **Version** | 0.3 (0.3 recorded staff sign-in as built: the development sign-in form, the sign-in redirects and reason codes, `account.get`, and the sign-in rate limit before any organisation is known; 0.2 recorded the owner's approval of API-1 to API-5; 0.1 was the first draft) |
| **Status** | Approved by the owner on 18 December 2026. Every decision in section 16 is approved. Items marked **[VERIFY]** are proven in Phase 0 before anything depends on them. |
| **Sources of truth** | [PRD.md](./PRD.md) (v3.1), [ARCHITECTURE.md](./ARCHITECTURE.md) (v0.3), [DATABASE.md](./DATABASE.md) (v0.2). This file defines the interfaces only. |
| **Owner** | Wishvesh Ujawane |
| **Scope** | Every Phase 0 and Phase 1 interface. Later interfaces (content API, outbound notifications, Admin API, MCP) are listed at the end of §16 only. |

---

## 1. Principles

1. **Few surfaces.** Staff screens use two internal endpoints that dispatch to named actions and queries. Adding a feature adds an action, not a route (ARCHITECTURE §10).
2. **One action layer behind every surface.** Every surface resolves the caller, then calls one action or query. Authorisation, validation, audit and idempotency happen there, on the server (ARCHITECTURE §5).
3. **The browser never holds a secret** and never reads a table. It holds a session cookie, the public Supabase key, or a public site key (ARCHITECTURE AD-2).
4. **Store first, acknowledge second.** A request is answered with success only after its record is committed. Calls to providers happen afterwards, as jobs.
5. **Every write can be retried safely.** Writes carry an idempotency key. A retry never creates a second record, message or payment.
6. **One envelope, one error vocabulary,** on every surface (§5).
7. **No personal data in addresses, logs, events or job payloads** (PRD §14).

---

## 2. Hosts and surfaces

One deployment serves two hosts (ARCHITECTURE §10).

| Host | Variable | Serves | Staff cookie |
|---|---|---|---|
| Admin host | `APP_BASE_URL` | The staff panel, internal API, sign-in, webhooks, worker, health | Yes, host-only |
| Pages host, on the institute's subdomain | `PAGES_BASE_URL` | Hosted pages, the embed script, the public API, signed-link pages | Never sent here |

The public API sits on the pages host so that a website's requests can never carry a staff session **[VERIFY]** (ARCHITECTURE §20, item 7).

| Surface | Host | Path | Caller | Authentication | Phase |
|---|---|---|---|---|---|
| Internal actions | Admin | `POST /api/app/actions/{name}` | Staff panel | Session cookie, same-origin check | 0 |
| Internal queries | Admin | `POST /api/app/queries/{name}` | Staff panel | Session cookie, same-origin check | 0 |
| Sign-in | Admin | `/auth/*` | Staff browser | Supabase Auth with Google | 0 |
| Webhooks | Admin | `POST /api/webhooks/{provider}` | Providers | Provider signature | 1 |
| Worker | Admin | `POST /api/worker/run` | Database scheduler | Shared secret | 0 |
| Health | Admin | `GET /api/health` | Uptime monitor | None | 0 |
| Public API | Pages | `/api/public/v1/*` | Websites, embed script, hosted pages | Site key and origin allow-list | 1 |
| Signed-link API | Pages | `/api/public/v1/links/{token}/*` | Prospects | The signed link | 1 |
| Embed script | Pages | `GET /embed/v1.js` | Websites | None | 1 |
| Hosted pages | Pages | `/p/{slug}`, `/l/{token}` | Visitors, prospects | None, or the signed link | 1 |

---

## 3. Authentication

### 3.1 Staff

| Step | Rule |
|---|---|
| Sign-in | `GET /auth/sign-in` starts Google sign-in through Supabase Auth. `GET /auth/callback` exchanges the code, sets the session cookie, and redirects. Invitation only: a sign-in hook rejects uninvited accounts (ARCHITECTURE §9.1). |
| Cookie | Set by the server. `HttpOnly`, `Secure`, `SameSite=Lax`, host-only on the admin host, path `/`. Never readable by scripts. |
| Every request | The server validates the session with Supabase Auth, then loads the staff record, roles and assurance level from the database. A deactivated user or an expired support grant is refused on the next request (PRD ACC-04). |
| Second factor | Enrolment and challenge use Supabase Auth's multi-factor interface from the browser with the publishable key. Actions whose permission needs a second factor refuse with `second_factor_required` unless the session is at `aal2` and the check is recent (ARCHITECTURE §9.2). |
| Sessions | The query `account.sessions` lists the user's sessions. The action `account.endSession` ends one. Owners can end anyone's with `staff.endSessions`. |
| Sign-out | `POST /auth/sign-out` ends the session and clears the cookie. |
| Development and test | `POST /auth/dev-sign-in` chooses a seeded demo user. It exists only when `APP_ENV` is `development` or `test`; the application refuses to start with those values on a hosted deployment (ARCHITECTURE §9.1). |

Sign-in routes as built:

| Route | Accepts | Answers |
|---|---|---|
| `GET /auth/sign-in` | `next`: the admin path to return to | 302 to Google through Supabase Auth. In development and test, 302 to the sign-in page. |
| `GET /auth/callback` | `code` from Supabase Auth, `next` | 302 to `next`, with the session cookies. Development and test: 404. |
| `POST /auth/sign-out` | A form from the admin host's own `Origin` | 303 to `/sign-in?notice=signed_out`, cookies expired. Another origin: 403. |
| `POST /auth/dev-sign-in` | Form fields `email`, `aal` (`aal1` or `aal2`), optional `next`, from the admin host's own `Origin` | 303 to `next` with the development session cookie (ARCHITECTURE AD-13). Another origin: 403. Hosted deployments: 404. |

- A refused sign-in redirects to `/sign-in?error=<reason>`, never with a session. Reasons: `no_access` (no invitation, no staff record, or not active), `rate_limited`, `unavailable` (the provider or database did not answer), `failed` (anything else, such as a cancelled or reused code). The page turns the reason into wording.
- `next` is kept only when it is a path on the admin host. Anything else becomes `/account`.
- Supabase Auth must list `APP_BASE_URL/auth/callback` (with any query) as an allowed redirect address. Set at provisioning.

### 3.2 Request forgery

Internal endpoints accept a request only when all hold:

- The method is `POST`.
- `Content-Type` is `application/json`. Browsers cannot send this cross-origin without a preflight, which the server refuses.
- The `Origin` header equals `APP_BASE_URL`.
- The session cookie is present and valid.

### 3.3 Other callers

| Caller | Proof | What it unlocks |
|---|---|---|
| Website or embed script | `X-Site-Key` header with a site's public key, and an `Origin` on that site's allow-list | The public actions in §7 only |
| Hosted pages | The built-in hosted-pages site, created at provisioning, whose allow-list is `PAGES_BASE_URL` | The same public actions |
| Prospect | A signed-link token in the path: random, at least 128 bits, stored only as a hash, single purpose, expiring, revocable (DATABASE §5.12) | That one purpose for that one record |
| Provider | The provider's signature on the raw request body (§9) | Webhook intake only |
| Database scheduler | `Authorization: Bearer` with `WORKER_SECRET`, compared in constant time | The worker only |

A site key is public by design. It identifies a site; the origin allow-list, rate limits and bot check protect it.

---

## 4. Authorisation

- Every action and query declares a permission, a record scope and a risk class (ARCHITECTURE §5.1). The pipeline checks them on the server; row-level security checks them again in the database (DATABASE §9).
- Field projection removes columns a role may not see. Sales roles see payment status, never bank details or references (PRD PAY-04).
- The interface hides or disables what a role cannot do. That is convenience only. Every endpoint enforces authorisation itself.
- A record the caller cannot see answers exactly like a record that does not exist (§5.4).
- Risk classes decide confirmation and approval:

| Risk class | Behaviour |
|---|---|
| `read` | Runs |
| `routine_write` | Runs; reversible ones return an undo token |
| `external_send` | Runs only after a send preview was shown; the request carries the preview's identifier |
| `money`, `publish`, `access` | Runs, or returns `approval_required` when the approval policy says so (PRD CORE-05) |

Permission keys follow `<module>.<verb>`, such as `leads.read`, `payments.verify`. They are seeded in the `permission` table (DATABASE §5.2).

---

## 5. Request and response conventions

### 5.1 Format

- JSON in UTF-8 for every request and response, except file transfers and the embed script.
- Field names in `camelCase`.
- Identifiers are UUID strings.
- Times are ISO 8601 with an offset, such as `2026-12-18T10:30:00+05:30`. The server stores UTC (DATABASE §3.2).
- Calendar dates are `YYYY-MM-DD`.
- Money is an object: `{ "amountMinor": 1500000, "currency": "INR" }`. Never a decimal or a formatted string.
- Phone numbers are accepted as typed and returned in E.164 form.
- Absent optional values are omitted. `null` means "clear this value" in an update.

### 5.2 Internal request

`POST /api/app/actions/{name}` and `POST /api/app/queries/{name}`.

| Part | Rule |
|---|---|
| Path | The action or query name, such as `leads.assign` |
| Body | `{ "input": { ... } }` for actions; `{ "params": { ... }, "page": { ... } }` for queries |
| `Idempotency-Key` header | A UUID. Required on every action. Optional on queries. |
| `X-Request-Id` header | Optional. The server makes one if absent and returns it. |
| `X-App-Version` header | The build the browser is running. An incompatible old tab gets `client_outdated` and the interface asks for a reload. |

### 5.3 Response envelope

Success:

| Field | Meaning |
|---|---|
| `ok` | `true` |
| `outcome` | `done`, `approval_required` or `blocked_recorded` |
| `data` | The result: the affected record's identifiers and confirmed state, or the query result |
| `approval` | When `outcome` is `approval_required`: the request identifier, the approvers and the expiry |
| `undo` | For reversible routine writes: an undo token and its expiry (DESIGN §6.4) |
| `meta` | `requestId`; for lists, the page block in §6 |

Failure:

| Field | Meaning |
|---|---|
| `ok` | `false` |
| `error.code` | A stable code from §5.4 |
| `error.wordingKey` | The message key in the wording catalogue. Text is resolved by the interface (ARCHITECTURE §15). |
| `error.fields` | For validation: a list of `{ path, code }` |
| `error.retryAfterSeconds` | For rate limits and temporary failures |
| `error.reference` | For unexpected errors: a reference the user can quote |
| `meta.requestId` | Always |

- `approval_required` is a success: the approval request is durably stored. ARCHITECTURE §15 lists it with the error types for the user's message; on the wire it is an outcome, because nothing failed.
- `blocked_recorded` is a success for sends: the attempt and its reason are stored, and the message is shown as blocked, never as sent (PRD CORE-04).
- Responses never contain stack traces, SQL, provider credentials or internal identifiers other than record identifiers.

### 5.4 Error codes

| Code | HTTP | When |
|---|---|---|
| `validation_failed` | 422 | Input does not match the schema |
| `not_found` | 404 | The record does not exist or the caller cannot see it. The two are never distinguished (PRD §18). |
| `not_permitted` | 403 | The caller lacks the capability, with no record involved |
| `second_factor_required` | 403 | The action needs a recent second factor |
| `conflict` | 409 | A duplicate, or the record changed since it was read (§5.6) |
| `idempotency_conflict` | 409 | The same key was used with a different request |
| `client_outdated` | 409 | The browser is running an incompatible build |
| `blocked` | 422 | A guardrail stopped an action that is not a send, such as the brand check on publish. Includes the reason. |
| `rate_limited` | 429 | Includes `retryAfterSeconds` and the `Retry-After` header |
| `provider_failed` | 502 | A synchronous provider call failed, such as a connection test. Includes the provider's error text. |
| `unavailable` | 503 | A dependency is down. Includes a fallback where one exists. |
| `unauthenticated` | 401 | No valid session, site key or signature |
| `payload_too_large` | 413 | Over the size limit |
| `unexpected` | 500 | A defect. Includes a reference. |

### 5.5 Validation

- Every action and query has one schema, shared by the form, the endpoint and the generated API description (ARCHITECTURE §5.1).
- Unknown fields are rejected, not ignored.
- Limits: internal request bodies 64 KB; public request bodies 32 KB; strings 2,000 characters unless the field says otherwise; long text 20,000; arrays 500 items; bulk actions 1,000 records **[DECISION API-1]**.
- Text is trimmed and normalised to Unicode NFC. Emails are lower-cased. Phone numbers are normalised to E.164 for India by default (PRD LM-03).
- Content that a spreadsheet would treat as a formula is neutralised on import and on export (PRD IMP-16).
- Rich text and page blocks are validated against the allowed block set and sanitised before display (ARCHITECTURE §16).
- Every field error returns a code, not a sentence, so the interface shows the wording-catalogue message beside the field (DESIGN §5.5).

### 5.6 Concurrency

- Updates to an editable record carry `expectedVersion`: the record's `updatedAt` as read. A mismatch returns `conflict` with the current state, so the interface can show what changed.
- Bulk actions do not take a version. They report per-record results.

### 5.7 Idempotency

- Every action requires an `Idempotency-Key`. The browser makes one per user intent and reuses it on retry.
- The server stores the key, a hash of the request and the result for 7 days (DATABASE §12).
- The same key and request return the stored result with the original outcome. The same key with a different request returns `idempotency_conflict`.
- Public submissions carry `submissionKey` in the body, made by the embed script or the hosted page. A repeat creates nothing (PRD §21.3 item 1).

---

## 6. Lists, pagination, filtering and sorting

Every list query takes the same three blocks.

| Block | Shape |
|---|---|
| `params.filters` | Named filters the query allows, such as `stageIds`, `ownerIds` (with the value `me`), `tagIds`, `programmeIds`, `source`, `createdFrom`, `createdTo`, `status`, `q`. Unknown filters are rejected. |
| `params.sort` | A list of `{ field, direction }` from the fields the query allows. Each query has a default. |
| `page` | `{ limit, cursor }`. `limit` defaults to 50; the maximum is 200. |

The response's `meta.page`:

| Field | Meaning |
|---|---|
| `nextCursor` | Opaque. Absent on the last page. |
| `total` | Exact count, for business lists. Absent on logs (audit, events, run log), which return `hasMore` instead. |
| `asOf` | The time the data was read, shown as freshness (PRD HOME-03) |

Rules:

- Pages use keyset cursors on the sort fields plus the identifier. Offsets are not used, so pages stay stable while data changes.
- Filters in the address bar map one-to-one to `params.filters`, so a shared address opens the same view (DESIGN §5.4). Saved views store the same shape (DATABASE §5.2).
- `q` is free-text search, matched with trigram indexes on names and with contact lookups (DATABASE §7). It never searches message bodies in Phase 1.
- Every filter and sort field is backed by an index in DATABASE §7. A new filter needs its index first.
- Bulk actions take either explicit identifiers or the same filter block. The response always states the affected count first, through the `*.preview` query of that action (PRD LM-11).

---

## 7. Public API, version 1

Host: `PAGES_BASE_URL`. Every request needs `X-Site-Key` and an allowed `Origin` (§3.3). Responses carry CORS headers naming only that origin. Credentials are never allowed.

| Method and path | Purpose | Request | Response |
|---|---|---|---|
| `GET /api/public/v1/config` | What the embed needs: published forms for this site, brand colours and fonts, the fallback contact, the bot-check site key | — | Config; cached for 5 minutes |
| `GET /api/public/v1/forms/{formId}` | The published version of a form | — | Fields, show or hide rules, consent text and its version |
| `POST /api/public/v1/submissions` | Submit a lead, a form or a download request (PRD HL-01, A-01, A-04) | `formId`, `formVersion`, `submissionKey`, `answers`, `consent` choices, `tracking` (campaign parameters, landing path, referrer host, tracking consent, `eventKey`), `botToken`, timing and honeypot fields | `{ received: true }` once committed. A download request also gets a signed link by email. |
| `GET /api/public/v1/slots` | Open demo slots (PRD HL-01) | `programmeId`, `from`, `to` | Start time, duration, seats left as "available" or "few left". Never host names or meeting links. |
| `POST /api/public/v1/bookings` | Book a demo (PRD BK-02) | `slotId`, `submissionKey`, contact details and consent as in submissions, `botToken` | `{ booked: true, startsAt }`, or `slot_full` with alternative slots. The lead is saved even if the booking fails (PRD BK-03). |
| `POST /api/public/v1/events` | First-party tracking events: visit, form start (PRD LG-09) | `kind`, `eventKey`, landing path, campaign parameters, tracking consent | `204`. Never fails the page; errors are swallowed by the embed. |

Rules:

- **Recording consent.** PRD HL-01 lists "record consent". It is met inside submissions and bookings, with the form's consent text and version, and through the signed preferences link (§8). There is no free-standing consent endpoint, because it would let anyone record consent for any person.
- **Request a download.** A submission to a form whose purpose is `download`. The file is delivered by signed link (PRD LG-06).
- **Order of checks** (ARCHITECTURE §10.1): origin allow-list, rate limit, bot check, validation, action.
- **Bot check.** The Turnstile token is verified once on the server, with an idempotency key so a retry of the same submission does not fail on a used token. A failed check quarantines the submission instead of discarding it (PRD A-06).
- **Success means committed.** The response is sent only after the person, source, consent and submission are stored. Follow-up work runs as jobs (ARCHITECTURE §7.3).
- **What is returned.** Nothing about the person, not even whether they already existed. That would reveal who is in the database.
- **Versioning.** Additive changes only within `v1`. A breaking change means `v2`, with `v1` kept until every connected site has moved.

---

## 8. Signed-link API

Host: `PAGES_BASE_URL`. The page `/l/{token}` renders the right screen; its actions call these endpoints. Responses carry `Cache-Control: no-store`, `Referrer-Policy: no-referrer` and `X-Robots-Tag: noindex`.

| Method and path | Purpose | Link purpose |
|---|---|---|
| `GET /api/public/v1/links/{token}` | What this link is for, with only the data the page needs: the payment request's amount, reference, payee details and QR content; or the person's current channel preferences; or the download's name | Any |
| `POST /api/public/v1/links/{token}/paid` | "I have paid", with an optional note (PRD PAY-02) | `payment_request` |
| `POST /api/public/v1/links/{token}/proof-upload` | A one-time upload address for a proof file, then a second call to attach it | `payment_request` |
| `POST /api/public/v1/links/{token}/preferences` | Change channels and topics; withdraw consent (PRD CNS-02) | `preferences` |
| `GET /api/public/v1/links/{token}/download` | Redirect to a storage address valid for 5 minutes | `download` |

- An expired, revoked or used-up link returns `not_found` with the expiry wording, never what it was for.
- A link never authorises anything beyond its purpose and its record.
- Proof uploads never verify a payment (PRD PAY-02).
- Unsubscribe links in emails are `preferences` links with one-click withdrawal for that email's purpose (PRD CNS-01).
- Booking changes by guests are not in Phase 1 (PRD BK-06). The `booking_manage` link purpose in DATABASE §5.12 is reserved.

---

## 9. Webhooks

### 9.1 Intake rules

Every webhook route follows the same five steps (PRD §15, ARCHITECTURE §7.5):

1. **Verify** the signature over the raw request body, before parsing. A bad or missing signature returns `401` and nothing is stored.
2. **Store** the payload in `webhook_receipt` with the provider's event identifier (DATABASE §5.12).
3. **De-duplicate:** a known event identifier is stored as `duplicate` and acknowledged.
4. **Acknowledge** at once with `200`, so the provider does not time out.
5. **Process** the stored copy in a job, through actions.

If storing fails, the route returns `503`, so the provider retries. Meta retries a failed delivery for up to seven days, sends duplicates and does not keep order (checked 18 December 2026). Processing therefore never assumes order: each status update only moves a message forward.

### 9.2 Routes

| Route | Provider | Verification | Events used |
|---|---|---|---|
| `GET /api/webhooks/meta` | Meta | `hub.mode` is `subscribe` and `hub.verify_token` matches the stored verify token; the response body is `hub.challenge` | Subscription handshake |
| `POST /api/webhooks/meta` | Meta: WhatsApp, Instagram, lead ads | `X-Hub-Signature-256`: HMAC-SHA256 of the raw body with the Meta app secret, compared in constant time | WhatsApp: inbound messages, message statuses, template status changes, quality and tier changes (PRD A-63). Instagram: inbound messages. Lead ads: new lead identifiers. Routed by the payload's `object` field. |
| `POST /api/webhooks/resend` | Resend | Svix headers `svix-id`, `svix-timestamp`, `svix-signature` with the webhook signing secret; timestamps older than 5 minutes are refused | Delivered, delayed, bounced, complained, and received (inbound email). Bounces and complaints add a suppression entry (PRD §16). |

- One Meta route serves every Meta product, because they share the app and its secret.
- Each provider's secrets are stored in Vault and read per request. A rotated secret takes effect without a release.
- Inbound email arrives as an event with an identifier. The job fetches the content from Resend's API and stores it as a message.
- A lead-ads event carries an identifier only. The job fetches the lead from Meta's Graph API with the page token (PRD LM-01).
- Payment gateway webhooks arrive in Phase 2 (PRD A-25) and follow the same rules.

### 9.3 Matching to records

- Inbound messages match a person only by a verified identifier: the WhatsApp number, the Instagram sender identifier, or the sender email. Anything else goes to the unmatched queue (PRD INB-01).
- Status events match by the provider's message identifier (DATABASE §5.6). An unknown identifier is kept for reconciliation for 7 days, then dropped.

---

## 10. Worker and health

| Endpoint | Rule |
|---|---|
| `POST /api/worker/run` | Called by the database scheduler only when due jobs exist (ARCHITECTURE §11). Bearer secret. Claims a bounded batch, runs it within the function time limit, returns counts only. Safe to call twice at once: claiming uses row locks. |
| `GET /api/health` | Returns `200` with the version and `ok` when the application can reach the database. No details, no personal data. Used by the uptime monitor. The full picture is the system status screen (PRD SET-06). |

After an action commits a job due now, the application calls the worker itself after the response is sent, so people do not wait for the next minute.

---

## 11. Internal API catalogue

Every row is an action (A) or a query (Q) on the internal endpoints. Permission keys are illustrative of the seeded catalogue; the final list is generated from the action registry. Risk classes are from PRD CORE-02.

### 11.1 Home, search and account

| Name | Kind | Permission | Risk | Purpose |
|---|---|---|---|---|
| `home.overview` | Q | `home.read` | read | Role home: KPIs with definitions and freshness, action centre, approvals waiting, automation feed, health strip (PRD HOME-01 to HOME-03) |
| `search.global` | Q | `search.use` | read | Command palette: people, leads, pages, forms, templates and commands the caller may use |
| `notifications.list` | Q | personal | read | Notification centre |
| `notifications.markRead` | A | personal | routine_write | |
| `push.subscribe`, `push.unsubscribe` | A | personal | routine_write | Web Push registration |
| `views.list`, `views.save`, `views.delete` | Q, A | personal | routine_write | Saved views |
| `account.get`, `account.updatePreferences` | Q, A | personal | routine_write | Density, motion and notification choices. `account.get` is built: name, email and assurance level of the caller. |
| `account.sessions`, `account.endSession` | Q, A | personal | access | PRD ACC-04 |

### 11.2 People, leads and tasks

| Name | Kind | Permission | Risk | Purpose |
|---|---|---|---|---|
| `leads.list` | Q | `leads.read` | read | List with filters, saved views and counts |
| `leads.board` | Q | `leads.read` | read | Counts and first page per stage |
| `leads.todayQueue` | Q | `tasks.read` | read | Overdue, due today, new (PRD LM-05) |
| `people.get` | Q | `leads.read` | read | Person, lead, contacts, active automations, playbook |
| `people.timeline` | Q | `leads.read` | read | Paged timeline (PRD LM-08) |
| `people.create` | A | `leads.create` | routine_write | Manual entry |
| `people.update` | A | `leads.update` | routine_write | Including custom fields |
| `duplicates.list` | Q | `leads.merge` | read | |
| `duplicates.resolve` | A | `leads.merge` | routine_write | Merge, link or dismiss; history kept (PRD LM-03) |
| `leads.assign` | A | `leads.assign` | routine_write | One or many; bulk returns per-record results |
| `leads.changeStage` | A | `leads.update` | routine_write | With reason |
| `leads.close` | A | `leads.update` | routine_write | Won or lost, with reason |
| `leads.setNextAction` | A | `leads.update` | routine_write | |
| `leads.tag` | A | `leads.update` | routine_write | One or many |
| `leads.bulkPreview` | Q | the bulk action's permission | read | Affected count before any bulk action (PRD LM-11) |
| `calls.logOutcome` | A | `calls.log` | routine_write | One-tap outcome, note and next step (PRD LM-07) |
| `notes.add` | A | `notes.write` | routine_write | |
| `tasks.list` | Q | `tasks.read` | read | |
| `tasks.create`, `tasks.complete`, `tasks.reassign` | A | `tasks.write` | routine_write | |
| `automations.pauseForPerson`, `automations.resumeForPerson` | A | `automations.pausePerson` | routine_write | PRD CORE-08 |
| `playbooks.list`, `playbooks.save`, `playbooks.approve` | Q, A | `playbooks.manage` | routine_write | PRD LM-12 |
| `people.erase` | A | `people.erase` | access | Anonymise a person (DATABASE §10.5). Always needs approval. |

### 11.3 Inbox, templates and snippets

| Name | Kind | Permission | Risk | Purpose |
|---|---|---|---|---|
| `inbox.list` | Q | `inbox.read` | read | Conversations, including the unmatched queue for `inbox.unmatched` |
| `inbox.thread` | Q | `inbox.read` | read | Messages, paged newest first |
| `inbox.composerState` | Q | `inbox.read` | read | What can be sent now on each channel and why not otherwise (PRD INB-04) |
| `messages.preview` | Q | `messages.send` | read | The send preview: what, to whom, channel, time, cost class (PRD §12). Returns a preview identifier. |
| `messages.send` | A | `messages.send` | external_send | Needs the preview identifier. Goes through the outbound gateway; may return `blocked_recorded`. |
| `inbox.addNote` | A | `inbox.read` | routine_write | Internal note |
| `inbox.assign`, `inbox.close`, `inbox.reopen`, `inbox.markRead` | A | `inbox.manage` | routine_write | |
| `inbox.linkPerson` | A | `inbox.unmatched` | routine_write | Link an unmatched conversation to a person by explicit choice (PRD INB-01) |
| `templates.list`, `templates.get` | Q | `templates.read` | read | |
| `templates.saveDraft` | A | `templates.manage` | routine_write | |
| `templates.submit` | A | `templates.manage` | publish | Submit a WhatsApp template to Meta (PRD TPL-02) |
| `templates.sendTest` | A | `templates.manage` | external_send | To designated test contacts only (PRD AUT-05) |
| `snippets.list`, `snippets.save`, `snippets.delete` | Q, A | `inbox.read` | routine_write | |

### 11.4 Automation and control

| Name | Kind | Permission | Risk | Purpose |
|---|---|---|---|---|
| `automations.list`, `automations.get` | Q | `automations.read` | read | Library, with level, owner, last run |
| `automations.saveVersion` | A | `automations.manage` | routine_write | Sequence or rule definition (PRD AUT-02, AUT-03) |
| `automations.setStatus` | A | `automations.manage` | routine_write | Off, test, on, paused |
| `automations.setLevel` | A | `automations.manage` | access | Capped by class (PRD §1.3) |
| `automations.enrol` | A | `automations.enrol` | external_send | Start a sequence for selected people; larger lists need approval (PRD AUT-04, A-70) |
| `scheduledSends.create` | A | `messages.send` | external_send | One-off scheduled send (PRD AUT-04) |
| `scheduled.list` | Q | `automations.read` | read | Everything due to go out (PRD AUT-06) |
| `scheduled.cancel`, `scheduled.reschedule` | A | `automations.manage` | routine_write | |
| `runs.list`, `runs.get` | Q | `automations.read` | read | Run log (PRD CORE-08) |
| `runs.stop` | A | `automations.manage` | routine_write | |
| `sandbox.sentMessages` | Q | `automations.read` | read | Messages recorded instead of sent (PRD §4A.7) |
| `killSwitches.set` | A | `killswitch.use` | access | Messaging, automations; reason required (PRD CORE-10) |
| `approvals.list`, `approvals.get` | Q | approver or requester | read | |
| `approvals.decide` | A | approver | money, publish or access, as the request | Approve or reject with a note; runs the stored action on approval (ARCHITECTURE §5.5) |

### 11.5 Booking

| Name | Kind | Permission | Risk | Purpose |
|---|---|---|---|---|
| `slots.list` | Q | `bookings.read` | read | |
| `slots.save`, `slots.cancel` | A | `slots.manage` | routine_write | Changes never erase bookings (PRD BK-01) |
| `bookings.list` | Q | `bookings.read` | read | |
| `bookings.create` | A | `bookings.manage` | routine_write | Staff booking for a person |
| `bookings.cancel`, `bookings.reschedule` | A | `bookings.manage` | routine_write | Seat released; notification is separate from booking state (PRD BK-04) |
| `bookings.recordAttendance` | A | `bookings.attendance` | routine_write | Attended, no-show, rescheduled (PRD BK-05) |

### 11.6 Marketing and website

| Name | Kind | Permission | Risk | Purpose |
|---|---|---|---|---|
| `campaigns.list`, `campaigns.save` | Q, A | `campaigns.manage` | routine_write | |
| `links.create` | A | `campaigns.manage` | routine_write | Tracked link and QR (PRD LG-05) |
| `forms.list`, `forms.get` | Q | `forms.read` | read | |
| `forms.saveDraft` | A | `forms.manage` | routine_write | |
| `forms.publish`, `forms.unpublish` | A | `forms.publish` | publish | Locks the version (DATABASE §6.3) |
| `pages.list`, `pages.get`, `pages.preview` | Q | `pages.read` | read | Preview is a signed, time-limited address on the pages host; drafts are never public (PRD LG-04) |
| `pages.saveRevision` | A | `pages.manage` | routine_write | |
| `pages.publish`, `pages.schedule`, `pages.unpublish`, `pages.restore` | A | `pages.publish` | publish | Brand check runs first (PRD A-61) |
| `leadMagnets.save` | A | `forms.manage` | routine_write | |
| `sites.list`, `sites.save`, `sites.disable` | Q, A | `sites.manage` | access | Allow-list and key (PRD WEB-01) |
| `tracking.status` | Q | `tracking.read` | read | Pixel, Conversions API and GA4 state |
| `publishHistory.list` | Q | `pages.read` | read | From the audit log (DATABASE §5.8) |

### 11.7 Payments

| Name | Kind | Permission | Risk | Purpose |
|---|---|---|---|---|
| `paymentRequests.create` | A | `payment_requests.create` | external_send | Creates the request, reference, QR and link; sends the link (PRD A-17) |
| `paymentRequests.list`, `paymentRequests.get` | Q | `payment_requests.read` | read | Sales see status only (PRD PAY-04) |
| `paymentRequests.cancel`, `paymentRequests.resend` | A | `payment_requests.create` | routine_write, external_send | |
| `payments.verificationQueue` | Q | `payments.read` | read | Proof awaiting verification (PRD HOME-01) |
| `payments.verify` | A | `payments.verify` | money | Amount, date, channel, receiving account, bank reference (PRD PAY-03). Triggers A-20. |
| `payments.correct` | A | `payments.verify` | money | Reason required; audited |
| `payments.list` | Q | `payments.read` | read | |
| `payments.revealReference` | Q | `payments.restricted.read` | read | Second factor; every reveal audited (DATABASE §10.4) |
| `receipts.resend` | A | `payments.read` | external_send | |

### 11.8 Settings, people and system

| Name | Kind | Permission | Risk | Purpose |
|---|---|---|---|---|
| `settings.get`, `settings.history` | Q | `settings.read` | read | By key, with versions (PRD SET-05) |
| `settings.update` | A | depends on key | routine_write or access | Validated per key; payee needs `payments.manage`; brand derives and checks the accent (DESIGN §4.8) |
| `staff.list` | Q | `staff.read` | read | |
| `staff.invite` | A | `staff.manage` | access | One or a sheet (PRD SETUP-04) |
| `staff.setRoles`, `staff.deactivate`, `staff.endSessions` | A | `staff.manage` | access | Alerts owners (PRD A-66) |
| `staff.setAvailability` | A | `staff.availability` | routine_write | |
| `roles.list`, `roles.save` | Q, A | `roles.manage` | access | |
| `connections.list`, `connections.get` | Q | `connections.read` | read | Status from real checks (PRD SET-01) |
| `connections.saveCredentials` | A | `connections.manage` | access | Write-only; stored in Vault; never returned (PRD SET-04) |
| `connections.test`, `connections.disconnect` | A | `connections.manage` | access | |
| `system.status` | Q | `system.read` | read | Queue depth, failures, webhooks, volumes, storage, image transformation count (PRD SET-06) |
| `system.about` | Q | any staff | read | Version and release notes (PRD SET-11) |
| `supportAccess.request`, `supportAccess.revoke` | A | `staff.manage` | access | Time-limited, approved, audited (PRD PROV-05) |
| `audit.list` | Q | `audit.read` | read | |
| `recommendations.list` | Q | `settings.read` | read | Rule-based hints (PRD SET-03) |
| `setup.status`, `setup.updateStep`, `setup.runTest`, `setup.goLive` | Q, A | `setup.manage` | routine_write, access | PRD SETUP-01 to SETUP-07 |
| `packs.preview`, `packs.load`, `packs.export` | Q, A | `packs.manage` | access | Preview before load; export without personal data (PRD SET-10) |
| `demo.reset` | A | `packs.manage` | access | Demo deployments only (PRD PACK-05) |
| `programmes.list`, `programmes.save` | Q, A | `catalogue.manage` | routine_write | |
| `pipeline.saveStages`, `customFields.save`, `tags.save` | A | `settings.manage` | routine_write | |
| `reports.funnel`, `reports.sources`, `reports.counsellors`, `reports.responseTime`, `reports.demos`, `reports.cash`, `reports.ga4` | Q | `reports.read` or `reports.totals` | read | Each states definition, period and freshness. Totals-only roles get aggregates, never rows (PRD §13). |
| `exports.create` | A | `exports.create` | access | Large exports need approval; the file is delivered by a short-lived link (PRD §16) |

### 11.9 Imports and files

| Name | Kind | Permission | Risk | Purpose |
|---|---|---|---|---|
| `files.createUploadLink` | A | depends on purpose | routine_write | A one-time storage upload address, valid 10 minutes, for a stated purpose and size limit |
| `files.downloadLink` | Q | the record's read permission | read | A storage address valid for 5 minutes |
| `imports.list`, `imports.get`, `imports.rows` | Q | `imports.read` | read | History, progress, row results (PRD IMP-15) |
| `imports.create` | A | `imports.<type>` | routine_write | Record type, file, data source and contact basis (PRD IMP-08) |
| `imports.setMapping` | A | `imports.<type>` | routine_write | Columns, values, defaults, duplicate rule |
| `imports.dryRun` | A | `imports.<type>` | routine_write | Writes row results only (PRD IMP-05) |
| `imports.confirm` | A | `imports.<type>` | routine_write or access | Overwriting or large imports need approval (PRD IMP-14) |
| `imports.undo` | A | `imports.<type>` | access | Shows its effect first (PRD IMP-12) |
| `mappings.list`, `mappings.save` | Q, A | `imports.read` | routine_write | |

### 11.10 Live signals

Not an HTTP endpoint. After a commit, the database broadcasts on Supabase Realtime private channels (ARCHITECTURE §6.5, AD-3).

| Channel | Signal | Who may join |
|---|---|---|
| `record:{type}:{id}` | `{ type, id, op }` | Anyone whose read policy covers that record |
| `list:{name}` | `{ name, op }` for inbox, approvals, action centre, scheduled view | Anyone with that list's read permission |
| `user:{staffId}` | `{ kind: "notification" }` | That staff member |
| `presence:conversation:{id}` | Who is viewing or replying (PRD INB-02) | As the conversation |

Signals carry identifiers only. The browser refetches through the query endpoint.

---

## 12. External services

### 12.1 Calls the application makes

All calls run on the server, inside connectors (ARCHITECTURE §12). Credentials come from Vault or deployment variables and never reach the browser.

| Service | Calls | Authentication | Idempotency | Used by |
|---|---|---|---|---|
| Supabase Auth | Session validation; ending a user's sessions; second-factor status | Session token; secret key for administration | — | Every request; staff actions |
| Supabase Storage | Signed upload and download addresses; image transformation addresses (ARCHITECTURE AD-8) | Secret key | — | Files, images |
| Resend | Send email; read a received email; domain status for health checks | API key from Vault | `Idempotency-Key` header **[VERIFY]** | Outbound gateway, inbound jobs, connection checks |
| WhatsApp Cloud API (Meta Graph) | Send a message or template; list templates and their status; download inbound media; phone number quality | System user token from Vault | None. Our own message record and job key prevent a second call. | Outbound gateway, inbound jobs, checks |
| Instagram messaging (Meta Graph) | Send a reply inside the permitted window | Page token from Vault | None, as above | Outbound gateway |
| Meta lead ads (Graph) | Fetch a lead by identifier | Page token from Vault | Lead identifier is unique | Lead-ads job |
| Meta Conversions API | Send lead, booking and payment events with the shared event key | Dataset token from Vault | Meta de-duplicates by event key (PRD A-05) | Tracking jobs |
| Google Analytics Data API | Run reports for visits, users and conversions | Service account credential from Vault, added to the property **[VERIFY]** | — (read only) | `reports.ga4`, with results cached for 1 hour |
| Cloudflare Turnstile | Verify a token | Secret key | `idempotency_key` per submission | Public API |
| Web Push services | Deliver a notification | VAPID keys | — | Notification jobs |
| Sentry | Errors and traces, personal data stripped | DSN | — | Server and browser |

- The Meta Graph API version is pinned per release in the connector and raised deliberately.
- Every Meta and Google credential is the business's own (PRD PROV-04). The product holds no shared account.

### 12.2 Fault tolerance

| Rule | Detail |
|---|---|
| Timeouts | 10 seconds for sends and fetches, 5 seconds for verification and health checks **[DECISION API-2]** |
| Result classes | Success; retryable (network error, timeout before sending, 408, 429, 5xx); permanent (other 4xx); uncertain (the request may have reached the provider and no answer came back) |
| Retries | Jobs retry retryable failures with back-off and jitter: about 1, 5, 30 minutes, then 2 and 6 hours, then the job is dead and shown in the action centre (PRD A-64) **[DECISION API-2]**. A provider's `Retry-After` is honoured. |
| Uncertain sends | Not retried blindly. Marked `uncertain` for a person to reconcile, unless the provider supports idempotency keys, in which case the same key is retried (PRD CORE-07). |
| Circuit breaker | After 5 consecutive failures on one connection, its status becomes `needs_attention`, its jobs wait, owners are alerted, and one probe runs every 5 minutes until it succeeds **[DECISION API-2]**. Other connections carry on (PRD §3, principle 9). |
| Rate limits from providers | A 429 slows that connection's jobs; it never drops them |
| Token expiry | Checked daily; owners are warned before expiry (PRD A-63) |
| Capture never depends on a provider | A lead is stored whether or not email, WhatsApp or tracking work. Their jobs follow afterwards. |
| Sandbox | Outside production every connector is the sandbox, which records instead of sending (ARCHITECTURE §14.1) |

---

## 13. Rate limiting

The limiter in ARCHITECTURE §10.1 (AD-7) applies to every surface in this document.

| Surface | Keyed by | Starting limit |
|---|---|---|
| `POST /submissions` | Network address; site key | 10 a minute; 300 a minute |
| `POST /bookings` | Network address | 10 a minute |
| `GET /slots`, `GET /config`, `GET /forms/*` | Network address | 120 a minute |
| `POST /events` | Network address | 120 a minute |
| Signed-link endpoints | Link token | 60 a minute |
| Sign-in | Network address | 10 in 15 minutes, counted before any organisation is known (DATABASE DB-7) |
| Internal actions | Staff member | 120 a minute |
| Exports and bulk actions | Staff member | 10 an hour |
| Webhooks, after the signature check | Provider | 600 a minute |
| Worker | Shared secret | 60 a minute |

- A refused request gets `429`, `rate_limited`, `Retry-After` and `retryAfterSeconds`.
- Internal queries are not limited in Phase 1: they are already scoped to one signed-in user. Exports count against the exports limit.
- Limits are settings with history; public limits cannot be switched off.
- Counsellor record views are counted and alerted, not blocked (PRD §13).

---

## 14. Environment variables

Deployment variables, from ARCHITECTURE §14.3. Provider credentials are not environment variables: they are entered in the panel and stored in Vault (ARCHITECTURE §14.2).

| Variable | Used for | Browser |
|---|---|---|
| `APP_ENV` | `development`, `test`, `preview`, `demo` or `production` | No |
| `APP_BASE_URL` | Admin host; the expected `Origin` for internal calls | No |
| `PAGES_BASE_URL` | Pages host; the public API and signed links | No |
| `DATABASE_URL` | Application connection | No |
| `DATABASE_MIGRATION_URL` | Migrations only; held by CI and the local machine | No |
| `NEXT_PUBLIC_SUPABASE_URL` | Sign-in, second factor and live signals in the browser | Yes |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | The same; this key alone grants nothing, because tables are not exposed (ARCHITECTURE AD-2) | Yes |
| `SUPABASE_SECRET_KEY` | Storage addresses and sign-in administration on the server | No |
| `WORKER_SECRET` | Authenticates the scheduler's calls | No |
| `FIELD_ENCRYPTION_KEYS` | Encrypts restricted fields; several keys for rotation | No |
| `LOOKUP_HASH_KEY` | Keyed hashes for suppression, network addresses and uniqueness (DATABASE §10.3) | No |
| `OUTBOUND_ALLOWLIST` | Internal recipients allowed in preview | No |
| `TURNSTILE_SITE_KEY` | Bot check widget | Yes, through `/config` |
| `TURNSTILE_SECRET_KEY` | Bot check verification | No |
| `VAPID_PUBLIC_KEY` | Push subscription | Yes |
| `VAPID_PRIVATE_KEY` | Push delivery | No |
| `SENTRY_DSN` | Error tracking | Yes |

Held in Vault, entered by an owner in the panel: Resend API key and webhook signing secret; Meta app secret, webhook verify token, system user token, page tokens and dataset token; GA4 service account credential.

Held only in CI (GitHub environment secrets): the Vercel token and project identifiers, `DATABASE_MIGRATION_URL`, and the Sentry release token.

Rules:

- Only the variables marked "Yes" reach the browser. The build fails if any other variable's name or value appears in the browser bundle.
- Every variable is validated at start-up; a missing or malformed one stops the application (ARCHITECTURE §14.3).
- `LOOKUP_HASH_KEY` was added to ARCHITECTURE §14.3 together with this document.

---

## 15. Data privacy and failure handling

### 15.1 Privacy

| Rule | Applies to |
|---|---|
| No personal data in any address or query string. Signed links carry a random token only. | All surfaces (PRD CORE-12) |
| No personal data in logs, events, job payloads or error reports. Message bodies, form answers and contacts are never logged. | All (PRD INB-07) |
| Responses are projected by role. Restricted fields appear only through an audited reveal. | Internal API (DATABASE §10) |
| Public responses say nothing about whether a person exists. | Public API |
| Conversions API events carry no contact details unless the business's privacy policy allows it and an owner approves; if approved, Meta requires them hashed. Without tracking consent nothing is sent. | Meta (PRD LG-08) |
| GA4 is read as aggregates only. | Google |
| Internal and signed-link responses are `no-store`. | Caching |
| Exports are permissioned, audited and, above a size, approved. Their files expire. | Exports (PRD §16) |
| Webhook payloads are kept 30 days, then emptied. | DATABASE §12 |

### 15.2 Failure handling by surface

| Situation | Behaviour |
|---|---|
| Public submission while the database is down | `503 unavailable` with the fallback contact. The embed keeps what was typed, shows an honest message and the fallback link, and never shows success (PRD §17). |
| Bot check provider down | The submission is stored as quarantined for review, not lost (PRD A-06) |
| Booking for a full slot | `slot_full` with alternatives; the lead is kept (PRD BK-03) |
| Tracking call fails | Ignored by the visitor's page; retried by a job; never affects the lead (PRD LG-08) |
| Webhook storage fails | `503`, so the provider retries |
| Webhook processing fails | The receipt is marked failed; the job retries; repeated failure appears in the action centre |
| Provider down | Its connection shows `needs_attention`; jobs wait; other channels continue; staff see the manual alternative (PRD §18) |
| A send is blocked | Stored with the reason; the response is `blocked_recorded`; the interface shows why and what to do (PRD §18) |
| Approval expires | The requester is notified; nothing runs (PRD CORE-05) |
| Report data unavailable | The query returns the last good data with its time, never zero (PRD HOME-02) |
| Browser loses connection | Drafts stay in the browser; the retry reuses the same idempotency key (ARCHITECTURE §6.2) |
| Unexpected error | `500` with a reference; full detail goes to error tracking, without personal data |

---

## 16. Decisions

| ID | Status | Decision | Recommendation |
|---|---|---|---|---|
| API-1 | Approved 18 Dec 2026 | Request size and list limits in §5.5 and §6 | Approve as starting values; tune from real use |
| API-2 | Approved 18 Dec 2026 | Provider timeouts, retry schedule and circuit breaker in §12.2 | Approve as starting values; each is a setting |
| API-3 | Approved 18 Dec 2026 | The public API lives on the pages host, not the admin host | Approve. The staff cookie can never travel with a website's request. |
| API-4 | Approved 18 Dec 2026 | Internal queries use `POST` with a JSON body, like actions | Approve. One request-forgery rule for both, and filters too complex for a query string fit naturally. |
| API-5 | Approved 18 Dec 2026 | No free-standing public consent endpoint; consent is recorded with submissions, bookings and the preferences link | Approve. It prevents recording consent for someone else. |

Later interfaces, each designed in its phase: content API (Phase 2, PRD HL-04), payment gateway webhooks (Phase 2), outbound notifications (Phase 3, PRD HL-05), Admin API and MCP endpoint generated from the action registry (Phase 3–4, PRD HL-06).
