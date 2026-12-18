# Cohort Management System — Test Strategy

*How the product is tested, phase by phase, and which checks a change needs before it is called done.*

| | |
|---|---|
| **Version** | 0.1 (first draft, written against the Phase 0 build: staff sign-in, the action and query pipeline, the internal API, health, the component gallery) |
| **Status** | Proposed. Needs the owner's approval. |
| **Sources of truth** | Test levels and tools: [ARCHITECTURE §17](./ARCHITECTURE.md). Working rules: [AGENTS.md §13](../AGENTS.md). Roles: [PRD §13](./PRD.md). States: [PRD §18](./PRD.md), [DESIGN §6.2](./DESIGN.md). Accessibility and responsive rules: [DESIGN §8, §9](./DESIGN.md). Errors: [API §5.4](./API.md). This file decides only the order, the gates and the coverage map. |
| **Owner** | Wishvesh Ujawane |

---

## 1. Principles

1. **Risk first.** Test what would leak data, grant access, lose a record, duplicate an effect or report a false success before anything cosmetic.
2. **Cheapest level that proves it.** A pure rule gets a unit test. Anything that needs row security, a kernel function or a real query gets a database test. Only a journey through the browser gets an end-to-end test.
3. **Test the requirement, not the code.** Each test names the rule it proves. No tests of constants, re-exports or framework behaviour (AGENTS §13).
4. **A failing test is a finding.** Investigate it. A confirmed defect keeps its failing test and is reported; the test is never skipped, loosened or deleted to go green.
5. **Text comes from the catalogue.** End-to-end tests read visible text through `wording()`, so a label change never needs a test change.

---

## 2. Phases and gates

Run the phases in order. A phase starts only when the one before it passes, or fails only on reported defects.

| Phase | Covers | Command | Time (local) | Runs where |
|---|---|---|---|---|
| 1. Static and unit | Lint (with layer boundaries), formatting, types, pure rules in `src/**/*.test.ts` | `npm run lint`, `npm run format:check`, `npm run typecheck`, `npx vitest run src` | About 1 minute | Every change |
| 2. Database and integration | `tests/db`: migrations, row security, kernel functions, pipeline, rate limiter, sign-in, internal endpoints, health, on in-memory PGlite | `npx vitest run tests/db` (`npm test` runs phases 1 and 2 together) | About 30 seconds | Every change to server, database, routes or tests |
| 3. End to end | `tests/e2e`: journeys, states, accessibility (axe), keyboard, responsive and touch targets, against a production build | `npm run test:e2e` | About 3 to 5 minutes, mostly the build | When section 3 requires it; always in CI |
| 4. CI only | Concurrency on real PostgreSQL; preview smoke test (real Google, sign-in hook, two hosts) | CI | — | Pull requests ([ARCHITECTURE §18.2](./ARCHITECTURE.md)) |

Phase 4 does not exist yet. Until it does, no concurrency or hosted-only guarantee is claimed (ARCHITECTURE §20).

---

## 3. What a change needs

Pick the row for every kind of file the change touches, and run the widest set of phases any row requires.

| Change | Phases | End to end locally |
|---|---|---|
| Documents only | None | No |
| Wording catalogue text only (a label or message changes, no key added or removed) | 1 | No |
| Pure rule in `src/core` | 1 | No |
| Server code, database access, kernel, migration, policy | 1, 2 | No, unless a route or page behaves differently |
| Route, page, layout, proxy, `next.config.ts`, sign-in or cookies | 1, 2, 3 | Yes |
| Component, token or CSS | 1, 3 | Yes: the gallery, accessibility and responsive specs |
| Dependency added or upgraded | 1, 2, 3 | Yes |
| Test or test-infrastructure change | The phase the test belongs to | Only for end-to-end changes |

- Coding agents ask the owner before running phase 3 locally when the table does not require it.
- CI runs every phase on every pull request, whatever the table says.

---

## 4. Coverage map (Phase 0 build)

| Requirement | Unit | Database and integration | End to end |
|---|---|---|---|
| Invitation-only sign-in; refusal reasons (API §3.1) | — | `sign-in.test.ts`, `sign-in-flow.test.ts` | `sign-in.spec.ts`, `sign-in-states.spec.ts` |
| Safe return address after sign-in | `sign-in-flow.test.ts` | `sign-in-flow.test.ts` | `sign-in-states.spec.ts` |
| Development session cookie: signed, expiring, `HttpOnly` | `dev-session.test.ts` | `sign-in-flow.test.ts` | `sign-in.spec.ts` |
| Deactivation takes effect on the next request (PRD ACC-04) | — | `pipeline.test.ts`, `row-security.test.ts`, `sign-in-flow.test.ts` | `sign-in.spec.ts` |
| Request forgery checks on internal endpoints and sign-in forms (API §3.2) | — | `http.test.ts`, `sign-in-flow.test.ts` | `api.spec.ts`, `sign-in.spec.ts` |
| Envelope, error codes, request identifier, no leaked detail (API §5) | `envelope.test.ts`, `errors.test.ts` | `http.test.ts` | `sign-in-states.spec.ts` |
| Validation: unknown fields, size limits, malformed bodies (API §5.5) | — | `http.test.ts`, `pipeline.test.ts` | `sign-in-states.spec.ts` |
| Pipeline: permission, second factor, audit, events, jobs, idempotency, rollback (ARCHITECTURE §5.2) | `request-hash.test.ts` | `pipeline.test.ts`, `kernel.test.ts` | — |
| Row security on every table; organisation isolation; record scope (DATABASE §9) | — | `schema.test.ts`, `row-security.test.ts`, `http.test.ts` | — |
| Rate limiter: counting, weighting, retry time, sign-in limit (ARCHITECTURE §10.1) | `rate-limit.test.ts` | `rate-limit.test.ts`, `sign-in-flow.test.ts` | — |
| Database down answers `unavailable` (API §5.4) | `errors.test.ts` | `http.test.ts`, `sign-in-flow.test.ts` | — |
| Health endpoint (API §10) | — | `http.test.ts` | `api.spec.ts` |
| Environment validation (ARCHITECTURE §14.3) | `env.test.ts` | — | — |
| Accessibility (DESIGN §8) | — | — | axe in `sign-in.spec.ts`, `design-gallery.spec.ts`; keyboard in `sign-in-states.spec.ts` |
| Responsive tiers, 320 px reflow, touch targets (DESIGN §8, §9) | — | — | `responsive.spec.ts` |

Not covered yet, because the code does not exist: list paging (API §6), the public API, webhooks, the worker, approvals, the permission matrix per role in PRD §13, and the demo pack. Each arrives with its phase and adds its rows here.

---

## 5. Rules for new tests

- **Every action:** a success test, a refusal test and a repeated-idempotency-key test (ARCHITECTURE §17).
- **Every permissioned action or query:** for each preset role in PRD §13, one test it must reach and one it must not. A hidden record answers exactly like a missing one.
- **Every new table:** the schema test already fails without row security and a policy. Add a test that another organisation sees nothing.
- **Every input:** valid data from more than one shape (case, spacing, optional fields absent) and invalid data for each rule (empty, malformed, unknown field, over the limit).
- **Every failure path:** the error code, the status, and that nothing was written. A provider or database outage answers `unavailable`, never signed out and never success.
- **Every screen:** each state in DESIGN §6.2 that can occur, axe, keyboard-only use, and the responsive spec at every tier.

---

## 6. Test data and isolation

- Only fictional data on `example.test` addresses. No real person, business or provider (AGENTS §12).
- Each test makes its own organisation, staff and invitations with unique emails. No test depends on another or on order.
- Each sign-in in an end-to-end test comes from its own network address (`tests/e2e/session.ts`), so the suite never fills the sign-in rate limit.
- Time is passed in to pure rules. No test waits on the real clock or calls the network; an unreachable database is port 1 on the local machine.
- Phase 2 and phase 3 each start a fresh in-memory database, on ports 55439 and 55440.

---

## 7. Known limits

| Cannot be proven locally | Where it is proven |
|---|---|
| Behaviour under simultaneous requests | Phase 4, CI on real PostgreSQL |
| The sign-in hook, real Google sign-in, the staff cookie staying off the pages host | Phase 4, preview smoke test |
| Login-role privileges (PGlite treats every connection as the superuser) | Phase 4 |
| Screen-reader passes (NVDA, VoiceOver, TalkBack) | Manual, before a screen is called done (DESIGN §8) |
