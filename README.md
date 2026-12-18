# Cohort Management System

*Working name.* A headless business operating platform for cohort-based training and placement institutes: lead capture, CRM, shared inbox, automations, demo booking, payments, cohort delivery, learner resources, finance and people, run from one admin panel.

**Status:** Phase 0. Scaffolded, with a local database, the first tables, the action and query pipeline and staff sign-in; there is no feature code yet. The product requirements are in [docs/PRD.md](docs/PRD.md); working rules for contributors and coding agents are in [AGENTS.md](AGENTS.md).

## Getting started

Requires Node.js 24 or later and npm. No Docker: the local database is PGlite, Postgres running inside Node.

1. `npm ci`
2. Copy `.env.example` to `.env.local` and set:
   - `APP_ENV=development`, `APP_BASE_URL=http://localhost:3000`, `PAGES_BASE_URL=http://localhost:3000`
   - `DATABASE_URL` and `DATABASE_MIGRATION_URL` to `postgres://postgres@127.0.0.1:55432/postgres?sslmode=disable`
   - `LOOKUP_HASH_KEY` to any random value of 32 or more characters

   The application refuses to start with a missing or malformed value.
3. `npm run db:start` in its own terminal, and leave it running.
4. `npm run db:migrate`
5. `npm run dev`, then open `/design` for the component gallery, `/api/health` for the database check and `/sign-in` for the development sign-in (it accepts the email of an active staff member or an open invitation in the local database; seeded staff arrive with the demo pack).

Checks: `npm run check` (lint, formatting, type-check, unit and database tests). End-to-end tests: `npm run test:e2e`, after installing the test browser once with `npx playwright install chromium`. The full command list is in [AGENTS.md §17](AGENTS.md). Which checks a change needs, phase by phase, is in [docs/TEST-STRATEGY.md](docs/TEST-STRATEGY.md).

## Ground rules

- **One codebase, one private deployment per business.** No per-customer forks.
- **Nothing business-specific in this repository.** No business's names, prices, scripts, message templates, data or secrets. Those live in that business's private pack and its own deployment. Only the neutral starter pack and the fictional demo pack belong here.
- **Headless.** A business's website is never part of this repository; it connects through the public API, the embed script and hosted pages.
- **Decisions first.** Items marked as decisions in the PRD (section 22) are approved before the work they affect starts.

## Licence

Proprietary. All rights reserved. Not licensed for use, copying or distribution without written permission.
