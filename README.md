# Tutor Plus — Group 11

Tutor Plus brings tutor discovery, scheduling, session preparation, and ongoing learning support into one web application for **adults aged 18 and older**. Students, tutors, and administrators use dedicated workspaces backed by a shared relational database.

**[Open Tutor Plus](https://tutor-plus.me)** · [Repository](https://github.com/addiee13/tutor-plus) · [Project board](https://github.com/users/addiee13/projects/1)

Software Engineering, Fall 2026 · Group 11 · Client group: Group 8 · Instructor: Dr. Tushara Sadasivuni.

## What users can do

| Role | Capabilities | Main screens |
| --- | --- | --- |
| Student | Manage a profile; discover tutors; compare explainable matches; request bookings; prepare session goals; complete assessments and assignments; follow study plans and learning progress; use resources and the AI assistant; review completed sessions | `/dashboard`, `/profile`, `/tutors`, `/matching`, `/bookings`, `/learning` |
| Tutor | Publish a teaching profile, subjects, rates, and availability; manage sessions; prepare agendas and recaps; assign practice and assessments; provide feedback and learning observations | `/tutor-studio`, `/bookings`, `/sessions/[bookingId]`, `/assignments`, `/assessments` |
| Administrator | Manage accounts, moderation reports, learning catalogs, assessment templates, badges, matching settings, and operational records through authorized tools | `/admin/accounts`, `/admin/safety`, `/admin/templates`, `/admin/assessment-templates`, `/admin/badges`, `/admin/matching`, `/admin/operations` |

One account can hold multiple capabilities. Administrator access is provisioned separately from ordinary registration.

## Final demonstration

The presentation follows the learner journey, the tutor workspace, and the database behind them. This is the walkthrough order; actual verification evidence is recorded separately below.

| Part | Time | Screens and focus |
| --- | --- | --- |
| 1–2. Introduction and navigation | 0:00–2:30 | Homepage, purpose, adult audience, and navigation |
| 3. Authentication and profiles | 2:30–3:15 | Registration, email verification, prepared sign-in, profile settings, and saved profile/role records |
| 4. Student discovery and booking | 3:15–5:30 | Dashboard, tutor search, public profile, explainable matching, and a saved booking request |
| 5. Tutor and session management | 5:30–7:30 | Tutor Studio, availability, session goals/agenda/recap, and assignments shared with the student |
| 6. Learning support | 7:30–9:15 | Assessments, study plans, milestones, progress, AI assistant, and reviews for completed sessions |
| 7. Administration and responsive design | 9:15–10:00 | Authorized administration, notifications, and responsive layout |
| 8. Database and backend integration | 10:00–11:00 | Supabase bookings table → Schema Visualizer → Row-Level Security policies; show participant references and relationships |
| 9. Technology and technical challenges | 11:00–12:15 | GitHub repository → architecture; explain the stack, role boundaries, scheduling constraints, and sprint-based integration |
| 10. Conclusion | 12:15–13:00 | Return to the homepage and summarize the connected tutoring and learning experience |

New bookings are **unpaid reservation requests**. Payment and checkout are unavailable; requesting a booking does not charge the student or confirm a lesson. Prepared confirmed/completed sessions are demonstration fixtures, not evidence of payment processing. Direct chat, peer skill swaps, native video, and guardian workflows are outside the product baseline.

## Technology and architecture

Tutor Plus is a **Next.js modular monolith**: one application organized into feature-owned domain services. React and TypeScript provide the interface; Server Actions and Route Handlers connect submitted intent to validation, authorization, and persistence.

| Layer | Implementation |
| --- | --- |
| Application | Next.js App Router, React, TypeScript |
| Identity | Supabase Auth; application profiles and database-backed capabilities |
| Persistence | Supabase PostgreSQL; versioned SQL migrations, foreign keys, transactions, constraints, grants, and RLS |
| Private files | Supabase Storage with authorized uploads and downloads |
| Hosting | Vercel application deployment and Supabase managed services |
| AI | Server-only OpenRouter adapter for the learning assistant and learning-progress summaries |
| Notifications | Transactional notification outbox, authenticated worker, Resend adapter, and scheduled retry processing |
| Validation | Vitest, Playwright, TypeScript, ESLint, and SQL policy/concurrency checks |

```text
Student / Tutor / Administrator browser
                    |
                    v
Next.js routes, Server Actions, and Route Handlers
                    |
                    v
Domain services: validation, role, ownership, and state checks
                    |
                    v
Supabase PostgreSQL: transactions, foreign keys, constraints, RLS

Separate server adapters: Auth / Storage / AI / email / geocoding
```

### Data relationships and access control

- Managed `auth.users` holds identities; `profiles` holds application profile data; `user_roles` holds capabilities. User-editable metadata is not authorization authority.
- `bookings` references the student profile, tutor profile, and subject. Learning records connect to the relevant participants and tutoring activities through foreign keys.
- Normal operations use user-scoped database clients. Server authorization and RLS protect private records; public tutor views exclude private contact, meeting, and learning information.
- Reservation operations revalidate availability transactionally. PostgreSQL exclusion constraints prevent overlapping active tutor reservations, including their blocking intervals.
- UTC instants and IANA time zones support scheduling; monetary values use integer minor units and currency codes.
- Tutor matching uses transparent rules and explanations. It is separate from generative AI. AI output is guidance that must be checked against its sources; it does not establish mastery or change learning records automatically.

The [architecture document](docs/architecture/ARCHITECTURE.md) preserves the original September design proposal. Its future-tense technology choices are historical; the implementation and release evidence govern current behavior.

## Implementation and verification status

The published application has a November 9, 2026 Sprint 4 release covering the fourteen non-payment modules. The [hosted release record](docs/evidence/SPRINT4_LIVE_RELEASE.md) documents the deployment, browser observations, uploads, access boundaries, AI checks, desktop fixes, and shared learning catalog. These are dated results, not a claim that every workflow was rerun for this README update.

The release record includes 66 core desktop/phone browser observations, private file boundary checks, and later targeted AI and desktop workflow checks. The learning catalog was populated with twelve attributed resources and three original calculus assessment templates. Review the linked evidence for the exact tested states and limits.

**December 1 local follow-up:** the local evidence record reports 257 passing unit tests, typecheck/lint/build checks, full SQL replay/regressions, and the independent-client booking race for detailed booking notifications and immediate dispatch. Two notification migrations were applied to the hosted database, and recovery of one existing reservation produced Student/Administrator provider delivery confirmation and Tutor provider acceptance. The corresponding application changes remain uncommitted and undeployed; a fresh production browser booking through that fast path has not been verified. Those local changes are not included in the published source by this README update.

Remaining limits:

- Payments and checkout are excluded.
- City/postal geocoding awaits Mapbox configuration; virtual tutor discovery remains separate from that dependency.
- AI responses depend on provider availability and quotas and require source review.
- Provider acceptance, provider delivery, and a message being read in an inbox are distinct outcomes. A manually successful job does not establish ongoing scheduled delivery.
- Demo scripts and sample learning records do not replace acceptance evidence or prove real academic improvement.

## Run locally

Use **Node.js 22 or newer**, npm, and a disposable Supabase project for development and tests. Keep credentials in ignored environment files; never commit provider keys or account passwords.

```sh
npm ci
cp .env.example .env.local
```

Configure the environment using the [Sprint 4 runtime guide](docs/sprint4/RUNTIME_SETUP.md). With the Supabase CLI and its container runtime available, start the complete local stack and apply all migrations:

```sh
supabase start
supabase migration up --local
npm run dev
```

Use the complete `supabase/migrations/` chain for the checked-out source. Historical standalone Sprint 2/3 SQL exports do not contain the later learning and platform modules. Storage is required for assignment files, preparation attachments, and private profile photos.

For an optimized non-IDE run:

```sh
./scripts/build.sh
npm start -- --hostname 127.0.0.1 --port 3000
```

### Checks

```sh
npm run check
npm run test:integration
npm run test:e2e
```

`npm run check` runs TypeScript, ESLint, Prettier, and unit tests. Integration and browser tests need the configured services and disposable identities. Consult the runtime guide and acceptance register before running database-dependent tests; skipped tests do not establish passing behavior.

## Project documentation

| Purpose | Source |
| --- | --- |
| Hosted release, checks, and limitations | [Sprint 4 live release](docs/evidence/SPRINT4_LIVE_RELEASE.md) |
| Environment and runtime setup | [Sprint 4 runtime guide](docs/sprint4/RUNTIME_SETUP.md) |
| Requirements and implementation coverage | [Implementation tracker](docs/planning/IMPLEMENTATION_ORCHESTRATION.md), [acceptance register](docs/testing/SPRINT4_ACCEPTANCE.md) |
| Independent local verification | [Sprint 4 verifier](docs/evidence/SPRINT4_VERIFIER.md) |
| Original architecture and database design | [Architecture](docs/architecture/ARCHITECTURE.md), [database dictionary](docs/architecture/SPRINT2_DATABASE.md) |
| Source precedence and scope | [Source review](docs/planning/SOURCE_REVIEW.md), [traceability](docs/planning/TRACEABILITY.md) |
| Earlier implementation handoff | [Sprint 3 handoff](docs/sprint3/IMPLEMENTATION_HANDOFF.md) |
| Editable diagrams and review states | [Diagram guide](docs/diagrams/README.md), [diagram review](docs/diagrams/REVIEW.md) |

Development proceeded through iterative sprints. Earlier plans and reports remain as historical records; their planned features and submission gates must not be read as current implementation results or confirmed grades.

## Repository layout

```text
src/app/                Pages, Server Actions, and API routes
src/components/         Shared interface components
src/domains/            Feature services, policies, and validation
src/lib/                Supabase and shared infrastructure adapters
supabase/migrations/    Versioned database schema and policies
supabase/tests/         Database regression checks
scripts/                Build, verification, seed, and report tools
tests/                  Unit, integration, and browser tests
docs/                   Architecture, planning, reports, and evidence
sql/                    Historical standalone schema exports
```

Original course documents, local reports, demo credentials, and generated private artifacts are not intended for public source control.
