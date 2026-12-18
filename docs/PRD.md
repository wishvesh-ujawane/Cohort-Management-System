# Cohort Management System — Product Requirements Document

*Working name. A headless business operating platform for cohort-based training and placement institutes. First business profile: Apexoria Learning.*

| | |
|---|---|
| **Version** | 3.2 (3.2 recorded the requester's approval of D-2, D-3, D-4, D-17, D-20 and D-22; 3.1 moved this file to the product repository and separated the first business's profile; 3.0 made the product reusable and headless, §4A; 2.2 added learner resources, §9.19; 2.1 added setup and data import, §9.18) |
| **Status** | Proposed. Items marked **[DECISION]** or **[GATE]** need approval before the affected work starts. Approved decisions are marked in §22.3. |
| **Scope** | One codebase. One private deployment per business. Each business is configured, not coded. Built first for India (INR, Asia/Kolkata). |
| **First business** | Apexoria Learning. Its profile and its private business pack are kept in its own repository, not here. |
| **Where this file lives** | The product repository, `Cohort-Management-System`. No business's confidential material belongs in this repository. |
| **Relation to other docs** | This file is the source of truth for the product. Each business has its own profile document, kept with that business. A business's own policies always outrank this PRD for that business. |

**Labels used:** **[CONFIRMED]** = decided by the requester. **[ASSUMPTION]** = my working assumption, correct me if wrong. **[DECISION D-n]** = needs your approval (listed in §22). **[GATE]** = blocked by an external approval or account (Meta, legal, provider).

**Generic body:** this document describes the product for any institute. Default labels (counsellor, batch, programme) and default timings come from the first profile and are settings.

**Confidentiality note:** no business's confidential material (names of owners or staff, compensation, profit split, approval thresholds, sales scripts, message templates, prices) is reproduced here or stored in the product repository. It is loaded into that business's own deployment as its private business pack (§4A.4) and must never be hard-coded or shipped to another business.

---

## 1. Vision, problem and value proposition

### 1.1 Problem

Cohort-based training and placement institutes sell and deliver live courses in batches. A typical institute, Apexoria Learning included, runs on a web form, spreadsheets, personal WhatsApp, a meeting tool, shared drives, bank/UPI apps and people's memory. About thirty recurring routines (first response, follow-up cadences, demo reminders, payment confirmation, onboarding, session reminders, attendance, at-risk outreach, surveys, certificates, alumni check-ins, reconciliation, incentive and audit checks) depend on someone remembering to do them on time. The institute's website usually has no CRM, inbox or database behind it.

The result: slow or missed follow-ups, no reliable attribution from ad to enrolment to cash, manual double entry, and owners spending their limited hours on administration instead of teaching and selling.

The off-the-shelf alternatives are generic CRMs that know nothing about batches, attendance, fees and placements, or large suites that cannot be shaped to one institute's process.

### 1.2 Vision: run by exception

The platform runs the routine business by itself and brings people in only for judgement. The admin opens one panel and sees three things:

1. **What the system did** (every automated action, with the reason).
2. **What needs a decision** (one approval inbox).
3. **What is broken or at risk** (one action centre for people, money and systems).

Everything a person can do in the panel is also available, with the same permissions, to automations and later to an AI assistant or an external LLM client through MCP.

### 1.3 What "autonomous" means here

Every automation has an **autonomy level**. The admin chooses the level per automation; some classes are capped.

| Level | Name | Behaviour |
|---|---|---|
| L0 | Record | System only stores what a person did. |
| L1 | Assist | System prepares a draft, suggestion or task. A person acts. |
| L2 | Approve | System prepares the exact action and waits for a one-tap approval. |
| L3 | Auto | System acts inside guardrails, logs it, and reports exceptions. |

**Always capped at L2 (a person approves):** money leaving the business, refunds, discounts beyond policy, price or catalogue changes, publishing public claims or testimonials, bulk marketing sends, legal documents, access and role changes, employment or contractor decisions, and anything the business's approval policy reserves for a group such as all owners. **[DECISION D-1]** confirms the default level for each automation class.

### 1.4 What stays human

Discovery calls and demos, teaching, mentoring and mock interviews, exceptions and disputes, owner-level decisions, and final verification of money until a gateway or bank matching is approved.

### 1.5 Outcomes

- Every inquiry is acknowledged in minutes and followed up on schedule without anyone remembering to do it.
- One timeline per person from first ad click to alumni referral.
- Cash, enrolment and attribution reconcile from the same records.
- Owners and instructors spend their hours on calls and classes, and manage the rest from the approval inbox.
- A different institute, with its own website, brand and process, runs on the same product through configuration alone.
- The business can be operated from the panel, from a phone, or by an approved AI client, under one permission model.

---

## 2. Target users

| User | What they need from the platform |
|---|---|
| Admin / owner | Whole-business view, approvals, configuration, system health. Runs the business from the panel. |
| Sales lead | Team pipeline, assignment, SLA breaches, coaching data, channel health. |
| Counsellor (contractor, mostly on a phone) | Today's queue, one-tap call and WhatsApp, scripts, outcomes, next steps. |
| Marketing / content | Sources, forms, landing pages, templates, website content, campaign results. |
| Finance lead | Payment verification, receipts, reconciliation, expenses, payouts, statutory reminders. |
| Implementer (the product owner, for each new business) | Stands up a deployment, loads a business pack, connects the website and channels, imports data, hands over. Has no standing access afterwards. |
| Instructor / operations | Batches, sessions, attendance, at-risk students, certificates. |
| Prospects, students, alumni | Not users. They meet the platform only through public pages and signed links (forms, booking, payment request, onboarding, survey, certificate verification, preferences). |

Internal users only **[CONFIRMED]**. A learner or alumni application is a separate future product.

---

## 3. Product principles

1. **One person, one record.** A single person record with one timeline across marketing, sales, delivery, finance and alumni. No per-module copies.
2. **Recipes before builders.** Ship the business's known routines as ready-made automations that can be switched on and tuned. Free-form flow building comes after.
3. **One action layer.** Every operation is a defined, permission-checked, audited action. The screen, the automation engine, the AI assistant and MCP all call the same actions. Nothing has a private back door.
4. **Explain and undo.** Every automated action shows why it happened and offers stop, undo or correct where the action is reversible.
5. **Truthful status.** Scheduled, sent, delivered, read, paid and settled are different states. Never show success that has not been confirmed by the system that owns it.
6. **Guardrails are product features.** Consent, quiet hours, frequency caps, spend caps, approval rules and brand rules are enforced by the system, not by training.
7. **Configuration, not code, for business rules.** Prices, thresholds, cadences, caps and compensation rules are settings with history. The first profile's own documents contradict each other on several values (D-11).
8. **Phone-first for sales, desktop-first for administration.**
9. **Independent release of gated integrations.** A missing Meta approval must not block unrelated features.
10. **No over-building.** One deployment per business. No shared multi-tenant service, marketplace or microservices until paying customers require them.
11. **Generic core, business in configuration.** Nothing in the code names a business, a course, a currency, a stage or a script. Whatever differs between institutes is a setting or part of a business pack.
12. **Headless.** The product depends on no particular website. Any site connects through a public API, an embed script and hosted pages.
13. **One implementation per integration, behind a narrow interface.** A second provider for email, messaging, payments or meetings is added only when a customer needs it.

---

## 4. Scope and release plan

Phases are priority order, not dates. Each later phase needs its own approved acceptance criteria before build.

| Phase | Theme | Included | Not included |
|---|---|---|---|
| **0. Foundation** | Safe, reusable base | New product repository; database and environments; staff sign-in and roles; organisation, labels and module settings; business-pack loader with a starter pack and a demo pack; sandbox connectors that record messages instead of sending; audit log, action layer, job engine, notification and approval primitives; provisioning script; monitoring. | Any business feature. |
| **1. MVP: Marketing and sales** **[CONFIRMED]** | Capture to payment | Headless capture for any website (public API, embed script, hosted pages); first-time setup wizard and import centre for existing business data; lead capture, people, pipeline, queue, tasks; shared inbox (email, WhatsApp, Instagram as approved); templates; sequences and rules (form-based); demo booking; conditional forms; landing pages; GA4 report and Meta Pixel plus Conversions API; payment requests and manual payment verification; command centre, action centre, approvals; integration health; owner daily digest. The partner demo (§4A.7) is a milestone inside this phase. | Gateway, invoices, operations suite, HR, AI, MCP, visual flow canvas, telephony. |
| **2. Enrolment to alumni, and finance** | Deliver and collect | Programmes, batches, sessions, enrolment and onboarding, attendance, at-risk care, surveys, certificates, learner resources with branded documents, approval and tracked sharing (§9.19), alumni and referrals; receipts and invoices, instalments and dues, reconciliation with statement import, expenses, monthly close, owner distribution statement (optional module), commission ledger; content API for websites; payment gateway **[GATE]**. | Learner portal, full accounting ledger, statutory filing. |
| **3. Automation Studio and AI assist** | Self-running | Drag-and-drop flow canvas on the same engine, scheduled and record-triggered flows, placement tracking, events and webinars, ad-spend and cost reporting, telephony integration **[GATE]**; AI drafts and summaries with human send; read-only MCP. | Autonomous AI actions, arbitrary code or SQL in flows. |
| **4. People and autonomous AI** | Full operating system | Staff and contractor records, document vault, performance scorecards, payout statements; AI assistant acting through approvals; MCP write tools; provider selection. | Automatic bank payouts, statutory filings, unsupervised consequential AI actions. |

**[DECISION D-10]:** v1 placed AI and MCP entirely in the last phase. Because the action layer makes read-only MCP and AI drafting cheap once Phase 1 exists, this version pulls *assistive* AI and *read-only* MCP into Phase 3 and leaves *acting* AI and MCP writes in Phase 4. Confirm or keep everything in Phase 4.

---

## 4A. Product model: headless, configurable, one deployment per business

### 4A.1 Deployment model **[CONFIRMED]**

- One codebase. Each business gets its own private deployment: its own database, storage, hosting, domain, integration accounts and secrets. No data is shared between businesses.
- The data model is ready for a shared service later: every business record carries an organisation identifier and row security includes it. Not built now: switching between organisations, subscription billing, shared-service operations.
- Every deployment runs a tagged release of the same code. There are no per-customer forks. A customer-specific need is met by configuration or a business pack; otherwise it becomes a product feature for everyone or is declined.

### 4A.2 Where the differences between businesses live

| Layer | Holds | Changed by |
|---|---|---|
| Settings | Organisation profile, hours, holidays, stages, deadlines, caps, custom fields, templates, automation levels, brand kit, approval policies, modules on or off | The admin, in the panel |
| Business pack | A bundle of settings that can be exported and loaded: labels, stages, role presets, catalogue, templates, automation defaults, document templates, playbooks, rules | The implementer, in the setup wizard |
| Regional profile | Country, currency, time zone, number and date formats, tax labels, compliance rules (permitted hours, consent, do-not-disturb) | Chosen at setup. India is the only profile built. |
| Connectors | Which provider serves email, messaging, payments, meetings, telephony, AI and the website | The admin connects accounts. A new provider needs a product release. |
| Code | New modules, connectors and block types | Product releases only |

### 4A.3 What a business can change without code

- **Labels:** counsellor or advisor, batch or cohort, programme or course, demo or trial class.
- **Modules on or off:** for example placement tracking, commission ledger, owner distribution, learner resources.
- **Sales:** pipeline stages, lead fields, custom fields, score signals, response deadlines, assignment rules.
- **Roles:** preset roles can be renamed; custom roles are built from the same permission sets.
- **Approval policies:** one approver, a role, any N of a group, or everyone in a group, with thresholds by amount.
- **Fees:** one-time, start amount then balance, instalments; discounts and their approval limits.
- **Commission plans:** flat, tiered, period reset, tax deduction rate.
- **Owner distribution:** optional; shares and reserve.
- **Delivery:** completion criteria, at-risk rules, survey forms, certificate and document templates.
- **Brand:** brand kit for everything public and learner-facing; logo and accent colour for the admin.
- **Automations:** the catalogue in §8 ships generic; timing, templates and levels are set per business.
- **Calendar:** hours, holidays and quiet hours, within the regional profile's limits.
- **Brand rules:** the list of banned wording and names.

### 4A.4 Business packs

- **PACK-01** A pack is data, not code. It is versioned and validated on load. Loading shows a preview of what will be created and never overwrites existing settings without confirmation.
- **PACK-02** Shipped with the product: a **starter pack** for a training and placement institute (neutral stages, roles, automations and generic templates) and a **demo pack** (a clearly fictional institute with sample leads, batches, students and conversations).
- **PACK-03** Each customer's own pack (their templates, scripts, prices and rules) is private. It lives only in their deployment and their own storage, never in the product repository. Apexoria's pack is the first.
- **PACK-04** A running deployment can export its settings as a pack, without personal data, to copy a set-up or move it between environments.
- **PACK-05** The demo pack can be reset in one action, and all sending in a demo deployment goes to the sandbox connectors.

### 4A.5 Headless: how a website connects

- **HL-01 Public API**, versioned and documented: submit a form or lead, list open demo slots, book, request a download, record consent, send a tracking event. Each website has its own key, an allow-list of origins and rate limits.
- **HL-02 Embed script:** one snippet adds forms, the booking widget and source and campaign capture to any website, whatever it is built with. It takes its colours and fonts from the host page or from the brand kit.
- **HL-03 Hosted pages:** landing pages, booking, payment request, preferences, learner resource pages, surveys and certificate verification are served by the deployment on the business's own subdomain, with the brand kit applied.
- **HL-04 Content API** (Phase 2): read-only published programmes, batches and seats, consented testimonials and FAQs for the website to display, with a change notification, so the site and the admin never disagree.
- **HL-05 Outbound notifications** (Phase 3): signed events such as lead created, enrolment and payment verified, sent to systems the owner has listed.
- **HL-06 Admin API:** the action layer, exposed for integrations and MCP in later phases with per-user or per-key scopes.
- **HL-07 Git-based site connector** (optional): for a website whose content is a file in a Git repository, edits go through save, preview, review and deploy. The first business's existing website editor is the first case.
- **HL-08 No website needed:** an institute without a site can run on hosted pages alone.

### 4A.6 Provisioning, upgrades and support

- **PROV-01** Standing up a new business is a documented, scripted sequence: create the database and hosting projects, set secrets, run migrations, create the first owner, load a pack, set the domain, run the setup test. Target: under a day of the implementer's time, excluding external approvals **[ASSUMPTION]**.
- **PROV-02** Releases are versioned with change notes and forward-safe database migrations. Each deployment shows its version. Every release is tested against the starter and demo packs.
- **PROV-03** Admin branding per deployment: product name shown, logo, accent colour, sender names and domain are settings.
- **PROV-04** Each business connects its own WhatsApp number, Meta app, email domain, payment account and meeting account. Each therefore needs its own Meta approvals **[GATE]** (D-30).
- **PROV-05** The implementer has no standing access to a customer's data. Support access is time-limited, approved by the customer's owner and audited.
- **PROV-06** On exit a customer gets a full export, and deletion on request.
- **PROV-07** A setup guide, an admin guide and a guide per connector ship with the product.
- **PROV-08** Each deployment needs its own paid hosting and database plans. That cost is the floor for pricing (D-29).

### 4A.7 Partner demo milestone

A demo deployment on the demo pack that shows, on fictional data and without any external approval:

1. A lead captured from a sample website through the embed script and from a hosted landing page.
2. Assignment, acknowledgement and follow-up, with the messages visible in a sent-messages viewer instead of being delivered.
3. The counsellor's phone view: queue, call outcome, next step.
4. Demo booking, payment request, verification, receipt.
5. The approval inbox, action centre, automation feed and daily digest.
6. Import of a sample lead sheet.
7. Switching to a second fictional institute (different name, brand, labels, stages and automations) to show that a new business is configuration, not code.

Real email can be connected for the demo; WhatsApp, Instagram and Meta lead forms are simulated.

---

## 5. Module map

| # | Module | Purpose | Main capabilities | Phase |
|---|---|---|---|---|
| 1 | **Home (Command Centre)** | Run the business by exception | KPIs, action centre, approval inbox, automation feed, system status strip | 1 |
| 2 | **Inbox** | All conversations in one place | Email, WhatsApp, Instagram threads; assignment; unmatched queue; composer with templates | 1 |
| 3 | **Leads** (Lead Management) | Work every inquiry | People, lead list, pipeline board, queue, tasks, duplicates, imports, timeline | 1 |
| 4 | **Lead Generation** | Create demand and capture it | Sources and campaigns, UTM builder, forms, landing pages, lead magnets, tracking | 1 |
| 5 | **Sales** | Convert | Demo slots and bookings, payment requests, enrolment conversion, playbooks, team performance | 1 |
| 6 | **Automation** (Lead Automation and beyond) | Make routines run themselves | Automation library (recipes), sequences and rules, templates, scheduled items, run log; flow canvas later | 1, canvas 3 |
| 7 | **Operations** | Deliver cohorts | Programmes, batches, sessions, roster, onboarding, attendance, at-risk, surveys, certificates | 2 |
| 8 | **Community** | Keep graduates close | Alumni, placement tracker, referrals, testimonials and reviews, events, job digest | 2–3 |
| 9 | **Finance** | Know and collect the money | Payments, receipts and invoices, dues, reconciliation, expenses, monthly close, distribution statement, incentives | payments 1, rest 2 |
| 10 | **People** (HR) | Manage the team | Staff and contractors, availability, documents vault, performance, payout statements | availability 1, rest 4 |
| 11 | **Website and content** | Connect and feed any website | Site keys and embed script, hosted pages, brand checks, publish history; content collections and content API; optional Git-based site connector | 1, content API 2 |
| 12 | **Reports** | Understand performance | Funnel, source, counsellor, batch, cash, placement; scheduled review packs | 1 basic, grows |
| 13 | **AI Suite** | Choose and control AI | Providers and models, assistants, budgets, data policy, usage log, MCP access | 3–4 |
| 14 | **Settings** | Configure and secure | Organisation, users and roles, apps and connection status, channels, business rules, custom fields, notifications, security, audit log, system status, setup wizard, import centre and data tools, recommendations | 1 |
| 15 | **Resources** (shown under Operations) | One consistent way to create, brand, approve and share learner documents | Brand kit, document templates, resource library, editor, AI drafting and editing with reference library and memory, approval, sharing to one, many or a batch, tracking | 2 (AI part per D-25) |

**Cross-cutting services** that every module uses: approvals, tasks and SLAs, staff notifications, global search and command palette, files, audit, policies and guardrails, public signed links.

---

## 6. Core journeys

1. **Inquiry to first contact.** A prospect submits a form at night. The system creates or updates the person, records consent and source, assigns a counsellor, sends an acknowledgement at the next permitted time, and puts a first-contact task with a deadline in the counsellor's queue. If the deadline passes, the sales lead is alerted.
2. **Working the queue on a phone.** The counsellor opens Today, taps a lead, sees the timeline and script, taps Call, then taps one outcome. The next step (follow-up sequence, demo invite or payment request) is suggested and starts with one tap.
3. **One conversation view.** A reply arrives on WhatsApp, a later one by email. Both appear on the same person. The composer shows what can be sent now on each channel and why.
4. **Demo without coordination.** The prospect picks a slot on a public page. Capacity is enforced, confirmation and reminders go out, attendance is marked, and the course-specific follow-up starts.
5. **Campaign in an afternoon.** Marketing builds a landing page from approved blocks, attaches a conditional form, previews, publishes with permission, and later reads visits, leads and enrolments by campaign.
6. **Yes to enrolled.** The counsellor taps Send payment request. The prospect receives a page with a QR and reference. Finance verifies the credit (or the gateway or statement match does it later), and the receipt, welcome and onboarding start automatically.
7. **Cohort that runs itself** (Phase 2). Sessions are scheduled once. Reminders, attendance import, absentee messages, at-risk outreach, surveys and completion checks run on their own; instructors see only the exceptions.
8. **Month-end without spreadsheets** (Phase 2). The system reconciles payments, drafts the month's statement, incentive ledger and audit checks, and asks for approvals.
9. **Graduate to advocate** (Phase 2–3). Completion triggers certificate, alumni status, review and referral requests, and scheduled check-ins.
10. **Morning briefing.** The admin receives a daily digest: yesterday's numbers, approvals waiting, exceptions, cash collected, system health.
11. **Managing by conversation** (Phase 3–4). The admin asks an approved AI client for today's overdue leads or to pause a sequence. The client can only do what the admin's role allows, and risky actions wait in the approval inbox.
12. **Day one: bring the business in.** The admin follows the setup wizard, invites the team, loads the do-not-contact list, then uploads the existing lead sheet. The system maps columns, shows what will be created, updated or rejected, and imports silently: owners, stages, notes and original dates are kept, and nobody receives a message. The admin then chooses which imported leads, if any, should enter a follow-up sequence.
13. **Notes that write and send themselves** (Phase 2). After a session the instructor types a few points. The system drafts the session notes in the business's template, using the syllabus, earlier approved notes and the saved writing rules. The instructor types "shorten the second section and add five practice questions", accepts the proposed changes, and submits. The track owner approves the branded preview, and every active student in the batch receives a personal link by email and WhatsApp.
14. **A second institute in a day.** The implementer runs the provisioning script, loads the starter pack, sets the institute's name, brand, labels, stages and fee structure, pastes the embed snippet into the institute's own website, connects email, and imports its lead sheet. No code changes. The institute's WhatsApp and Meta connections follow as their approvals arrive.

---

## 7. Autonomy engine (cross-cutting requirements)

These are the mechanisms that make the catalogue in §8 possible. They are built once in Phase 0–1 and reused by every module.

- **CORE-01 Events.** Every meaningful change (lead created, message received, booking made, payment verified, stage changed, job failed) is recorded as a business event with actor, time and reference. Automations subscribe to events; nothing polls screens.
- **CORE-02 Action layer.** Each operation has a name, validated input, required permission, risk class and audit entry. Risk classes: read, routine write, external send, money, publish, access. Risk class decides whether approval is needed and the maximum autonomy level.
- **CORE-03 Automation library.** Each catalogue item is a ready-made recipe with: on/off, autonomy level, timing, template, audience filter, owner, last run and result. Recipes and later canvas flows are stored in the same format, so nothing built in Phase 1 is thrown away in Phase 3.
- **CORE-04 Guardrails** applied before every outbound action: consent and opt-out, permitted hours, per-person frequency cap, channel eligibility (template approval, messaging window), duplicate suppression, daily volume and spend caps, brand rules (§9.11 WEB-05). A blocked action records the reason and is never reported as sent.
- **CORE-05 Approval inbox.** One place for everything waiting on a person. Each item shows exactly what will happen, the reason, the requester, the expiry and one-tap approve or reject with a note. Supports a single approver, a role, any N of a group, and everyone in a group (for example all owners). Approvals can be done from a phone. Expired approvals do nothing and say so.
- **CORE-06 Tasks and SLAs.** Tasks have owner, due time, linked record and outcome. SLA timers (first response, payment confirmation, follow-up, grievance reply) create escalations. Tasks close automatically when the linked condition is met.
- **CORE-07 Scheduling and jobs.** All delayed and scheduled work is stored durably with due time, attempts and result. Retries use back-off; repeated failure moves the job to a failed queue visible in the action centre. Duplicate events and retries never produce duplicate messages, tasks or payments. Uncertain outcomes are marked for reconciliation, not re-sent blindly.
- **CORE-08 Run log.** Every automation run shows trigger, steps, decisions, guardrail results, outcome and cost. Any run can be stopped. A person on a lead or student record sees which automations are active for that person and can pause them.
- **CORE-09 Staff notifications.** In-app notification centre, email and browser or phone push. Each user chooses channels within limits set by the admin. Critical alerts cannot be muted by the people responsible for them.
- **CORE-10 Kill switches.** One switch pauses all outbound messaging; one pauses all automations; one disables AI and MCP. Each records who used it and why.
- **CORE-11 Business calendar.** Working days, holidays, business hours and staff availability drive assignment, SLAs, quiet hours and session scheduling.
- **CORE-12 Public signed links.** Prospect-facing and student-facing pages open through expiring, single-purpose signed links with no personal data in the address. Used for booking, payment request, onboarding form, survey, certificate verification and communication preferences.

---

## 8. Automation catalogue

Default levels are proposals (**D-1**). "Level" is the default; the cap follows §1.3. Timings are initial settings taken from the business SOPs and are editable.

### 8.1 Capture and lead generation

| ID | Trigger | The system does | Level | Phase |
|---|---|---|---|---|
| A-01 | Any form, Meta lead, inbound WhatsApp, Instagram or email, booking | Creates or updates the person, flags duplicates, stores consent, source, campaign and form version | L3 | 1 |
| A-02 | New lead | Assigns by round-robin among available counsellors, respects re-engagement ownership, creates a first-contact task with a 1-hour working-time deadline | L3 | 1 |
| A-03 | New lead with consent | Sends acknowledgement by email and approved WhatsApp template; outside permitted hours it waits for the next window | L3 | 1 **[GATE]** WhatsApp |
| A-04 | Brochure or notes request | Delivers the asset by signed link, tags interest, starts the matching sequence | L3 | 1 |
| A-05 | Lead, booking or enrolment durably saved, and tracking consent given | Sends matching browser and server conversion events with a shared event ID | L3 | 1 |
| A-06 | Suspicious submission | Quarantines it (honeypot, timing, challenge, rate) for review instead of deleting | L3 | 1 |
| A-07 | Daily | Imports ad spend, computes cost per lead and per enrolment by campaign, alerts when cost passes the set limit | L3 alert | 3 |
| A-08 | Scheduled time on a page or offer | Publishes or unpublishes a landing page, expires an offer banner | L2 first time, then L3 | 1 |

### 8.2 Nurture and sales

| ID | Trigger | The system does | Level | Phase |
|---|---|---|---|---|
| A-10 | No reply after first contact | Follow-up sequence on day 1, 3 and 7; stops on reply, opt-out, booking or stage change | L3 | 1 |
| A-11 | Lead silent for 14 and 30 days | Re-engagement message, then moves to Nurture with a reason | L3 | 1 |
| A-12 | First-response or follow-up deadline missed | Alerts the sales lead; proposes reassignment | alert L3, reassign L2 | 1 |
| A-13 | Demo booked | Confirmation with calendar file, reminders one day and two hours before, attendance prompt to host, no-show recovery message, course-specific follow-up within 24 hours | L3 | 1 |
| A-14 | Call scheduled | Reminder to both sides two hours before; drafts the recap for the counsellor to send | reminder L3, recap L1 | 1 |
| A-15 | Intent signals (ready-to-enrol choice, pricing interest, reply keywords, demo attended) | Updates a rule-based score and raises a hot-lead alert | L3 | 1 |
| A-16 | Open lead with no next action | Creates a task; after a set idle period proposes closing as Lost with reason | task L3, close L2 | 1 |
| A-17 | Counsellor taps Send payment request | Creates a payment request with amount, unique reference and QR; sends the page link; reminds after 24 hours | L3 after the tap | 1 |
| A-18 | Batch full | Adds to waitlist and notifies when a seat frees | L3 | 2 |
| A-19 | Purchased-list import | Flags do-not-disturb, builds a dial queue, caps attempts, allows messaging only after recorded permission | L1 | 3 **[GATE]** legal sign-off |

### 8.3 Enrolment, payment and onboarding

| ID | Trigger | The system does | Level | Phase |
|---|---|---|---|---|
| A-20 | Payment verified | Marks the payment, issues the receipt, sends confirmation and welcome, notifies the counsellor, starts onboarding | L3 after verification | 1 receipt note, 2 full |
| A-21 | Enrolment created | Sends the enrolment form and terms acceptance, creates the student record, sends welcome, onboarding kit, calendar invites and group invite link, tracks the checklist and chases missing items | L3 | 2 |
| A-22 | Balance schedule | Reminds before, on and after the due date; proposes pausing access when overdue past the set point | remind L3, pause L2 | 2 |
| A-23 | Full balance paid | Locks counsellor attribution, adds a line to the incentive ledger, checks referral eligibility | L3 | 2 |
| A-24 | Bank or UPI statement uploaded | Matches credits to payment requests by reference and amount; unmatched items go to a queue | match L2, then L3 for exact matches | 2 |
| A-25 | Gateway event | Verifies signature, amount and reference, then marks paid | L3 | 2 **[GATE]** |
| A-26 | Refund or transfer request | Checks the written policy, routes to the right approver, updates seat, ledger and messages | L2 | 2 |

### 8.4 Delivery

| ID | Trigger | The system does | Level | Phase |
|---|---|---|---|---|
| A-30 | 14 and 7 days before batch start | Creates the pre-batch checklist as tasks; warns on roster above cap or missing links and content | L3 | 2 |
| A-31 | Session day | Sends each student a reminder; gives the instructor ready-to-post text for the batch group | L3 | 2 |
| A-32 | Session ended | Imports attendance from the meeting platform, marks present or absent, messages absentees with the notes link | L3 | 2 **[GATE]** meeting plan |
| A-33 | At-risk rule met (consecutive absences or attendance below threshold) | Sends a check-in within 48 hours, creates a call task at 72 hours, final check after a week | L3 | 2 |
| A-34 | Notes or lab not shared within 24 hours | Nudges the session lead | L3 | 2 |
| A-35 | Mid-batch and end of batch | Sends the survey, reminds, computes the score, creates a follow-up task for low scores, sends the results digest within 48 hours of close | L3 | 2 |
| A-36 | Batch end | Evaluates completion criteria and proposes certificates; on approval generates and sends them with a verification link | L2 | 2 |
| A-37 | Graduation from an entry course | Sends the upgrade offer with its expiry | L3 | 2 |
| A-38 | A configured capacity limit is reached (monthly cash, concurrent students or concurrent batches) | Alerts the owners and proposes the intake pause | L2 | 2 |
| A-39 | Holiday or instructor leave overlaps a session | Flags the conflict and proposes a new date | L2 | 2 |
| A-71 | Session ended, or instructor submits an outline | Drafts the session notes pack in the brand template from the syllabus, the instructor's points and the reference library; sends it to the track owner for review | L2 | 2 (AI part per D-25) |
| A-72 | Resource approved for an audience | Sends each recipient a personal link by email and WhatsApp; gives the instructor ready-to-post text for the batch group; records who received which version | L3 after approval | 2 |
| A-73 | Programme resource plan reaches week N for a batch | Queues that week's resources for the batch; the first run of a plan needs approval, later runs can be automatic | L2, then L3 | 2 |
| A-74 | New approved version of a shared resource; or a student withdraws or is paused | Points existing links to the latest version and optionally notifies recipients; stops the links of students who no longer have access | L3 | 2 |
| A-75 | Resource unopened after a set number of days | Reminds the student; reports low open rates to the instructor | L3 | 2 |

### 8.5 Alumni, community and placement

| ID | Trigger | The system does | Level | Phase |
|---|---|---|---|---|
| A-40 | Certificate issued | Sets alumni status, sends alumni group invite, review request, referral ask, and a testimonial request with consent capture | L3 | 2 |
| A-41 | 3, 6 and 12 months after graduation; placement cadence days | Sends check-ins, records outcomes, flags alumni stuck beyond the set period, creates coaching tasks | L3 | 3 |
| A-42 | Referred student becomes eligible | Creates a referral payout approval inside the promised time | L2 | 2 |
| A-43 | Weekly | Sends the curated job digest to consenting alumni | L2 | 3 |
| A-44 | Event or webinar created | Registration page, reminders, attendance, follow-up sequence | L3 | 3 |
| A-45 | Consent withdrawn for a testimonial or story | Unpublishes it and creates a removal task with the promised deadline | L3 | 2 |

### 8.6 Finance and people

| ID | Trigger | The system does | Level | Phase |
|---|---|---|---|---|
| A-50 | Month end | Runs the close checklist, drafts the profit and loss summary and, where that module is on, the owner distribution statement by the agreed day | L2 | 2 |
| A-51 | Expense above the configured threshold | Requests approval under the business's approval policy before it can be marked approved | L2 | 2 |
| A-52 | Month end | Calculates each counsellor's incentive from the configured ladder and tax deduction, compares with the counsellor's invoice, prepares the payout statement | L2 | 2 |
| A-53 | Monthly | Audit checks: enrolments without a matched credit, attribution disputes, student contact details matching staff | L3 alert | 2 |
| A-54 | Calendar | Reminders for tax, renewal and subscription dates; alerts when messaging, email or AI spend passes its budget | L3 | 2 |
| A-55 | Staff member marked unavailable or deactivated | Skips them in rotation; on exit revokes access and proposes reassignment of their open leads | skip L3, reassign L2 | 1 |
| A-56 | Daily and weekly | Counsellor scorecard and weekly review pack; alerts when activity falls into the warning bands | L3 | 1 basic, 3 full |

### 8.7 Website and system

| ID | Trigger | The system does | Level | Phase |
|---|---|---|---|---|
| A-60 | Batch dates or seats change in Operations | Proposes the matching website content change for approval | L2 | 2 |
| A-61 | Any public content saved | Checks brand rules (no guarantee claims, no internal names, only verified statistics); blocks or asks for owner override | L3 block | 1 |
| A-62 | Scheduled | Synthetic test of each public form and booking page; alerts on failure | L3 | 1 |
| A-63 | Continuous | Checks every integration, warns before tokens expire, alerts on webhook failures, WhatsApp quality or tier changes and template status changes | L3 | 1 |
| A-64 | Job failure | Retries, then moves to the failed queue and action centre | L3 | 1 |
| A-65 | Daily | Owner digest by email (and WhatsApp when approved): numbers, approvals, exceptions, cash, health | L3 | 1 |
| A-66 | Security event (new device, role change, bulk export, repeated failed sign-ins) | Alerts owners | L3 | 1 |
| A-67 | Scheduled | Verifies backups, storage and usage thresholds; runs retention and anonymisation jobs; tracks data-request deadlines | L3, deletion L2 | 1–2 |
| A-68 | Weekly and monthly | Builds the business review pack (funnel, sources, counsellors, batches, cash) | L3 | 2 |
| A-69 | Import finished | Data-quality report (missing or invalid contact details, duplicates, no owner, no next action) and clean-up tasks for the owners | L3 | 1 |
| A-70 | Admin selects imported leads for outreach | Starts a re-engagement sequence only for people with a valid basis to be contacted, in small daily batches | L2 | 1 |

---

## 9. Functional requirements

Phase 1 requirements are specified for build. Later phases are at capability level and need detailed acceptance before implementation.

### 9.1 Access and administration (Phase 0–1)

- **ACC-01** Staff sign in through Supabase Auth with Google sign-in **[CONFIRMED]**. Invitation only; no public registration.
- **ACC-02** Roles, record scope and sensitive-field rules are enforced on the server for every read and write. Database row-level security is on for every table, default deny, and includes the organisation identifier.
- **ACC-03** Multi-factor sign-in is required for owners, finance and anyone who can publish, export or change integrations.
- **ACC-04** Users can see and end their own sessions; owners can end anyone's. Deactivation takes effect immediately.
- **ACC-05** An append-only audit log records who did what, to which record, when, from which interface (screen, automation, AI, MCP), with before and after values for sensitive fields. No secrets in the log.
- **ACC-06** Two owners minimum, with a documented recovery path.

### 9.2 People, leads and pipeline (Phase 1)

- **LM-01** Capture from any connected website (public API or embed script), download gates, landing-page forms, Meta lead forms **[GATE]**, inbound messages, bookings, manual entry and CSV import. Where a business already captures leads somewhere else, that path keeps running until the new one is verified (§20).
- **LM-02** Store name, phone, email, city, current role, course interest, preferred batch, intent, source, campaign, form version, consent evidence, owner, stage, score and next action. Fields from the current sheet that the business still uses are carried over; extra fields are added through simple custom fields, not code.
- **LM-03** Normalise Indian phone numbers and emails. Flag likely duplicates; never merge silently. An authorised user can link or merge with full history kept.
- **LM-04** Configurable ordered stages. Starting set: New, Contacted, Qualified, Demo or Call, Payment Pending, Enrolled, Nurture, Lost. Each change records actor, time and reason. Payment state is tracked separately from stage.
- **LM-05** Views: list with saved filters, pipeline board with drag between stages, and a personal queue ordered by overdue, due today and new. Counsellors see their own records; the sales lead sees the team.
- **LM-06** Manual and round-robin assignment among active, available counsellors. Re-engaged leads keep their original owner. Assignment history and a single attributed counsellor are stored.
- **LM-07** One-tap call from a phone, then one-tap outcome (connected, no answer, call back, not interested, do-not-contact) with optional note and next step. Manual logging only in Phase 1.
- **LM-08** One timeline per person: messages, calls, notes, tasks, bookings, stage changes, consent changes, automation runs and permitted payment status.
- **LM-09** Rule-based score from configurable signals. No AI scoring in Phase 1.
- **LM-10** Bulk import of leads and their history through the import centre (§9.18). Imports require a stated source and basis for contact.
- **LM-11** Bulk actions (assign, tag, start sequence, close) show the affected count first and are limited by role.
- **LM-12** Playbook panel on the lead: the approved script, objection answers and course pitches for the lead's stage and interest, read-only for counsellors.

### 9.3 Demo booking (Phase 1)

- **BK-01** Sales lead creates slots with date, time, duration, capacity, host, cutoff and meeting link. Slot changes never erase existing bookings.
- **BK-02** Public page shows available slots. A booking is confirmed only after the lead and the seat are durably saved. Capacity is enforced under simultaneous requests; no overbooking.
- **BK-03** If the slot fills or saving fails, the visitor's details are kept and another slot is offered. A lead that was saved stays saved even if booking fails.
- **BK-04** Staff can cancel or reschedule; the seat is released and the attendee is notified. Notification failure is shown separately from booking state.
- **BK-05** Attendance outcome (attended, no-show, rescheduled) is recorded and drives A-13.
- **BK-06** Guest self-service changes and calendar sync are not in Phase 1.

### 9.4 Inbox and channels (Phase 1)

- **INB-01** One inbox with channel labels, assignment, unread state, search, filters and internal notes. Unknown senders go to an unmatched queue and are linked only by a verified identifier or an explicit staff action.
- **INB-02** Live updates without refresh. A second person opening the same conversation sees who else is viewing or replying.
- **INB-03** Email: send from the verified business domain through Resend **[CONFIRMED]**. Inbound email uses a separate receiving address or subdomain so the existing mailbox and mail routing are untouched until a cutover is approved (**D-6**).
- **INB-04** WhatsApp Cloud API **[GATE]**: receive, reply inside the customer-service window, send approved templates outside it. The composer shows the window state and blocks what is not allowed. Recommended: connect the existing business number through coexistence so the phone app keeps working (**D-5**).
- **INB-05** Instagram messaging **[GATE]**: receive and reply within the permitted window. No unsolicited outreach.
- **INB-06** Message states shown exactly as the provider reports them: queued, accepted, sent, delivered, read, failed, with provider error text. Accepted is not delivered.
- **INB-07** Quick replies and snippets; attachments stored privately; message content never written to logs.
- **INB-08** SMS is not in scope. Batch WhatsApp groups stay manual because group automation requires an account status the business does not have; the system prepares ready-to-post text instead.

### 9.5 Templates and consent (Phase 1)

- **TPL-01** Draft, preview, version and test email and WhatsApp templates with a fixed list of merge fields. Missing data blocks the send; it never sends a blank.
- **TPL-02** WhatsApp templates show category (utility or marketing), Meta approval state and estimated cost class. A local draft is not an approved template.
- **TPL-03** The existing template sets from the sales SOP (acknowledgement, follow-ups, call, payment, post-demo, re-engagement, referral, alumni) are loaded as starting templates for review.
- **CNS-01** Consent or other approved basis is stored per person, per channel and per purpose, with source, wording version and time. Withdrawal is as easy as a reply of STOP or one click, takes effect immediately and cancels scheduled sends.
- **CNS-02** Preference page by signed link: choose channels and topics.
- **CNS-03** Do-not-contact and do-not-disturb flags are permanent until the person reverses them and are honoured by every channel and every automation.
- **CNS-04** Promotional sends and call tasks run only inside permitted hours; default 10:00–21:00 IST, editable only by an owner.

### 9.6 Automation (Phase 1: recipes, sequences and rules)

- **AUT-01** Automation library per CORE-03 with the Phase 1 recipes from §8 preloaded but off until reviewed.
- **AUT-02** Sequence editor (form-based): trigger, audience filter, up to a set number of steps, each with delay, channel, template and stop conditions.
- **AUT-03** Rule editor (form-based): when an event happens and conditions match, then assign, tag, create task, change stage, notify staff or start a sequence.
- **AUT-04** One-off scheduled send of an approved template to one person or a small filtered list with count preview. Larger lists need approval.
- **AUT-05** Test mode against designated test contacts. Preview and development environments can only message an allow-list of internal recipients.
- **AUT-06** Scheduled view: everything due to go out, by person and by time, with cancel and reschedule. Run log per CORE-08.
- **AUT-07** Protection against loops, repeat triggering on the same record and conflicting sequences for the same person.

### 9.7 Lead generation: forms, landing pages and tracking (Phase 1)

- **LG-01** Form builder with approved field types and simple show or hide rules. Validation runs on the server against the published version; hidden or tampered fields cannot bypass it. Each form has consent text with a version.
- **LG-02** Landing pages from an approved block set (hero, text, image, benefits, curriculum, instructor, testimonials, FAQ, pricing, lead form, demo booking, call-to-action). Draft, mobile and desktop preview, publish, unpublish, schedule, duplicate and restore earlier versions.
- **LG-03** Each published page has its own title, description, canonical address and social preview present in the first response from the server, a stable address on the business's own domain, and a sitemap entry when marked indexable. Paid-only pages can be marked not indexable. Hosted pages are rendered on the server.
- **LG-04** Publishing needs the publisher permission and passes the brand check (A-61). Drafts are never publicly reachable.
- **LG-05** Sources and campaigns: a campaign record, a link builder for tracking parameters, QR codes for offline material, and first-touch and last-touch source kept on the person.
- **LG-06** Lead magnets: gated downloads deliver by signed link and record the request as a lead event.
- **LG-07** GA4 report inside the panel for visits, users and conversions with date range and data freshness. How analytics scripts load on a business's own website, and under what consent, is that business's decision, recorded in its profile.
- **LG-08** On hosted pages the Meta Pixel loads only after consent; on a business's own website the embed script passes that site's consent state. The product sends server-side Conversions API events for durably accepted leads, bookings and enrolments, deduplicated with the browser event. No contact details are sent to Meta unless the business's privacy policy allows it and an owner approves. A tracking failure never blocks or falsifies capture.
- **LG-09** First-party funnel report (visit, form start, lead, contacted, demo, payment, enrolled) by campaign and source, kept separate from GA4 numbers and labelled as such.

### 9.8 Sales: payment requests and manual payments (Phase 1)

- **PAY-01** A payment request has person, purpose, amount in INR, unique reference, expiry and status. Its public page shows the payee details of the approved legal entity, a QR carrying amount and reference, and bank transfer details. Payee details are maintained only by finance.
- **PAY-02** The prospect can mark "I have paid" and attach proof. Proof never verifies a payment by itself.
- **PAY-03** Finance verifies against the bank or UPI record and enters amount, date, channel and bank reference. Corrections need a reason and are audited. Part payments are separate records.
- **PAY-04** Sales sees status only (requested, proof received, verified, part paid). Bank details and references are hidden from sales roles.
- **PAY-05** Verification triggers A-20. Outstanding balance is shown only when an agreed price has been recorded for that person.

### 9.9 Command centre, action centre and reports (Phase 1)

- **HOME-01** Role-specific home. Admin: KPIs, approvals, action centre, automation feed, health strip. Counsellor: Today queue. Finance: verification queue.
- **HOME-02** Action centre lists overdue follow-ups, unassigned leads, unanswered conversations, upcoming demos, proof awaiting verification, failed jobs and connections needing attention. Each item links to its record and clears when resolved. It never shows a false zero when data is unavailable.
- **HOME-03** KPI definitions and date range are visible next to each number.
- **REP-01** Reports: funnel, source and campaign, counsellor activity and conversion, response-time, demo attendance, cash collected. Export is permissioned and audited.

### 9.10 Settings (Phase 1)

- **SET-01** Apps page: every integration with status (connected, disconnected, needs attention, unknown), last successful check, last event, what breaks if it is down, reconnect and test buttons. Status is based on a real check, never on saved credentials alone.
- **SET-02** First-time setup wizard (§9.18) and a guide for each integration, with plain-language steps and what the admin must do outside the panel.
- **SET-03** Recommendations: rule-based hints from system state (for example, a template rejected, a token expiring, no backup owner, a sequence with high opt-outs). Not AI in Phase 1.
- **SET-04** Secrets are entered once, stored on the server, never shown again in full, and can be rotated.
- **SET-05** Business rules: stages, SLAs, hours, holidays, caps, cadences, score signals, brand rules. Each change is versioned.
- **SET-06** System status page: job queue depth, failed jobs, webhook health, message and email volumes against limits, storage, last backup, current incidents.
- **SET-07** Data tools: import centre (§9.18), export, retention settings, data requests.
- **SET-08** Custom outgoing mail server is later; Resend is the Phase 1 provider.
- **SET-09** Organisation settings: name, regional profile, labels, modules on or off, admin logo and accent colour (§4A.3).
- **SET-10** Business packs: load with preview, export without personal data, and a record of what each load changed (§4A.4).
- **SET-11** About: product version, release notes, and support-access requests with their approvals.

### 9.11 Website and content (Phase 1; content API in Phase 2)

- **WEB-01** Site connections: each website gets a key, an allow-list of origins and the embed snippet (§4A.5). A status check shows whether the site is sending data and when it last did.
- **WEB-02** Hosted pages run on the business's own subdomain with the brand kit applied; the panel guides the domain set-up and shows its status.
- **WEB-07** Content collections (Phase 2): programmes, batches and seats, consented testimonials, FAQs, public team profiles, legal pages and media, each with draft, review and publish. Published content is available to the website through the content API.
- **WEB-03** Operational and personal data never goes into any Git repository.
- **WEB-04** Publish history with who, what and a link to the change; one-click request to revert.
- **WEB-05** Brand rules checked on every public text: guarantee wording, unverified statistics, and names not approved for public use. Rules are a list the business maintains, not AI.
- **WEB-06** Git-based site connector (optional): for a website whose content is a file in a Git repository, edits go through save, preview, review and deploy. Only configured content paths can be written, content is validated before it is committed, and access uses the product's roles. The first business's existing website editor is the first case (**D-14**).

### 9.12 Operations (Phase 2)

- Programmes and offerings with price history; changes covered by the business's approval policy go through it.
- Batches with track, dates, slot, cap, instructors, meeting link, status; session schedule generated from a pattern and the business calendar.
- Enrolment converts a lead into a student without losing sales history; multiple enrolments per person; batch transfer with reason and policy check; waitlist.
- Onboarding checklist per student; enrolment form and terms acceptance by signed link with stored acceptance evidence.
- Attendance by import from the meeting platform or manual marking; excused absence; notes catch-up.
- At-risk rules and outreach; lab and capstone submission tracking; completion criteria per programme.
- Surveys built on the form engine; score calculation; results view per batch.
- Certificates from a template with a public verification page; issue is always approved by the track owner.
- No session recording features, in line with the business's no-recordings policy.

### 9.13 Community and placement (Phase 2–3)

- Alumni records with tier, contact preferences and consented outcomes.
- Placement tracker: applications, interviews, offers, hire date, role, pay band (optional and consented), time to hire; stuck-alumni view.
- Referral tracking by named referrer or code; eligibility rules; payout approvals.
- Testimonials and stories with explicit consent, withdrawal handling and a publish queue to the website.
- Review requests; events and webinars with registration, reminders, attendance and follow-up.
- Job digest: staff curate, system sends to consenting alumni.

### 9.14 Finance (Phase 2)

- Receipts and invoices as documents under the approved legal entity, with numbering, tax lines as advised by the accountant, and part payments. Accountant review is required before first use.
- Fee plans: start amount, balance, instalments and due dates per enrolment; dues view; reminders; overdue handling by approval.
- Statement import and matching; reconciliation queue; refunds and transfers by policy.
- Expenses with category, proof and approval route; recurring subscriptions.
- Monthly close checklist; cash collected, refunds, fees, expenses and net shown separately and labelled cash-based unless an accounting policy says otherwise.
- Owner distribution statement and reserve (optional module), calculated from the configured rules and released only on approval. The platform records distributions; it never moves money.
- Counsellor incentive ledger from locked attributions and the configured ladder; payout statement with tax deduction; dispute flag.
- Payment gateway (first connector: Razorpay payment links) only after approval under the business's policy **[GATE]**: signed events, amount and reference checks, duplicates, part payments, refunds, settlement reconciliation.

### 9.15 Automation Studio (Phase 3)

- Canvas to build flows by drag and drop on the same engine as the recipes.
- Triggers: record created, updated or archived on allowed objects; schedule; inbound message; form submitted; button on a record; approval decided.
- Steps: condition and branch, wait (duration, until a date, until an event), create or update a record, create task, send email or WhatsApp template, assign, notify staff, request approval, start or stop another flow. Deleting is limited to archive.
- Only listed objects and fields are available. Finance and people fields are excluded unless an owner grants them. No scripts, no raw SQL, no outbound calls to arbitrary addresses.
- Draft and active versions, validation before activation, simulation on test records, run history, pause and stop, limits on depth, repeats and volume.

### 9.16 People (Phase 4; availability and deactivation in Phase 1)

- Profiles for owners, contractors and employees with engagement type; owners are not treated as salaried staff unless the business sets that.
- Availability and leave feeding assignment and scheduling.
- Document vault with categories, expiry reminders, restricted access and access log.
- Performance scorecards from configurable measures (calls, responses, demos, conversions, attributed cash) with definitions, period and manager notes. No automated employment decisions.
- Payout statements for contractors (retainer, incentive, tax deduction) matched to their invoices. Statutory payroll for employees is a separate scope that needs accountant input before any build.
- Onboarding and offboarding checklists including access grant and revoke.

### 9.17 AI Suite and MCP (Phase 3–4)

- Owner chooses providers and models, enters keys, sets budgets, data-sharing rules and which features are on. Provider can be changed without rebuilding features.
- Phase 3 assistive features: draft a reply, summarise a timeline, suggest next action, classify an inbound message, draft a template or page section, answer questions about business data the user is allowed to see. A person always sends or publishes.
- Phase 4 acting features: the assistant can run actions from the action layer under the user's own permissions; anything above routine write goes to the approval inbox with the exact proposed action.
- Inbound messages, documents and web content are treated as untrusted text and can never grant permissions or trigger tools by themselves.
- Personal data sent to a provider is minimised and disclosed in the privacy policy. Finance, people and document-vault data are excluded by default.
- MCP: a remote endpoint with per-user sign-in and consent, scoped tools generated from the action layer, read-only first, revocable per client, rate-limited, fully audited, with a kill switch. Compatibility with Claude Cowork and other clients is verified client by client, not assumed.

### 9.18 First-time setup and data import (Phase 1; more record types in later phases)

The business already has leads, students, payments and working documents in sheets and files. The platform must take these in safely on day one and keep accepting bulk uploads afterwards.

**Setup wizard**

- **SETUP-01** A guided launch checklist that can be left and resumed. Each step shows done, skipped or blocked with the reason, and says what must be done outside the panel. Order:
  1. Organisation: name, logo, regional profile, business pack, labels, modules, business hours, holidays.
  2. Owners and security: second owner, second-factor sign-in.
  3. Team: invite people, set roles and availability.
  4. Sales rules: stages, response deadlines, score signals.
  5. Catalogue: programmes, prices, batch slots.
  6. Channels: email domain, WhatsApp, Instagram, Meta lead forms (each can be skipped while its approval is pending).
  7. Do-not-contact list.
  8. Existing data: leads and history first, other record types after.
  9. Templates and playbooks.
  10. Payment details (finance only).
  11. Automations: review each recipe and choose its level.
  12. Test run.
  13. Go live.
- **SETUP-02** Working defaults are preloaded (stages, deadlines, hours, starter templates, recipes switched off, brand rules), so a skipped step still leaves a usable system.
- **SETUP-03** The catalogue step takes programmes, prices, batch slots and course-interest options from the loaded business pack or an uploaded sheet for the admin to confirm. No retyping.
- **SETUP-04** Team members can be invited in bulk from a sheet (name, email, role, availability).
- **SETUP-05** The test run sends a test lead through capture, assignment, acknowledgement to an internal recipient, demo booking and payment request, and shows pass or fail for each step.
- **SETUP-06** Test and sample records are marked as test, left out of reports, and removable in one action.
- **SETUP-07** Go-live is switched on per capability (capture, each channel, each recipe), not as one switch.

**What can be imported**

| Record type | Typical source today | Phase |
|---|---|---|
| Do-not-contact, do-not-disturb and opt-out list | Scrubbed-list sheet | 1, always first |
| Team members | Typed list or sheet | 1 |
| Leads and people, with stage, owner, source, notes and follow-up date | Lead sheet, form-response export, Meta lead-form download | 1 |
| Past activity: calls, notes, demo attendance | Columns in the lead sheet | 1 |
| Verified past payments | Lead sheet and roster | 1, finance only |
| Campaigns and sources | Typed list or sheet | 1 |
| Templates, quick replies and playbooks | SOP documents | 1 |
| Demo slots | Typed list or sheet | 1 |
| Programmes, batches and sessions | Website content, roster sheet | 2 (course options seeded in 1) |
| Students, enrolments and fee plans | Roster sheet | 2 |
| Attendance history | Attendance tracker | 2 |
| Alumni outcomes, referrals, testimonial consents | Placement sheet | 2–3 |
| Expenses and bank or UPI statement lines | Finance sheets, bank export | 2 |
| Staff profiles and documents | Files | 4 |
| Purchased contact lists | Vendor files | 3 **[GATE]** legal sign-off (D-7) |

**Import centre**

- **IMP-01 Formats.** CSV, Excel and a pasted table. Google Sheets are downloaded and uploaded; no live sheet connection in Phase 1. Each record type has a downloadable template with a sample row and a field guide.
- **IMP-02 Ready-made mappings** for common sources (a form-response export, the Meta lead-form download) and any mapping a business pack supplies, such as that business's existing lead sheet. Any mapping can be saved and reused.
- **IMP-03 Wizard steps.** Choose record type, upload, map columns (suggested automatically), map values, set defaults for missing data, choose the duplicate rule, review a dry run, confirm, then import. Nothing is written before confirmation.
- **IMP-04 Value mapping.** Sheet values are matched to system values: stage names to stages, counsellor names to users, source labels to sources, yes and no columns, date format (with a preview, because day-first and month-first dates are easy to confuse). Unmatched values are listed for a choice, never guessed.
- **IMP-05 Dry run.** Shows counts to be created, updated, skipped and rejected, with the reason per row, duplicates inside the file and against existing records, and a sample of the result.
- **IMP-06 Matching and duplicates.** Rows match existing people by old record number, phone or email. Per import, the admin chooses: skip existing, fill empty fields only, overwrite chosen fields, or send to duplicate review. Uploading the same file twice creates nothing new.
- **IMP-07 Silent by default.** Imported records do not trigger acknowledgements, sequences, response deadlines, round-robin assignment or conversion tracking, and do not count as new leads on the import date. Outreach to imported people starts only through A-70 with approval.
- **IMP-08 Consent and suppression.** Every import states where the data came from and the basis for contacting these people. The do-not-contact list is checked during import and wins over everything. People without recorded consent are marked "consent not recorded" and are excluded from automated promotional messages until consent is captured (**D-24**).
- **IMP-09 History kept.** Original created dates, old record numbers, stage, owner, notes and past activity are preserved and shown on the timeline as imported. Reports use the original dates.
- **IMP-10 Ownership.** The owner in the file is kept when it maps to a user. Rows with no owner go to a chosen owner or the unassigned queue; rotation applies only if the admin asks for it.
- **IMP-11 Processing.** Imports run in the background with progress, and continue if the browser closes. Bad rows do not stop good rows. The result includes a file of rejected rows with reasons, which can be corrected and uploaded again without touching the rows already imported. Initial limit 10,000 rows per file **[ASSUMPTION]**; larger files are split.
- **IMP-12 Undo.** An import can be reversed as a whole for a set period: records it created are removed if untouched and archived if already worked; fields it changed are restored. The undo shows its effect before it runs.
- **IMP-13 Order and links.** The wizard recommends the order: do-not-contact list, team, catalogue, leads, activity, payments, then (Phase 2) students and attendance. Rows that refer to a record not yet imported are held with a clear reason instead of creating broken links.
- **IMP-14 Permissions.** Owners import any type. Sales lead: leads and activity. Finance: payments and statements. Marketing: campaigns, templates. Instructors: their own roster and attendance (Phase 2). Counsellors cannot import. Imports above a size limit, and any import that overwrites data, need owner approval.
- **IMP-15 History and repeat use.** A list of every import with who, when, file name, mapping, counts, result file and undo. Repeat uploads (for example a weekly lead-form download) reuse the saved mapping.
- **IMP-16 File safety.** Type and size checks; content that a spreadsheet would treat as a formula is neutralised; files are stored privately and deleted after a set period; every import is in the audit log.
- **IMP-17 Not imported in Phase 1.** Old WhatsApp chats and old mailbox email. (Connecting the existing WhatsApp number may bring in recent chats; this depends on Meta and is not relied on.) Website content is already managed in the Website module.
- **IMP-18 Later.** The same import actions are available to the AI assistant and MCP under the same permissions and approvals.

### 9.19 Learner resources and Resource Studio (Phase 2; AI drafting per D-25)

One consistent way to create, brand, approve and share notes, lab briefs, guides and other documents with learners.

**Governing rule: the AI writes the words and the structure; templates own the look.** Fonts, colours, covers, headers, footers and spacing come from the brand kit and are applied by the system. Brand consistency therefore never depends on which AI model is used or on who wrote the document.

**Brand kit and templates**

- **RES-01 Brand kit** in Settings: logo, colours, fonts, cover and page styles, header, footer with the approved legal-entity line, tone rules, banned wording, the recurring example company used in teaching material, and naming rules. Seeded from the business pack. Versioned. Every generated document uses it: resources, receipts, invoices, certificates and letters.
- **RES-02 Document templates** per type: session notes, lab brief, cheat sheet, interview question set, curriculum outline, onboarding kit, capstone brief, assignment, letter. A template fixes the cover, the section order and the allowed blocks (headings, text, lists, tables, callouts, code with highlighting, images, checklists). New templates are approved by an owner.

**Library and editor**

- **RES-03 Library** organised by programme, week or session, type and tags. Each resource has an owner, a status (draft, in review, approved, archived) and versions.
- **RES-04 Three ways to add a resource:** write it in the editor; upload an existing file as it is (PDF, document, sheet, image), optionally with a branded cover page; or import existing notes written in Markdown.
- **RES-05 Editor** with structured blocks, a live branded preview, automatic saving, version history, comparison of versions and comments.
- **RES-06 Output.** A branded PDF is the learner format. Staff can also export an editable document (**D-26**). The same content always produces the same look.
- **RES-07 Personal details** such as student name, batch and dates are filled in by the system at send time, never by the AI.

**AI drafting and editing by typing**

- **RES-08 Create by instruction.** The user states the topic, audience, programme, length and template; the AI returns a structured draft in that template.
- **RES-09 Edit by typing.** The user types an instruction for the whole document or a selected part, for example "shorten section 2", "add a comparison table", "simplify for beginners", "add five practice questions". Changes appear as proposals that are accepted or rejected one by one. Nothing is overwritten without acceptance, and every accepted AI edit is a new version.
- **RES-10 What the AI is given each time:** the brand kit's writing rules, the template's structure, the saved memory rules, and the most relevant passages from the reference library. It returns content only and cannot change layout or styling.
- **RES-11 Reference library** (what the AI learns from). Staff upload reference documents: brand guide, syllabus, earlier approved notes, style samples, glossary. Each has an owner, a scope (all programmes or one) and an "available to AI" switch. An approved resource can be added as an example in one click. Confidential business documents (ownership agreements, finance, people) cannot be added.
- **RES-12 Memory.** Short plain-language rules the AI must follow, for example spelling, tone, the example company to use, and things never to say. Rules are added by an authorised person, or proposed by the AI after a correction ("remember this?") and saved only when approved. Every rule can be read, edited, switched off and deleted, with history. Scope: everything, one programme, or one document type.
- **RES-13 No model training.** The AI is not retrained on the business's material. It is handed the kit, the memory and the relevant reference passages on each request, so changing the AI provider loses nothing.
- **RES-14 Safety.** No student personal data is sent to the AI. Every AI draft is labelled, shows which references it used, and needs review by the track owner. Technical content (code, commands, configuration steps) must be marked as checked before approval. The brand check (A-61) runs on every resource. The AI is instructed not to reproduce third-party course material.
- **RES-15 Cost and log.** Each AI request is logged and counted against the AI budget.

**Approval and sharing**

- **RES-16 Approval.** The author submits; the track owner reviews the branded preview and approves or returns it with comments. An approved version is locked. Any later edit creates a new version that needs approval again. Permission to send is separate from permission to write.
- **RES-17 Audience.** One student, hand-picked students, a saved selection (a filter such as "at-risk students in batch X"), one batch, several batches, a whole programme, or an alumni tier. Sales and marketing can send approved prospect material to leads. Before sending, the system shows the count and removes withdrawn, paused and opted-out people.
- **RES-18 Channels.** Email and one-to-one WhatsApp, each with a personal link, sent now or scheduled. For the batch WhatsApp group the system gives ready-to-post text and a link. Sending to a group needs approval; a programme's resource plan can run automatically after its first approved run (A-73).
- **RES-19 Batch resource page.** Through a personal signed link, a student sees everything shared with their batch in order, with new items marked. This is not a login portal.
- **RES-20 Tracking.** Delivered, opened and downloaded per student; open rate per resource; reminders for unopened items (A-75).
- **RES-21 Protection.** Personal links expire and can be revoked; access ends on withdrawal or pause; an optional watermark with the recipient's name on each page (**D-26**); the terms notice on redistribution appears in the footer.
- **RES-22 Updates.** When a new version is approved, existing links show the latest version, with an optional notice to recipients.
- **RES-23 Record.** The student's timeline shows which version of which resource they received and when.

**Without AI.** Everything above except RES-08 to RES-15 works with no AI provider connected.

**Acceptance outline** (to be detailed and approved before build):

1. Two documents of the same type, one written by a person and one drafted by AI, come out with identical branding.
2. An AI edit appears as a proposal; rejecting it leaves the document unchanged; accepting it creates a version.
3. A new memory rule is followed in the next draft; a deleted rule is no longer applied; the draft lists the references it used.
4. No student personal data appears in any AI request log.
5. An unapproved resource cannot be sent. An approved one sent to a batch reaches only active students, each with their own link; a withdrawn student's link stops working.
6. Changing the AI provider does not change how documents look.

---

## 10. What the original brief missed

Items that were not requested but are needed for the business to run from the panel. Phase shown in brackets.

| Area | Addition | Why it is necessary |
|---|---|---|
| Control | Approval inbox with group approvals [1] | Autonomy without a single place to approve is either unsafe or stalls. |
| Product | Business packs, labels, modules on or off, regional profile [0] | Without them a second institute means editing code. |
| Product | Demo pack and sandbox connectors [0] | The product must be demonstrable, and testable, without messaging real people. |
| Product | Provisioning script, versioned releases, support-access rules, customer export [0–1] | Selling to a second business is impossible without a repeatable way to set up, upgrade and support it. |
| Control | Autonomy levels, guardrails, kill switches, run log [0–1] | Lets automation be trusted, tuned and stopped. |
| Control | Tasks and SLA timers with escalation [1] | Most "automation" in a sales team is making sure a person acts on time. |
| Control | Staff notifications and daily owner digest [1] | The admin should be told, not have to look. |
| Sales | Phone-first counsellor workspace, one-tap call and outcome [1] | Counsellors work on phones; activity data is needed for coaching and pay. |
| Sales | Playbooks beside the lead [1] | Scripts and objection answers already exist; they should be where the call happens. |
| Sales | Payment request page with QR and reference [1] | Makes manual verification fast and matching possible before any gateway. |
| Sales | Lead scoring, stale-lead sweeper, waitlist [1–2] | Keeps the pipeline clean without manual housekeeping. |
| Compliance | Consent, opt-out, do-not-disturb, permitted hours, frequency caps [1] | Legal and platform requirement; also protects sender reputation. |
| Compliance | Brand and claims checks on public content [1] | The business's own rules forbid guarantee claims and naming internal staff. |
| Compliance | Data requests, retention and deletion workflow [2] | The published privacy policy promises response times. |
| Delivery | Onboarding checklist, terms acceptance, signed links for student steps [2] | Students need a guided path without a portal. |
| Delivery | Attendance import, at-risk care, surveys, completion checks, certificates with verification [2] | These are the weekly manual chores of every batch. |
| Delivery | Business calendar, holidays, instructor leave [1–2] | Drives SLAs, quiet hours and scheduling. |
| Delivery | Brand kit, document templates, approval, per-student links, open tracking and watermark for learner resources [2] | Without them, shared material looks different each time, cannot be recalled, and nobody knows who received what. |
| Delivery | Reviewable AI memory and a controlled reference library [2] | The AI's "learning" must be visible, editable and limited to material the business chooses. |
| Money | Instalments and dues, statement matching, refunds and transfers by policy [2] | Collections are where cash leaks. |
| Money | Incentive ledger, referral payouts, anti-fraud checks, distribution statement [2] | Currently manual month-end work with dispute risk. |
| Money | Cost tracking for messages, email and AI [2–3] | WhatsApp templates are billed per message; budgets prevent surprises. |
| Growth | Ad-spend import and cost per enrolment [3] | Needed to judge campaigns on enrolments, not clicks. |
| Growth | Reviews, testimonials with consent, referral loop [2–3] | The highest-converting lead source is alumni. |
| Platform | First-time setup wizard with a test run [1] | A new system that needs an engineer to configure is not run from the panel. |
| Platform | Silent imports, a do-not-contact list loaded first, and whole-import undo [1] | Uploading years of leads must never message them by accident or pollute the pipeline beyond repair. |
| Platform | Imports with dry run, exports with audit, backups with restore drills [1] | Migration from sheets and protection against data loss or theft. |
| Platform | System status, synthetic form tests, token-expiry warnings [1] | An autonomous system must detect its own failures. |
| Platform | Global search and command palette, saved views, bulk actions [1] | Ease of use at volume. |
| Platform | Test mode and safe non-production messaging [0–1] | Prevents test messages reaching real prospects. |
| Platform | Telephony integration and compliant outbound calling [3, gated] | Cold outreach is in the sales plan but has legal preconditions. |

---

## 11. Screens

| Module | Phase 1 screens | Later |
|---|---|---|
| Sign-in | Sign-in, invitation, second factor, session list | — |
| Home | Command centre, action centre, approvals, automation feed, notifications | Operations, finance and people widgets |
| Inbox | Conversation list and thread, unmatched queue, composer, snippets | AI draft panel |
| Leads | List, board, Today queue, person record with timeline, duplicates, import wizard, tasks | Dial queue |
| Lead Generation | Campaigns and sources, link and QR builder, forms list and editor, landing pages list, editor and preview, lead magnets, tracking status | Ad spend |
| Sales | Demo slots, bookings, payment requests, playbooks, team performance | Enrolment wizard, waitlist |
| Automation | Library, sequences, rules, templates, scheduled, run log | Flow canvas |
| Finance | Payment verification queue, payments list | Dues, reconciliation, invoices, expenses, month close, statements, incentives |
| Website and content | Site connections and embed snippet, hosted-page domain, brand rules, publish history | Content collections, content API keys, Git-based site connector |
| Reports | Funnel, sources, counsellors, response time, demos, cash | Batches, placement, review packs |
| Operations | — | Programmes, batches, sessions, roster, attendance, at-risk, surveys, certificates |
| Resources | — | Library, editor with branded preview and AI instruction box, review queue, share (audience, channel, schedule), delivery and open report, document templates, brand kit, reference library, memory rules |
| Community | — | Alumni, placement, referrals, testimonials, events, job digest |
| People | Availability | Profiles, vault, scorecards, payout statements |
| AI Suite | — | Providers, assistants, budgets, usage, MCP clients |
| Settings | Setup wizard, organisation, labels and modules, business packs, version and support access, users and roles, apps, channels, business rules, custom fields, notifications, security, audit log, system status, import centre (new import, dry-run review, import history, saved mappings), export and retention, recommendations | Mail server, developer access |
| Public pages | Landing pages, forms, demo booking, payment request, preferences, download | Onboarding form, survey, certificate verification, event registration, batch resource page and resource viewer |

---

## 12. Design, user experience and ease of use

**Structure**
- Left sidebar with at most nine top-level entries, grouped; entries a role cannot use, and modules that are switched off, are hidden. Collapses to a drawer on small screens.
- Global search and a command palette (keyboard shortcut) to find any person, lead, student or page and to run common actions.
- Every list has saved views, column choice, filters in the address bar so views can be shared, and bulk actions with a count preview.

**Lead and conversation workspace**
- Three panes on desktop: list, conversation and timeline, context (details, tasks, active automations, playbook). One pane at a time on a phone with a bottom bar.
- The next best action is always one tap: call, send template, book demo, send payment request, close.
- Keyboard shortcuts for the queue on desktop.

**Phone use**
- Installable as an app on a phone, with push notifications. Call and WhatsApp buttons open the phone's own apps. Large touch targets, no hover-only controls.

**Confidence**
- Every automated action carries a "why" link (which recipe, which trigger, which version) and a stop or undo control where reversible.
- Undo for routine actions; a typed confirmation for destructive or high-impact ones; drafts save automatically.
- A send shows what will go, to whom, on which channel, at what time and at what cost class before it is confirmed.
- One status vocabulary across the product, shown with text and icon, never colour alone.

**Guidance**
- Setup checklist on first use; each integration has a plain-language guide.
- Empty states say what the screen is for and offer the first action.
- Field help in place; no manual needed for routine tasks.

**Visual language**
- The admin has its own neutral design system: clean, dense, accessible, one icon set, no emoji as icons. Each deployment adds the business's logo and one accent colour.
- Everything public or learner-facing (hosted pages, emails, documents) follows the business's brand kit, not the admin's look. Each kit is seeded from that business's pack.
- One component set throughout. Every interactive element carries a test identifier.
- All visible wording comes from one place so labels can be changed per business.
- Works with reduced-motion settings: no information is conveyed only by animation.
- Formats follow the regional profile. For India: rupee amounts with Indian digit grouping, dates as day month year, times in IST with the zone shown on scheduling screens.

**Accessibility**: WCAG 2.2 AA target; full keyboard operation; visible focus; labelled controls; sufficient contrast.

---

## 13. Roles and permissions

Default deny. A user can hold several roles. Grants for finance, people and publishing are explicit and are not implied by being an owner.

| Capability | Owner | Sales lead | Counsellor | Marketer | Finance | Instructor / Ops |
|---|---|---|---|---|---|---|
| Users, roles, apps, security, audit | Manage | — | — | — | — | — |
| Leads and tasks | All | Team | Own | Totals only, no contact details | Linked to payments | Own students (Phase 2) |
| Inbox | All | Team | Own | — | — | Own students (Phase 2) |
| Templates, sequences, rules | Manage | Manage sales | Use approved | Draft; publish if granted | — | Use approved |
| Demo slots and bookings | Manage | Manage | Own outcomes | Totals | — | — |
| Forms and landing pages | Manage | View | — | Draft; publish if granted | — | — |
| Website content | Manage | View | — | Edit; publish if granted | — | — |
| Payment requests | Manage | Create, view status | Create, view status on own | — | Manage | — |
| Payment verification, finance | If granted | — | — | — | Manage | — |
| Operations (Phase 2) | Manage | View | View own leads' enrolment | — | Fees view | Manage own batches |
| People and vault (Phase 4) | If granted | Team scorecards | Own scorecard | — | Payout statements | — |
| Exports | Approve | Request | — | Totals | Finance data | Own batch |
| Imports | All types; approve large or overwriting imports | Leads and activity | — | Campaigns, templates | Payments, statements | Own roster and attendance (Phase 2) |
| Learner resources (Phase 2) | Manage; brand kit, templates, memory rules | Send approved prospect material | Send approved prospect material to own leads | Draft; prospect material | — | Draft and edit with AI; track owner approves and sends to own batches |
| Automation levels, kill switches | Manage | Sales recipes | — | Marketing recipes | Finance recipes | Batch recipes |
| AI and MCP | Manage | Use if granted | Use if granted | Use if granted | Use if granted | Use if granted |

Rules:
- Every request checks role, record ownership and field sensitivity on the server. Notes, attachments, exports and audit follow the same or stricter rules.
- Counsellors cannot export, cannot bulk-view contact details, and their record views are rate-monitored (**D-15** covers optional phone masking).
- An AI assistant or MCP client acts as the signed-in user and can never exceed that user's permissions.
- Decisions the approval policy reserves for a group (for example all owners) cannot be bypassed by a technical administrator.
- The roles above are presets. A business can rename them and build custom roles from the same permission sets.
- The implementer holds no role in a customer's deployment after hand-over, apart from time-limited, owner-approved, audited support access.

---

## 14. Data requirements

Supabase Postgres is the system of record **[CONFIRMED]**; private storage for files. Identifiers are stable; times are stored in UTC and shown in the business's time zone; money is stored in the currency's smallest unit with the currency code. Every business record carries the organisation identifier.

| Group | Records | Notes |
|---|---|---|
| Organisation and configuration | Organisation, settings and their history, labels, module switches, regional profile, pack-load record, site key | Nothing business-specific lives in code. |
| Identity and access | User, role, grant, session, availability | No secrets in tables readable by browsers. |
| People | Person, contact identifiers, tags, custom fields, source events | One person, many source events and roles (lead, student, alumnus, referrer). |
| Consent | Consent, withdrawal, suppression, preference | Per channel and purpose, with wording version and evidence. |
| Sales | Lead, stage history, assignment history, score, task, call log, note | History is never overwritten. |
| Conversations | Conversation, message, attachment, delivery event | Provider identifiers unique per account. |
| Marketing | Campaign, form and versions, submission, landing page and revisions, lead magnet, tracking event | Submissions keep the form version and consent text. |
| Booking | Slot, booking, attendance outcome | Capacity enforced in the database. |
| Automation | Recipe or flow and versions, run, step, scheduled job, template and versions, guardrail result | Unique keys prevent duplicate effects. |
| Control | Event, approval request and decisions, notification, audit entry | Audit is append-only. |
| Payments | Payment request, proof, payment, correction, receipt | Unique bank reference per account. |
| Integrations | Connection, health check, webhook receipt | Credentials held in server-side secret storage. |
| Website | Publish record | Site content itself stays in Git for now. |
| Import and setup | Import, uploaded file, saved mapping, row result, old record number, setup step state | Every imported record points to its import, which makes undo and audit possible. |
| Resources (Phase 2) | Brand kit and versions, document template, resource and versions, review decision, reference document, memory rule and history, AI request log, share (audience, version, channel, schedule), recipient delivery and open | Content is stored as structured blocks, separate from styling. Each delivery records the exact version sent. |
| Phase 2+ | Programme, offering, batch, session, enrolment, attendance, survey, certificate, alumni outcome, referral, invoice, fee plan, expense, statement line, incentive line, distribution statement, staff profile, document, performance measure | Each added with its own access rules. |

Lifecycle:
- Historical prices, template text and consent wording are kept as they were at the time.
- Retention, anonymisation and deletion periods are set per record type with the legal adviser before production (**D-12**). Financial records are kept as law requires.
- Minimise identity data: do not collect government ID numbers. Tax identifiers and bank details for contractors are restricted fields in Phase 4.
- No personal data in addresses, analytics events, logs or AI prompts by default.
- Everything the business owns can be exported by an owner at any time.

---

## 15. Integrations and gates

| Integration | Use | Gate and fallback |
|---|---|---|
| **Supabase** | Database, sign-in, row security, live updates, storage, secret storage, scheduling | Approve project, region (India region recommended **[ASSUMPTION]**), paid plan for backups with point-in-time restore. |
| **Vercel** | Hosting for each deployment's admin, API and hosted pages | A paid plan per production deployment; the free plan is for non-commercial use (**D-2**). |
| **Resend** | Outbound email, delivery events, inbound receiving | Domain verification and mail-authentication records; receiving on a subdomain; existing mailbox untouched (**D-6**). |
| **Meta lead forms** | Instant lead capture | App review and page access. Until approved: CSV import of leads. |
| **WhatsApp Cloud API** | Messaging, templates, delivery events | Business verification, number choice (coexistence recommended), opt-in wording, template approval. Templates are billed per delivered message, marketing far more than utility; replies inside the service window are free or low cost. Verify the current India rate card before setting budgets. |
| **Instagram messaging** | Inbox | Professional account, permissions, window rules. |
| **GA4** | Reports | Property access. Reporting failure never blocks capture. |
| **Meta Pixel and Conversions API** | Conversion tracking | Dataset access, consent, privacy-policy alignment. |
| **GitHub** | Optional Git-based site connector | An access token limited to the content of that one website repository. |
| **Google Workspace** (Phase 2) | Calendar invites, optional sheet import | Calendar files by email work without it. |
| **Meeting platform** (Phase 2) | Session links, attendance import | Attendance reports need a paid plan (**D-9**). Manual marking is the fallback. |
| **Payment gateway** (Phase 2) | Automatic payment confirmation | Approval under the business's policy, legal entity onboarding (**D-8**). Manual verification and statement matching remain. |
| **Cloud telephony** (Phase 3) | Click-to-call, call logs | Provider and regulatory registration (**D-16**). Manual logging remains. |
| **AI providers** (Phase 2–4) | Resource drafting first if D-25 is approved; then assistive and acting AI | Provider terms, data policy, budgets (**D-19**). |
| **MCP clients** (Phase 3–4) | Operate the panel from an LLM client | Per-client verification; off until approved. |
| **Error and uptime monitoring** | Alerts to the admin | Sentry (D-22). Free plan until a business goes live. |

Every inbound webhook is verified with the provider's signature on the original payload, answered quickly, stored, deduplicated and processed from the stored copy. Integration setup never asks anyone to paste secrets into chat or documents.

---

## 16. Security, privacy and compliance

**Identity and access**
- Invitation-only accounts, Google sign-in, second factor for privileged roles, short sessions for privileged roles, session list and revoke, no shared accounts.
- Role, record and field checks on the server for every action; row-level security on every table; the high-privilege database key exists only on the server.

**Secrets**
- Integration credentials live in server-side secret storage, never in the browser, the repository, logs, documents or AI prompts. Least-privilege tokens; rotation supported; expiry warnings.

**Public surface**
- Bot challenge, rate limits, honeypot and timing checks on public forms and booking. Input validated and size-limited on the server.
- Signed links are single-purpose, expiring and carry no personal data.
- Content security policy, strict transport, protection against cross-site scripting and request forgery. Message bodies, form answers and page blocks are sanitised before display. Address fields are validated to prevent server-side request abuse.
- Uploads: type and size checks, private storage, time-limited download links.

**Data protection**
- Fields classified as public, internal, personal or restricted. Restricted fields (bank references, tax identifiers, contractor documents) have extra encryption, masking and access logging.
- Exports need permission, are logged and, above a size limit, need approval. Counsellors have no export.
- Imports need permission and a stated data source; uploaded files are checked, stored privately and deleted after a set period; spreadsheet formula content is neutralised on import and on export.
- Backups with point-in-time restore; a restore drill before launch and on a schedule.
- Separate development, preview and production data and credentials. Non-production cannot message real people.

**Automation, AI and MCP safety**
- Guardrails and approval caps per §1.3 and CORE-04. Volume and spend limits per day.
- AI and MCP act only as a signed-in user, through the action layer, with scoped permissions, confirmations for risky actions, full audit and kill switch. Untrusted content cannot instruct the system.
- Learner resources: the AI receives curriculum content, brand rules and chosen references only, never student data; the reference library excludes confidential business documents; shared files use personal expiring links that can be revoked, with an optional recipient watermark.

**Product and customer separation**
- The product repository holds no business's data, secrets, templates or scripts. Private packs stay with their business.
- Each deployment has its own database, storage, secrets and integration accounts. Nothing is shared between businesses.
- Packs are validated data; loading one can never run code.
- Website keys are limited to listed origins and to the public API only.
- The implementer's support access is time-limited, owner-approved and audited (PROV-05).
- Only dependencies whose licences allow commercial distribution are used.

**Compliance**
- India's data protection law: clear notice and consent, easy withdrawal, purpose limits, response to data requests and grievances within the times the published privacy policy states, breach handling. Legal review before launch.
- Telecom rules for commercial communication: promotional messages and calls only with a valid basis, inside permitted hours, honouring do-not-disturb and opt-out. Secondary sources indicate that since 2025 promotional calling from ordinary mobile numbers is restricted and the default window is 10:00–21:00; confirm with counsel before any outbound calling feature (**D-7**).
- Meta policies: opt-in, approved templates, messaging windows, human hand-off.
- Email: sender authentication, unsubscribe in every promotional email, automatic suppression of bounces and complaints.
- Compliance rules belong to the regional profile; India is the only one built. Selling into another country needs a new profile and legal review.
- Each business's own rules are enforced through settings, for example: only its registered legal entity on payment and invoice documents; names not approved for public use never on public output; banned claims; recording off.

**Engineering hygiene**
- Dependency and licence checks in the pipeline.
- Incident runbook: who is alerted, how to pause sending, how to revoke access, how to restore.

---

## 17. Non-functional requirements

| Area | Requirement |
|---|---|
| Reliability | No accepted lead, message, booking or payment is lost. Work is stored before it is acknowledged. Failed and uncertain work is visible. |
| Timeliness | Acknowledgements go out within 5 minutes of capture inside permitted hours. Due jobs start within 5 minutes under normal conditions. Delivery time depends on providers and is not promised. |
| Performance | With representative data, lists load within 3 seconds and routine saves within 2 seconds at the 95th percentile, excluding provider delays. Hosted pages are fast on a mid-range phone on a mobile network, and the embed script does not slow the host website. Targets need owner approval. |
| Scale | Each deployment is sized for one institute: tens of staff, low thousands of leads a month, hundreds of concurrent students. No shared multi-tenant scale. |
| Configurability | A second business needs no code change: verified by running the demo pack and the starter pack on the same release. |
| Upgradability | Every deployment can move to the next release with forward-only database changes and no manual data fixes. |
| Availability | Public capture pages degrade safely: if the backend is down, the visitor sees an honest message and the WhatsApp fallback. |
| Observability | Redacted structured logs, error tracking, job and webhook metrics, alerts with a named owner. |
| Cost | Budgets and alerts for hosting, database, messaging, email and AI. No high-frequency polling of the hosting platform. |
| Maintainability | Versioned database changes, runbooks, automated tests for permissions and critical journeys, feature flags for gated integrations. |
| Portability | Full data export; no provider-specific format for business records. |
| Accessibility | WCAG 2.2 AA target. |

---

## 18. Loading, empty and error states

- **Loading:** skeletons for lists, boards, inbox and dashboards; filters stay visible; saving disables repeat submission and shows progress.
- **Empty:** explains the screen, offers the first permitted action, and distinguishes "nothing yet" from "filtered out" and from "integration not connected".
- **No access:** explains without revealing whether the record exists; offers a way to request access.
- **Integration down or expired:** shows last verified time, what is affected, how to reconnect and the manual alternative. Never shows connected because a credential is stored.
- **Send or automation blocked:** shows the reason (consent, hours, window, template, cap, provider), what will happen next and the available action. Nothing is dropped silently.
- **Capture, booking or publish failure:** keeps what the person typed, shows what to do, offers the fallback. Success appears only after the server confirms.
- **Duplicate or uncertain result:** shows the candidates or the unknown state for review; never merges, re-sends or re-charges automatically.
- **Import:** wrong file type, unreadable file or missing required column is explained before anything is written; unmatched values wait for a choice; progress is visible while running; a partly failed import says how many rows succeeded and offers the rejected-rows file; an import held for approval says who must approve.
- **Approval expired or rejected:** the requester is told; nothing happens in the background.
- **Reports unavailable:** shows the time of the last good data, not zero.
- **Offline:** banner; drafts kept locally until the connection returns.

---

## 19. Technical approach and open-source building blocks

### 19.1 Recommended approach

- **Own repository** **[CONFIRMED]**: a private repository under the requester's personal GitHub account, working name `Cohort-Management-System`. It contains no code or content from any business's website repository.
- **Stack** (**D-3**): TypeScript throughout. Recommended: Next.js for the admin, the API and the server-rendered hosted pages in one deployable; Tailwind with shadcn/ui; Supabase; Vercel. This matches the requester's other projects and carries no constraints from any business's website.
- **Structure**: a core that holds the action layer, business rules and pack loader and does not depend on the web framework; connectors behind narrow interfaces, each with a sandbox version; the application (admin screens, API routes, hosted pages); the embed script, built as one small file with no dependencies; packs as data folders, with only the starter and demo packs in the repository.
- **Websites**: a business's website is never part of the product. It connects through the public API and embed script (§4A.5).
- **Server**: all business logic sits in the action layer (CORE-02), not in screens or routes.
- **Data**: Supabase Postgres with row-level security, database functions for operations that must be atomic (seat booking, job claiming, payment verification), live updates for inbox and notifications, private storage, built-in secret storage.
- **Jobs** (**D-4**): a job table in Postgres. The database scheduler wakes the worker each minute only when work is due, so idle periods cost nothing. The worker claims jobs safely, retries with back-off and records outcomes. This keeps all state visible in the admin and avoids another vendor. A managed workflow service is the fallback if the custom engine becomes a burden.
- **Landing pages**: block editor in the admin; hosted pages render the same blocks on the server with the business's brand kit.
- **Templates**: system emails as versioned components; staff-written emails through a visual editor; merge fields from a fixed list.
- **Recipes and flows**: one stored definition format and one interpreter for both; conditions use a safe declarative format, never executable code.
- **MCP** (later): the database platform's built-in OAuth server for per-user sign-in, and a single MCP endpoint whose tools are generated from the action layer.
- **AI** (later): one provider-neutral layer so Claude, OpenAI or others can be switched in settings.
- **Documents**: resource content is stored as structured blocks. One document engine applies the brand kit and renders PDFs on the server; it also produces receipts, invoices and certificates. Rendering without a headless browser is preferred on this hosting; a short spike compares it with browser-based rendering for layout fidelity.
- **AI reference search**: reference documents are split into passages and searched by meaning inside the same Postgres database, so no separate search service is needed. Memory rules are ordinary records, always included in the request.
- **Environments**: development, preview and production with separate data and credentials. This workstation cannot run containers, so development uses a hosted development project, and database tests run on an in-process Postgres.
- **Wording and formats**: every label and message comes from one catalogue so a business can rename terms; dates, numbers and currency come from the regional profile.
- **A business's website repository** stays as it is. Its only changes are sending its forms to the product and whatever that business's profile lists.

### 19.2 Building blocks

Licences marked ✔ were checked during this research; others are from general knowledge and must be confirmed, along with maintenance status, when adopted.

| Need | Candidate | Licence | Stance |
|---|---|---|---|
| Components, dialogs, tables base | shadcn/ui with Radix | MIT | Adopt |
| Data fetching and cache | TanStack Query | MIT | Adopt |
| Drag and drop for boards and block ordering | dnd-kit | MIT | Adopt |
| Forms and validation | React Hook Form with Zod | MIT | Adopt; share schemas with the server |
| Data grids and long lists | TanStack Table and TanStack Virtual | MIT | Adopt |
| Command palette | cmdk | MIT | Adopt |
| Charts | Recharts through the shadcn chart components | MIT | Adopt |
| Application framework | Next.js | MIT | Adopt per D-3 |
| Embed script build | A small bundler such as tsup or esbuild | MIT | Adopt |
| Database and auth client | supabase-js | MIT | Adopt |
| Landing page block editor | Puck | MIT ✔ | Adopt after a short spike |
| Flow canvas (Phase 3) | React Flow by xyflow | MIT ✔ | Adopt in Phase 3 |
| System email templates | React Email with the Resend SDK | MIT | Adopt |
| Staff email editor | Maily | MIT ✔ | Evaluate; fallback is block-based templates |
| Safe conditions for forms and rules | JsonLogic | MIT | Evaluate |
| Phone numbers | libphonenumber-js | MIT | Adopt |
| Dates and time zones | date-fns with its time-zone add-on | MIT | Adopt |
| PDF receipts, invoices, certificates and learner resources | react-pdf renderer (with the brand fonts embedded) or pdf-lib | MIT | Adopt one in Phase 1–2 after the rendering spike |
| Resource editor | Tiptap (the base of Maily) | MIT | Evaluate in Phase 2 |
| Code highlighting in documents | Shiki | MIT | Adopt in Phase 2 |
| Editable document export | docx | MIT | Adopt only if D-26 approves it |
| Reference search for AI | pgvector extension in Supabase | PostgreSQL licence | Adopt with the AI feature |
| Markdown import | remark | MIT | Adopt |
| QR for payment requests and offline links | qrcode | MIT | Adopt |
| CSV import | Papa Parse | MIT | Adopt |
| Excel import | ExcelJS or read-excel-file | MIT | Evaluate; read files on the server with size limits |
| Import wizard screens | Built from the existing component set; react-spreadsheet-import as a pattern reference only (it brings its own interface library) | MIT | Build in-house |
| Sanitising displayed content | DOMPurify | Apache-2.0 or MPL-2.0 | Adopt |
| Permission definitions shared by screen and server | CASL | MIT | Evaluate against a small in-house map |
| Webhook signature checks | Provider SDKs (Resend via Svix, Razorpay) | MIT | Adopt as needed |
| Bot protection | Cloudflare Turnstile | Hosted service | Adopt |
| Error tracking | Sentry SDK | MIT | Adopt or choose equivalent |
| Database tests without containers | PGlite | Apache-2.0 | Adopt |
| End-to-end and unit tests | Playwright and Vitest | Apache-2.0, MIT | Adopt |
| MCP server (Phase 3–4) | Official MCP TypeScript SDK with Vercel's MCP handler | MIT; handler to confirm | Adopt later |
| Provider-neutral AI (Phase 3–4) | Vercel AI SDK, optionally a gateway for budgets | Apache-2.0 | Adopt later |
| Calendar views | Schedule-X or react-big-calendar | MIT | Evaluate in Phase 2 |
| Managed job engine (fallback) | Vercel Workflow SDK (Apache-2.0 ✔), Trigger.dev (Apache-2.0 ✔), Inngest (server source-available ✔) | — | Hold as fallback to D-4 |

**Reference only, do not embed:** Chatwoot (inbox patterns; MIT core ✔, needs its own servers), Twenty (CRM data model; copyleft, do not copy code), n8n (internal-use licence ✔) and Activepieces (flow step catalogue; both need separate hosting), Cal.com (booking patterns; copyleft). They need infrastructure this project does not have, or licences that do not suit embedding.

---

## 20. Onboarding an existing business: migration and continuity

1. **Baseline.** Record how the business works today: where leads are captured, the forms and their fields, the sheets in use, analytics, consent set-up and who has access to what.
2. **Deployment in parallel.** Provision the deployment, load the business pack, set roles. Nothing public changes.
3. **Team and access.** Invite staff with roles. Where the business has an older admin tool, it keeps running separately until its replacement is agreed (the business's profile says which).
4. **Lead capture dual-write.** The website sends each submission to the product and to its current destination, with a shared submission identifier. Compare daily. Switch off the old destination only after an agreed period of matching totals and owner sign-off.
5. **History import.** Follow the setup wizard and import centre (§9.18): do-not-contact list first, then team, catalogue, leads with their history, and verified past payments. Imports are silent. Agree the scope and cut-off date first (**D-23**), run each file as a dry run, fix rejected rows, and compare totals with the source sheets before sign-off. Freeze edits to the old sheet from the cut-off, or import the changes made after it as a second file.
6. **Channel onboarding.** Connect each channel when its approval arrives, with test events and a manual fallback kept in place.
7. **Rollback.** The website keeps working if the product is unreachable. If the new capture path fails, submissions still reach the old destination, and stored submissions are replayed after recovery.
8. **Decommission** old destinations and tools only after reconciliation and sign-off.

---

## 21. Success measures and acceptance

### 21.1 Definitions

- **New lead:** a person entering the pipeline in the period; repeat submissions are source events, not new leads.
- **Acknowledgement time:** capture to first automated message. **First human response time:** capture to first logged human message or call, in working time.
- **Conversion:** reported separately for contacted, demo attended, first payment and fully paid, always with cohort, numerator, denominator and period.
- **Cash collected:** verified payments less refunds in the period. Not accounting revenue.
- **Autonomy rate:** share of routine actions (acknowledgements, follow-ups, reminders, receipts, checks) performed by the system without a person.
- **Exception rate:** share of automated actions that ended in a block, failure or manual correction.

### 21.2 Proposed targets (need owner approval; baselines first)

| Measure | Target |
|---|---|
| Leads acknowledged automatically within 5 minutes (inside permitted hours) | 95% |
| First human response within 1 working hour | 80% |
| Leads with an owner or in the explicit unassigned queue | 100% |
| Scheduled follow-ups sent or explicitly blocked with a reason | 100% |
| Failed jobs visible in the action centre | 100% |
| Autonomy rate for Phase 1 routines after one month | 80% |
| Exception rate | under 5% |
| Lost or duplicated leads in dual-write comparison | 0 |
| Admin time on routine sales administration | Baseline, then reduce; measure by approvals handled versus manual actions |

Conversion targets are set only after a baseline exists. Historical funnel goals in business documents are goals, not guarantees.

### 21.3 Phase 1 acceptance

1. A website form submission creates exactly one durable lead with source and consent; repeats do not duplicate; if the endpoint fails, the visitor does not see success.
2. A new lead is assigned, acknowledged and given a first-contact task without human action; a missed deadline alerts the sales lead.
3. A counsellor sees only their own leads and conversations, can call, log an outcome and start the next step from a phone, and cannot reach another counsellor's records, exports or payment verification by any route.
4. For each enabled channel, a provider test event lands in the right conversation; a duplicate event creates nothing; an invalid signature is rejected; unapproved channels show as blocked.
5. A follow-up sequence stops on reply, opt-out or stage change; an opt-out cancels scheduled sends; a send outside permitted hours waits; blocked sends show a reason.
6. Two simultaneous requests for the last demo seat produce one booking; cancellation frees the seat; a failed confirmation message does not change the booking or lose the lead.
7. Form rules show and validate the right fields on the server; hidden or tampered fields cannot bypass validation; submissions keep their form version.
8. A publisher can draft, preview, publish, schedule and unpublish a landing page; its address returns the right title and preview tags; drafts are not reachable; the brand check blocks a guarantee claim.
9. With tracking consent, browser and server conversion events for one lead share an identifier; without consent neither is sent; a failed submission sends no conversion; a failed tracking call does not affect the lead.
10. A payment request shows the approved payee and a QR with amount and reference; proof alone does not verify; finance verification is audited; sales sees status only; verification triggers the confirmation.
11. Every automated action appears in the run log with its reason; a person can pause automations for one lead; the global pause stops all outbound sends.
12. An approval shows the exact action; approve and reject work from a phone; an expired approval does nothing.
13. The action centre and digest show only what the viewer may see and reflect resolution; unavailable data is shown as unavailable.
14. A website connected only through the embed script and public API captures leads, bookings, source and consent; a request from an origin not on the allow-list is refused; the website keeps working when the product is unreachable.
15. Integration status reflects a real check; disconnecting a provider is detected and alerted.
16. A backup is restored in a non-production environment; a removed user loses access immediately; preview cannot message real contacts; owners sign off alerts, retention and credentials.
17. A lead sheet with mixed good and bad rows imports through the wizard: the dry run matches the final counts; bad rows are rejected with reasons in a downloadable file; owners, stages, notes and original dates are kept; uploading the same file again creates nothing.
18. An import sends no message, starts no sequence or deadline, sends no conversion event and does not raise the new-lead count for the import date. A person on the do-not-contact list is flagged on import and cannot be added to any sequence.
19. Undoing an import removes untouched records it created, archives ones already worked, restores fields it changed, and shows the effect before running. A counsellor cannot import; an overwriting import waits for owner approval.
20. A new admin can complete the setup wizard without engineering help; the test run reports pass or fail per step; skipped and blocked steps are shown as such.
21. On one release, loading the demo pack and then a second fictional institute's pack produces two differently named, branded and structured set-ups (labels, stages, roles, automations, fee structure) with no code change.
22. A search of the product repository finds no business name, course name, price, script or message template outside the starter and demo packs.
23. A fresh deployment can be provisioned from the script and guide alone; it reports its version; the demo pack resets in one action; a demo deployment cannot send to real recipients.
24. An exported pack contains settings only and no personal data, and loads into a clean deployment with a preview and no silent overwrites.

---

## 22. Assumptions and decisions needing approval

### 22.1 Confirmed by the requester

- The product is headless and reusable: a different learning business, with its own website and process, runs on it through configuration (version 3.0).
- One private deployment per business from one codebase; the data model is kept ready for a shared service later.
- Designed for cohort-based training and placement institutes.
- Its own private repository under the requester's personal GitHub account, working name `Cohort-Management-System`.
- It is demonstrated to the Apexoria partners first, then either adopted by Apexoria or offered to other institutes.
- Superseded by the above: "same Vercel deployment as the Apexoria site" and "revamp the current admin in place".
- Marketing and sales first.
- Internal users only; a learner application comes later.
- India and INR first. Supabase for database and staff sign-in. Vercel hosting. Resend for email from the business's own domain.
- Phase 1 includes basic automation, block-based landing pages, conditional forms, demo booking, action centre, GA4 report, Meta Pixel and Conversions API. Meta channels release independently as approved.
- Manual payment verification in Phase 1. Visual flow builder, AI and MCP later.
- SaaSUniverse is inspiration only.
- Existing business data must be loadable from the panel: bulk upload of leads and other records, and a first-time setup flow.
- Learner resources must be created in one consistent branded way, drafted and edited by typing instructions to an LLM that follows stored brand references and memory, and sent on approval to a single student, a selection or a batch.

### 22.2 Assumptions

- A typical customer has one owner-admin, a small sales team working on phones, and a few instructors.
- Customers are in India and work in English.
- Counsellors work mainly on their own phones and will accept an installable web app.
- Sessions run on one paid meeting platform account.
- Lead volume is in the low thousands a month at most.
- The business number in use today is on the WhatsApp Business phone app.

### 22.3 Decisions

| ID | Decision | Recommendation |
|---|---|---|
| D-1 | Default autonomy level per automation class | As proposed in §8; start new recipes at L2 for two weeks, then raise to L3. |
| D-2 | Hosting plan and budget | **Approved 18 Dec 2026.** Free plans (Vercel Hobby, Supabase Free) for preview and the partner demo, on fictional data only. Paid hosting and database plans before any business goes live with real data. |
| D-3 | Stack for the new repository | **Approved 18 Dec 2026.** Next.js with TypeScript, Tailwind, shadcn/ui and Supabase on Vercel. |
| D-4 | Job engine | **Approved 18 Dec 2026.** Postgres job table with database scheduler; managed service as fallback. |
| D-5 | WhatsApp number | Connect the existing number with coexistence; complete business verification first. |
| D-6 | Email addresses and inbound routing | Send from a dedicated sending subdomain; receive on a separate subdomain; leave the current mailbox untouched; choose sender and reply addresses. |
| D-7 | Outbound calling to purchased lists | Keep out of the platform until legal sign-off; then support only compliant, consent-recorded workflows. |
| D-8 | Payment gateway | Each business decides in Phase 2 under its own approval policy; manual verification plus statement matching meanwhile. |
| D-9 | Meeting platform for attendance | Confirm platform and plan before Phase 2. |
| D-10 | Timing of AI and MCP | Assistive AI and read-only MCP in Phase 3; acting AI and MCP writes in Phase 4. |
| D-11 | First business: conflicting business rules | Tracked in that business's profile. The platform stores the agreed values as settings. |
| D-12 | Retention and data requests | Set periods and process with the legal adviser before production. |
| D-13 | First business: analytics consent on its website | Tracked in that business's profile. |
| D-14 | First business: its existing website editor | Tracked in that business's profile. Product side: content collections and the content API arrive in Phase 2; the Git-based site connector stays optional. |
| D-15 | Counsellor data limits | No export, rate monitoring, optional phone-number masking with click-to-call. Decide on masking. |
| D-16 | Telephony provider | Decide in Phase 3 after D-7. |
| D-17 | Owners, roles and second factor | **Approved 18 Dec 2026.** Two named owners, both with the Owner (admin) role. Their names are entered at provisioning, not kept in this repository. Second factor as ACC-03. |
| D-18 | Group approvals | In-app approval by every member of a group (for example all owners) for reserved decisions, or record an external approval. Recommendation: in-app. |
| D-19 | AI providers and data policy | Decide before Phase 3; exclude finance, people and vault data by default. |
| D-20 | Ownership and right to sell | **Approved 18 Dec 2026.** Wishvesh Ujawane owns 100% of the product. Apexoria's scripts, templates and figures stay out of the product. |
| D-21 | Daily digest channel | Email from Phase 1; WhatsApp when a template is approved. |
| D-22 | Monitoring provider | **Approved 18 Dec 2026.** Sentry for error tracking and one uptime monitor on the health endpoint, on the free Developer plan. Move to the Team plan before any business goes live, so alerts reach more than one person. |
| D-23 | Import scope | Decide which sheets and files come in, how far back, the cut-off date, and who cleans the data first. Recommendation: all open leads, closed leads from the last 12 months, all enrolled students and their verified payments. |
| D-24 | Old leads without recorded consent | Import them marked "consent not recorded"; allow one-to-one contact by the assigned counsellor where the person enquired; no automated promotional messages until consent is captured. Confirm with the legal adviser. |
| D-25 | When AI drafting for resources arrives | You chose AI "later", but this feature needs it. Recommendation: make resource drafting the first AI feature, in Phase 2, limited to learner documents (no personal data, always human-approved). This needs the provider choice (D-19) before Phase 2. Alternative: ship library, branding, approval and sharing in Phase 2 and add AI drafting in Phase 3. |
| D-26 | Learner format and protection | PDF only for learners; editable export for staff only; recipient watermark on by default; choose how long personal links stay valid. |
| D-27 | Reference library and memory policy | Owners and track owners may add references; memory rules take effect only after owner approval; decide which existing notes and brand documents are loaded first. |
| D-28 | Product name | `Cohort-Management-System` is the working name. Choose a market name before the first outside customer; avoid shortening it to "CMS", which already means content management system. |
| D-29 | Hosting and pricing model for customers | Decide who holds each customer's hosting and database accounts and who pays for them. Recommendation: separate projects per customer, managed by you at first, with data ownership and exit terms in the customer agreement; price above the per-deployment running cost. |
| D-30 | Meta approvals for customers | Each customer uses its own Meta app and WhatsApp number at first, with email-first go-live. Applying to become a Meta technology provider is worth it only after several customers. |
| D-31 | Customer terms | Hosted licence, no source code hand-over, data-processing terms, support scope. Have these drafted before the first sale. |
| D-32 | Moving this PRD | Done. This file lives in the product repository; the first business's profile stays in that business's repository. |

---

## 23. Out of scope

- A shared multi-tenant service, customer self-sign-up, subscription billing, reseller features and a plug-in marketplace. (Branding per deployment is in scope.)
- Businesses that are not cohort-based, such as schools and sellers of self-paced courses.
- Regional profiles other than India, and languages other than English.
- Per-customer code changes.
- Learner or alumni login, learning management system, video hosting, session recording.
- Slide decks, free-form page design by AI, and training or fine-tuning an AI model on a business's material.
- Full accounting ledger, statutory filing, direct bank access, moving money automatically.
- Statutory payroll and automated employment decisions.
- Unrestricted site builder, custom code blocks, scripts or raw database access in flows.
- SMS, unsupported Meta outreach, automated posting to WhatsApp groups.
- Auto-dialling, call recording, bulk cold outreach.
- Autonomous AI without approvals; open MCP endpoints; AI access to credentials, payroll or private documents.

---

## 24. Risks

| Risk | Effect | Mitigation |
|---|---|---|
| Meta approvals take long or are refused | Channels late | Independent release; email and manual import fallback; start applications in Phase 0. |
| Over-automation annoys prospects or breaches rules | Opt-outs, blocked number, legal exposure | Guardrails, caps, L2 start, quality alerts, kill switch. |
| Contractors misuse lead data | Loss of leads, privacy breach | Record scoping, no export, monitoring, audit, quick revoke. |
| Scope is very wide for a small team | Nothing finishes | Strict phase order; recipes before builders; later phases need their own approval. |
| Retired build tool | Security and upgrade pain | D-3 in Phase 0. |
| Business rules contradict each other | Wrong automated behaviour | D-11 before enabling the affected recipe; settings with history. |
| Costs grow with message volume | Budget overrun | Utility versus marketing classification, email for low-value notices, budgets and alerts. |
| Single admin dependency | Outage with nobody to act | Two owners, runbooks, alerts to more than one person. |
| Custom job engine defects | Missed or duplicate sends | Idempotency keys, reconciliation state, tests, managed fallback. |
| AI or MCP misuse | Wrong or harmful actions | Later phase, per-user scope, approvals, audit, kill switch. |
| Bad or careless import | Old leads messaged, duplicates, wrong owners, polluted reports | Silent imports, do-not-contact list first, dry run, approval for overwrites, whole-import undo. |
| Source sheets are inconsistent | Many rejected rows, slow start | Templates, value mapping, rejected-rows file, clean-up tasks after import (A-69). |
| AI-written teaching material is wrong or copied | Students learn errors; reputation and copyright exposure | Track-owner review, "technically checked" mark, references shown, brand check, no third-party material rule. |
| Shared material is redistributed | Loss of course IP | Personal expiring links, revocation, optional watermark, terms notice. |
| Ownership or confidentiality dispute | The product cannot be sold; conflict between partners | D-20 before the demo; generic core; private packs. |
| Generalising too early | Slower first release; abstractions nobody uses | One implementation per integration; make something configurable only where two institutes plausibly differ; Apexoria is the proving ground. |
| Each customer needs its own Meta approvals | Slow customer onboarding | Email-first go-live; sandbox for the demo; D-30. |
| Many deployments to upgrade | Version drift and support load | No forks; tagged releases; upgrade guide; version shown in each deployment. |
| Per-deployment running cost | Thin margin on small customers | D-29; price above the floor. |

---

## 25. Research references

- Meta: [WhatsApp Cloud API](https://developers.facebook.com/documentation/business-messaging/whatsapp/get-started.md/), [WhatsApp Groups API eligibility](https://developers.facebook.com/documentation/business-messaging/whatsapp/groups.md/), [Instagram messaging](https://developers.facebook.com/documentation/business-messaging/instagram-messaging/overview.md/), [lead retrieval](https://developers.facebook.com/documentation/ads-commerce/marketing-api/guides/lead-ads/retrieving.md/)
- Resend: [inbound email](https://resend.com/docs/webhooks/emails/received), [webhook verification](https://resend.com/docs/webhooks/verify-webhooks-requests)
- Supabase: [OAuth server and MCP authentication](https://supabase.com/docs/guides/auth/oauth-server/mcp-authentication), [scheduled functions](https://supabase.com/docs/guides/functions/schedule-functions), [queues with scheduling](https://supabase.com/blog/processing-large-jobs-with-edge-functions)
- Vercel: [limits](https://vercel.com/docs/limits), [scheduled job limits](https://vercel.com/docs/schedules/cron-jobs/usage-and-pricing), [fair use](https://vercel.com/docs/limits/fair-use-guidelines), [MCP on Vercel](https://vercel.com/docs/mcp), [AI gateway](https://vercel.com/docs/ai-gateway), [workflow engine comparison](https://vercel.com/i/inngest-vs-triggerdev-vs-temporal)
- MCP: [authorization security](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization/security-considerations), [Claude connector guidance](https://claude.com/docs/connectors/building)
- Payments: [Razorpay webhooks](https://razorpay.com/docs/webhooks), [payment link events](https://razorpay.com/docs/webhooks/payment-links)
- Analytics: [GA4 Data API quotas](https://developers.google.com/analytics/devguides/reporting/data/v1/quotas)
- Libraries: [Puck](https://github.com/puckeditor/puck), [React Flow](https://github.com/xyflow/xyflow), [Maily](https://github.com/arikchakma/maily.to)
- Regulation: [DPDP Rules notification](https://pib.gov.in/PressReleaseIframePage.aspx?PRID=2190014&lang=2&reg=48). Telecom commercial-communication points come from secondary summaries and need legal confirmation.
- Benchmark: [SaaSUniverse](https://saasuniverse.ai/) public marketing claims only; the product itself was not inspected.

---

## Appendix A. Build order for the coding agent

This does not authorise implementation. Each step starts only after its decisions are approved.

1. **Phase 0 foundation:** approvals D-2, D-3, D-4, D-17, D-20, D-22; new repository; environments; sign-in and roles; organisation, labels and module settings; pack loader with starter and demo packs; sandbox connectors; audit; action layer; job engine; notifications and approvals; provisioning script; monitoring.
2. **Capture and people:** public API, embed script and a hosted form; people and duplicates, consent, import centre (do-not-contact list and leads first; other Phase 1 record types as their modules land).
3. **Sales workspace:** list, board, Today queue, tasks and SLAs, assignment, call outcomes, playbooks, phone layout.
4. **Channels:** email first; WhatsApp and Instagram as approvals arrive; inbox; templates.
5. **Automation library:** guardrails, sequences, rules, scheduled view, run log, Phase 1 recipes.
6. **Booking, forms, landing pages, tracking.**
7. **Payment requests and verification; command centre, action centre, digest, reports; apps and system status; setup wizard with test run.**
8. **Acceptance:** §21.3, security review, accessibility check, restore drill, owner sign-off, then cutover per §20.
9. **Phase 2 onward:** write detailed acceptance for the next phase, get approval, repeat.

**Partner demo (§4A.7)** needs steps 1 to 3, the sandbox parts of 4 and 5, booking from 6, and payment requests, approvals and the action centre from 7, all on the demo pack. Build in that order and stop for the demo before connecting real channels.

**Rule for every step:** if a value would differ at another institute, it is a setting or pack entry, not a constant.
