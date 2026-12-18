# AGENTS.md

Rules for any coding agent working in this repository. Read this file before every task. The owner is Wishvesh Ujawane.

---

## 1. Sources of truth

| Document | Decides |
|---|---|
| [docs/PRD.md](./docs/PRD.md) | What the product does, in which phase, and what is out of scope |
| [docs/DESIGN.md](./docs/DESIGN.md) | How it looks, behaves and speaks |
| [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) | How it is built: stack, layers, folders, environments, testing, deployment |
| [docs/DATABASE.md](./docs/DATABASE.md) | Tables, constraints, indexes, row-level security, sensitive data |
| [docs/API.md](./docs/API.md) | Endpoints, request and response conventions, webhooks, integrations |

Order of authority:

1. The PRD outranks the other documents.
2. Each other document rules its own subject.
3. This file adds working rules. It never overrides a document.
4. The documents outrank existing code. Code that disagrees with a document is a defect to report, not a pattern to copy.

If two documents disagree, or a document disagrees with the task, stop and report it. Never pick one silently.

Project state: Phase 0. Scaffolded, with the local database, the Phase 0 tables and policies, the action and query pipeline (Phase 0C and 0D), and staff sign-in (Phase 0E): Google through Supabase Auth on hosted deployments, the development sign-in locally, the sign-in and account pages. There is no feature code yet. Staff, role and session-management actions wait for approval routing (Phase 0H).

---

## 2. How to work

Follow this loop on every task.

1. **Read first.** Read the sections of the documents that cover the task. Cite them in your summary.
2. **Inspect before changing.** Read the files you will touch and their neighbours. Search for an existing action, query, component, helper or test that already does the job.
3. **Reuse the pattern.** Build the new thing the way the nearest existing thing is built. If none exists, follow the documents exactly; you are setting the pattern.
4. **Make the smallest complete change.** Finish the task fully. Change nothing else.
5. **Verify.** Run the checks in §13 that cover the change. Read the output. Do not report success you have not seen.
6. **Report.** Say what changed, what you ran and its result, what you did not verify, and anything you noticed but left alone.

---

## 3. Stop and ask the owner

Do not guess. Stop and ask when any of these is true:

- The work depends on an item marked **[DECISION ...]** that is not approved, or **[NEEDS TEAM INPUT]**.
- The work depends on a **[VERIFY]** item that has not been proven (ARCHITECTURE §20).
- The task belongs to a phase that is not approved, or is listed in PRD §23 or ARCHITECTURE §22.
- You need a value that does not exist: a design token, a status word, a permission key, a wording key, an error code.
- You want to add, upgrade or remove a dependency (§8).
- The change would alter a table, policy, public endpoint or error code in a way the documents do not describe.
- The change is destructive or hard to undo: deleting files or data, rewriting history, changing shared configuration.
- Anything would touch a hosted environment, real people's data or a real provider account.
- The instruction conflicts with a document or with this file.

When you ask, give the options and your recommendation.

---

## 4. Scope and change discipline

- Do only what the task asks. No drive-by refactors, renames, reformatting or "while I'm here" fixes.
- Fix a problem you find only if your change caused it or cannot work without it. Otherwise report it.
- Never rewrite a working file to restyle it. Edit the lines that need to change.
- Never delete or weaken a test, a lint rule, a type check or a security check to make something pass.
- Never leave placeholders in shipped code: no stub functions, fake data, "TODO: implement" or commented-out code.
- Remove temporary files, debug output and scratch scripts before you finish.
- Build nothing for a later phase, a second provider, a second tenant or a second region (ARCHITECTURE §19, §22).
- If a value would differ at another institute, it is a setting or a pack entry, never a constant (PRD §3, principle 11).
- The repository holds no business's names, prices, scripts, templates or data. Only the neutral starter pack and the fictional demo pack belong here (PRD §16).

---

## 5. Project structure

Follow the folder structure in ARCHITECTURE §4.2. Do not invent top-level folders.

Layer rules (ARCHITECTURE §4.1). The build enforces them; never work around the lint rule.

- `src/core` imports nothing from the framework, the interface, a connector or the Supabase client.
- A connector imports only the ports. It never imports another connector or a business module.
- Routes hold no business logic. A route resolves the caller, calls one action or query, and shapes the response.
- The interface uses types from the core, never its logic.
- Each core module holds its actions, queries, pure rules, input schemas and events. Nothing else.

Put new code where its kind already lives. If you cannot tell where something belongs, ask.

---

## 6. Code quality and naming

- TypeScript in strict mode everywhere. One language for server, client, embed and scripts.
- Write the simplest code that meets the requirement. Prefer plain functions and data to classes and abstractions.
- No abstraction until there are two real uses. No configuration option nobody asked for.
- Keep functions small and single-purpose. Keep pure rules free of input and output so they can be unit tested.
- Comment only what the code cannot say: why, not what. No commented-out code.
- No dead code, unused exports or unused parameters.
- Format and lint with the project's tools. Never hand-format against them.

Naming:

| Thing | Convention | Source |
|---|---|---|
| Files and folders | `kebab-case` | This file |
| Variables, functions, object fields | `camelCase` | This file; API §5.1 for JSON |
| Types, interfaces, React components | `PascalCase` | This file |
| Constants that never change | `UPPER_SNAKE_CASE` | This file |
| Actions and queries | `<module>.<verb>`, such as `leads.assign` | API §11 |
| Permission keys | `<module>.<verb>`, such as `payments.verify` | API §4 |
| Tables and columns | Singular `snake_case`; foreign keys `<table>_id`; times `_at`; dates `_on` | DATABASE §3.3 |
| Indexes | `<table>_<columns>_idx`, unique `<table>_<columns>_key` | DATABASE §3.3 |
| Design tokens | Lower case, hyphenated: category, role, variant, state | DESIGN §4.1 |
| Environment variables | `UPPER_SNAKE_CASE`; only browser-safe ones carry the public prefix | ARCHITECTURE §14.3 |
| Error codes | `snake_case`, from the fixed list | API §5.4 |

- Use the documents' words for domain things: `organisation`, `programme`, `lead`, `person`, `staff_user`. Do not introduce synonyms.
- Names describe purpose, not appearance or implementation.
- Never name a business, a course, a currency, a stage or a script in code (PRD §3, principle 11).
- Booleans read as statements: `isActive`, `hasConsent`.
- Prefer named exports. Use a default export only where the framework requires it.

---

## 7. Type safety

- No `any`. No non-null assertions. No type assertions to silence the compiler. No `@ts-ignore`; `@ts-expect-error` only with a reason and only in tests.
- Validate at every boundary with the action's Zod schema: HTTP input, webhooks, environment variables, file contents, `jsonb` read from the database, provider responses. Inside the boundary, trust the types.
- One schema per action or query. Derive types from it. Never write the same shape twice (ARCHITECTURE §5.1).
- Database types come from the table definitions in `db/schema`. Never hand-write a row type.
- Reject unknown input fields (API §5.5).
- Model states as unions that the compiler can check exhaustively. Handle every case.
- Money is an integer in the smallest unit with a currency code. Never a float (DATABASE §3.2).
- Times are stored in UTC and shown in the organisation's time zone. Never use the server's local time.

---

## 8. Dependencies

- Use what is already installed and what the stack names (ARCHITECTURE §3). The platform and the standard library come first.
- Adding, upgrading or removing a dependency needs the owner's approval. State the need, the alternatives considered, the licence, the maintenance status and the size.
- Only licences that allow commercial distribution (PRD §16).
- Never add a dependency for something a few lines of code can do.
- Never add anything in ARCHITECTURE §3.2 ("Deliberately not used").
- One package, one lockfile, npm. Commit the lockfile with the manifest change. Never edit the lockfile by hand.
- Never depend on Docker or any container tool, locally or in CI (ARCHITECTURE AD-12).
- A new component base, state library, ORM, test runner or build tool is an architecture change. It needs a change to ARCHITECTURE.md first.

---

## 9. Interface and component reuse

- Before building a component, look in `src/ui`. Use the existing component. Extend it only with a documented need and every state in DESIGN §6.1.
- Never restyle a component locally. Never ship the component library's default look (DESIGN §5.1).
- Use design tokens only. No raw colour, size, spacing, radius, shadow or duration (DESIGN §4).
- Every screen is one of the archetypes in DESIGN §3.5.
- Complete the preflight checklist in DESIGN §13 before building a screen and the QA checklist in DESIGN §14 before calling it done.
- Every visible string comes from the wording catalogue. Business terms use the deployment's labels (DESIGN §7.1).
- Every status uses the status vocabulary, as text plus icon (DESIGN §6.3).
- Design every state that can occur: loading, each kind of empty, error, no access, partial, unknown, offline (DESIGN §6.2).
- Every data operation shimmers only the element it affects until the server answers (DESIGN §6.6).
- Every interactive element carries a test identifier.
- Meet the accessibility requirements in DESIGN §8. Keyboard, focus, names, contrast and reduced motion are not optional.
- Nothing in DESIGN §11 (anti-patterns) may appear.
- Server state lives in TanStack Query. View state lives in the address bar. No global store (ARCHITECTURE §6.2).

---

## 10. Database and API access

Actions and queries:

- Every write is an action. Every read is a query. Nothing writes to the database any other way (ARCHITECTURE §5).
- An action declares its name, input schema, permission, risk class and description. The pipeline authorises; a handler never checks permissions itself (ARCHITECTURE §5.2).
- Adding a feature adds an action or query, not a route (API §1).
- No external call inside a transaction. Sending is always a job (ARCHITECTURE §5.2).
- Every message to a prospect or student goes through the outbound gateway. Never call a connector's send directly (ARCHITECTURE §5.6).
- Every write accepts an idempotency key. A retry must never create a second record, message or payment (API §5.7).
- Success is returned only after the commit (API §1).

Database:

- Open a connection only through the two entry points: as an actor, or as the system with a stated reason (ARCHITECTURE §8.1).
- The browser never reads a table. Application tables are not exposed (ARCHITECTURE AD-2).
- Every new table has row-level security, at least one policy that includes the organisation, and the standard columns (DATABASE §3.1, §9).
- Policies read actor settings through the helper functions, which treat an empty setting as no actor (DATABASE §2.3).
- Audit entries, events, jobs, idempotency records and signed links are written only through the kernel functions (DATABASE §8.5).
- History is never overwritten. Append-only tables stay append-only (DATABASE §6.3).
- Enforce in the database anything that would corrupt data or duplicate an effect, even if the application also checks it (DATABASE §6.1).
- Every filter, sort and foreign-key lookup has an index, and every index has a query. Add both to DATABASE §7.
- Never build SQL from text you received. Use the query builder's parameters.
- Schema changes are migrations in `db/migrations`: forward-only, expand then contract, safe on a table with data (DATABASE §11.1). Never edit a migration that has been applied anywhere.
- Supabase-only setup goes in `db/platform`, never in the portable schema (ARCHITECTURE §8.3).
- Update DATABASE.md in the same change as the migration.

API:

- Follow the envelope, error codes, validation rules and list conventions in API §5 and §6. Do not invent a code or a shape.
- Lists are paged with keyset cursors and never unbounded (API §6).
- Public endpoints run their checks in the fixed order: origin, rate limit, bot check, validation, action (API §7).
- Webhooks verify the signature on the raw body, store, de-duplicate, acknowledge, then process from the stored copy (API §9.1).
- Every provider call has a timeout and a classified result. Uncertain sends are never retried blindly (API §12.2).
- Update API.md in the same change as any new or changed action, query, endpoint or error.

---

## 11. Error handling

- Raise only the error types the core defines. Map them the same way on every surface (ARCHITECTURE §15.1, API §5.4).
- Never swallow an error. Handle it, or let it reach the boundary that maps it.
- Never show success that the owning system has not confirmed. Unknown is shown as unknown, never as zero or success (PRD §3, principle 5).
- A failed side effect never undoes the accepted record: a failed confirmation message does not cancel the booking (PRD BK-04).
- Keep what the user typed when something fails.
- A no-access answer is identical to a not-found answer (API §5.4).
- Error text comes from the wording catalogue through a wording key. No sentences in code.
- Responses never contain stack traces, SQL, internal detail or secrets. They carry a request identifier.
- A blocked send is stored with its reason and never reported as sent (PRD CORE-04).

---

## 12. Security, secrets and data

Secrets:

- Never commit, log, print, echo or paste a secret, token, key or connection string. Not in code, tests, fixtures, documents, commit messages or chat.
- Never read a secret's value into your output. If you must confirm one exists, check that it is set, not what it is.
- Deployment secrets live in environment variables. Provider credentials live in database secret storage. Neither is ever sent to the browser (ARCHITECTURE §14.2).
- Only variables with the public prefix reach the browser. Adding one needs a reason and an entry in ARCHITECTURE §14.3.
- The example environment file lists names only.
- If you find a secret in the repository or in output, stop and tell the owner. Do not try to clean history yourself.

Authorisation and input:

- Enforce authorisation on the server for every request. Hiding a control is convenience, never security (ARCHITECTURE §9.3).
- Default deny. A new capability needs a permission key and a policy.
- Treat everything from a browser, a website, a webhook, a file or a provider as untrusted. Validate it and limit its size.
- Sanitise message bodies, form answers and page blocks before display (ARCHITECTURE §16.2).
- Validate any address the server will call against the allow-list (ARCHITECTURE §16.2).
- Never weaken a security header, a rate limit, a signature check or a row-security policy to make something work.

Personal data:

- No real person's data anywhere outside production: not in the local database, tests, fixtures, screenshots, logs or prompts. Use the demo pack.
- No personal data in addresses, logs, events, job payloads, analytics or error reports (PRD §14).
- Restricted fields stay in their own encrypted tables. Reading one is audited (DATABASE §10).
- Never send to a real recipient. Outside production, only sandbox connectors exist (ARCHITECTURE §14.1).

Hosted environments:

- Never deploy, and never run a migration against a hosted database. CI is the only path (ARCHITECTURE AD-5).
- Never run a destructive database command against anything but the local database.
- Never change a provider account, a hosting project or a database project.

---

## 13. Testing

- Every change to behaviour comes with a test that fails without the change.
- Every action has at least a success test, a refusal test and a repeated-idempotency-key test (ARCHITECTURE §17).
- Permission tests come from the role table in PRD §13: what each role must and must not reach, by every route.
- Every new table is covered by the test that fails when row security or a policy is missing.
- Pure rules get unit tests. Database behaviour gets database tests on PGlite. Journeys get end-to-end tests (ARCHITECTURE §17).
- Concurrency cannot be proven locally. Those tests run in CI against real Postgres. Do not claim a concurrency guarantee from a local run.
- End-to-end tests run against a production build, never the development server.
- Interface changes pass the automated accessibility checks.
- Test what the requirement says, not how the code is written. No tests of constants, re-exports or framework behaviour.
- Tests are deterministic: no real network, no real time, no dependence on order. Use the sandbox connectors and a fixed clock.
- Never skip, delete or loosen a failing test to finish a task. Fix the cause, or stop and report.
- Run the smallest set of checks that covers your change, then the wider suite if those pass. Report exactly what you ran.

---

## 14. Documentation

- The five documents are part of the product. A change that makes one of them wrong must update it in the same change.
- Update the document a rule lives in, not a copy of it. Do not restate one document's rules in another; link to the section.
- Record a new decision in the document that owns the subject, with the next identifier, and mark it for the owner's approval. Do not treat your own proposal as approved.
- Raise the document's version and add a short note of what changed.
- Write documents in the house style: short, directive sentences; tables for comparisons; no filler.
- Do not create new planning, notes or status files in the repository unless the owner asks.
- Update the README when setup steps or commands change.
- Add to this file when the owner sets a new working rule.

---

## 15. Git

- Use the repository's own git identity. Never change the global git configuration on this machine.
- Do not commit or push unless the owner asks for it in the task.
- One logical change per commit. Never mix a feature with unrelated edits.
- Commit messages follow the existing style: a type prefix and a short summary in the imperative, such as `docs: add product requirements (v3.1)`. Types: `feat`, `fix`, `docs`, `test`, `refactor`, `chore`. Explain why in the body when it is not obvious.
- Work on a branch per task and open a pull request to `main`. CI runs on the pull request (ARCHITECTURE §18.2).
- Never force-push, rewrite published history, or skip hooks or checks.
- Before staging, review the diff. Stage files by name. Never stage everything blindly.
- Never commit secrets, environment files, private packs, local database files, build output or logs. Check `.gitignore` covers any new local path before creating it.
- Line endings are LF, set by `.gitattributes`. Do not change that file's rule.
- Never delete or overwrite files you did not create in the task without asking.

---

## 16. This development machine

These hold on the owner's corporate Windows PC. Re-check if something behaves differently.

- No Docker and no container tools. They cannot be installed.
- The shell is PowerShell. Use Windows paths. Do not assume a Unix shell.
- The database for development is local PGlite behind its socket server (ARCHITECTURE §14.4). There is no hosted development database.
- PGlite's socket server treats every connection as the superuser. Row security is tested by switching role inside a transaction (DATABASE §2.2).
- Node network calls may fail with a connection reset unless `NODE_USE_ENV_PROXY=1` is set. npm itself works without it.
- npm blocks dependency install scripts by default. If a tool is missing after install, say so; do not approve scripts without asking.
- Passing a commit message that contains double quotes on the command line breaks. Write the message to a temporary file and commit from the file.
- Piping a script with non-ASCII characters into an interpreter mangles them. Write the script to a file and run the file.
- The operating system has animations turned off, so browsers report reduced motion. Test motion with the in-app motion preference (DESIGN §6.5).

---

## 17. Commands

Verified on 18 December 2026. Run from the repository root.

| Purpose | Command |
|---|---|
| Install | `npm ci` |
| Local configuration | Copy `.env.example` to `.env.local` and set `APP_ENV=development`, `APP_BASE_URL`, `PAGES_BASE_URL`, `DATABASE_URL`, `DATABASE_MIGRATION_URL` (both the local address in `.env.example`) and a random `LOOKUP_HASH_KEY` |
| Start the local database (keep it running; data in `.local/pgdata`) | `npm run db:start` |
| Apply migrations to it | `npm run db:migrate` |
| Reset it: drop everything and migrate again (local only; refuses anything else) | `npm run db:reset` |
| Generate a migration after changing `db/schema` | `npm run db:generate` (add `-- --custom --name=<name>` for hand-written SQL) |
| Run the app | `npm run dev`, then open `/design` for the component gallery, `/api/health` for the database check and `/sign-in` for the development sign-in (it accepts the email of an active staff member or an open invitation in the local database) |
| Lint, including layer boundaries | `npm run lint` |
| Check formatting / fix it | `npm run format:check` / `npm run format` |
| Type-check | `npm run typecheck` |
| Unit and database tests (starts its own in-memory database on port 55439) | `npm test` |
| All of the above except end-to-end | `npm run check` |
| Build | `npm run build` |
| End-to-end and accessibility tests, against a production build with an in-memory database on port 55440 | `npm run test:e2e` |
| Install the test browser once | `$env:NODE_USE_ENV_PROXY='1'; npx playwright install chromium` |

Not yet available: concurrency tests against real Postgres (they run in CI only, and are not written yet), and demo-pack loading with its seeded staff (Phase 0F).

Until a command is listed here, do not assume it exists. Read `package.json`.

---

## 18. Definition of done

A task is done only when every line is true:

- [ ] The change does what the task asked, and nothing else.
- [ ] It follows the documents. Any section it relies on is cited in the summary.
- [ ] Existing patterns, components, actions and helpers were reused.
- [ ] No new dependency, or the owner approved it.
- [ ] Types are strict. Boundaries are validated.
- [ ] Authorisation is enforced on the server and by row security.
- [ ] No secret, personal data or business-specific content was added anywhere.
- [ ] Tests were added or updated, and the checks that cover the change were run and passed.
- [ ] Every document the change affects was updated.
- [ ] Temporary files and debug output are gone.
- [ ] The summary states what changed, what was run, what was not verified, and what was noticed but left alone.
