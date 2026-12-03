# Tutor Plus

**Tutoring and structured learning, connected.**

Tutor Plus is a full-stack tutoring platform for adult learners, independent tutors, and administrators. It brings tutor discovery, scheduling, session preparation, assignments, and academic progress into one shared learning experience.

[Visit Tutor Plus](https://tutor-plus.me) · [Documentation index](docs/README.md) · [Architecture overview](docs/architecture/OVERVIEW.md) · [Getting started](#getting-started)

## Features

### For students

- **Tutor discovery:** browse published profiles and filter by subject, budget, availability, and tutoring format.
- **Explainable matching:** compare recommendations with visible eligibility and ranking factors.
- **Booking requests:** choose available session times with time zone support, track reservation status, and (when `ENABLE_DEMO_BOOKING_CONFIRM=true`) complete a gated dummy payment confirmation flow on `/bookings` and `/bookings/[bookingId]`.
- **Onboarding diagnostic assessments:** optionally take a self-serve, 5-question per-subject diagnostic check (`/assessments/diagnostic`) before or after booking to receive an immediate score and topic breakdown.
- **Session workspace:** share learning goals and questions, access tutor recaps, and maintain private reflections.
- **Learning activities:** complete diagnostic assessments and assignments, receive feedback, and follow study plans and milestones.
- **Progress tracking:** explore dated learning evidence, completed activities, and tutor observations.
- **AI learning support:** ask questions with learning-resource context and generate summaries of saved progress.
- **Reviews and resources:** review completed sessions and explore attributed educational materials.

### For tutors

- **Tutor Studio:** manage public profiles, qualifications, subjects, hourly rates, and teaching preferences.
- **Availability management:** configure weekly schedules and exceptions for student booking requests.
- **Session coordination:** prepare agendas, record delivery, and publish structured recaps.
- **Assessment and assignment management:** create practice activities, evaluate submissions, and provide feedback.
- **Student diagnostic context:** review booked students’ onboarding diagnostic scores and topic breakdowns directly on `/tutor-studio`, `/bookings/[bookingId]`, `/sessions/[bookingId]`, and `/assessments`.
- **Shared learning plans:** guide students through goals, milestones, and recorded learning observations.

### For administrators

- **Account management:** oversee user accounts and application capabilities.
- **Safety and moderation:** review reports and manage moderation workflows.
- **Learning catalogs:** maintain resources, assessment templates, and badges.
- **Platform operations:** manage matching settings and inspect operational records through audited tools.

The interface adapts to desktop and mobile screens. One account can hold both Student and Tutor capabilities, with separate authorization for administrative tools.

## Technology stack

| Area | Technologies |
| --- | --- |
| Application | Next.js App Router, React, TypeScript |
| Database | PostgreSQL, Supabase, PostGIS |
| Authentication | Supabase Auth |
| File storage | Supabase Storage |
| AI integration | Server-side OpenRouter adapter |
| Email | Resend |
| Animation | Motion, GSAP |
| Hosting | Vercel |
| Quality tooling | Vitest, Playwright, ESLint, Prettier |

## Architecture

Tutor Plus is one Next.js application with separate modules for accounts, profiles, bookings, and learning activities. The server checks submitted information and user permissions before reading or changing database records.

```mermaid
flowchart TD
    A[Student, Tutor, Administrator] --> B[Next.js application]
    B --> C[Feature services]
    C --> D[Supabase PostgreSQL]
```

React builds the interface, TypeScript supports the application code, and Next.js connects pages with server-side actions. Supabase supplies the database, authentication, and file storage. Vercel hosts the application.

Read the [architecture overview](docs/architecture/OVERVIEW.md) for the request flow, account roles, and booking rules.

### Data and security

- **Managed identity:** Supabase Auth manages identities, while `profiles` and `user_roles` store application data and capabilities.
- **Layered authorization:** server-side role and ownership checks work alongside PostgreSQL Row-Level Security and least-privilege grants.
- **Relational integrity:** foreign keys connect bookings, participants, subjects, and learning activities.
- **Consistent scheduling:** transactional booking validation and exclusion constraints protect against overlapping active reservations.
- **Private learning records:** participant access controls protect submissions, meeting details, and personal reflections.
- **Server-side integrations:** provider credentials stay on the server, behind dedicated adapters.

## Getting started

### Prerequisites

- Node.js 22 or newer and npm
- Supabase CLI
- A Docker-compatible container runtime for the local Supabase stack

### Installation

```sh
git clone https://github.com/addiee13/tutor-plus.git
cd tutor-plus
npm ci
cp .env.example .env.local
```

### Environment configuration

**Option A — Local Supabase stack (Docker required):**

```sh
supabase start
supabase migration up --local
```

**Option B — Hosted Supabase project (no local Docker required):**

Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, and `NEXT_PUBLIC_SITE_URL` in `.env.local` to point at your linked Supabase project (with migrations applied via `supabase db push`).

#### External API keys & optional configuration

All external integrations stay server-side behind adapters and degrade gracefully when optional keys are omitted:

| Variable(s) | Purpose | When omitted |
| --- | --- | --- |
| `OPENAI_API_KEY`, `OPENAI_BASE_URL`, `OPENAI_MODEL`, `ASSISTANT_*` | AI learning assistant (`/assistant`) & progress summaries (`/progress`) | AI panels show as unconfigured; rest of app works normally |
| `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `RESEND_WEBHOOK_SECRET` | Transactional emails & Resend delivery webhook (`/api/webhooks/resend`) | Email dispatch/webhook returns not-configured without crashing bookings |
| `MAPBOX_ACCESS_TOKEN` | Server-side city/postal geocoding for tutor service areas | Geocoding returns `not_configured`; virtual search & non-radius filters still work |
| `PLATFORM_JOB_SECRET` | Bearer secret for `/api/jobs/booking-reminders` & `/api/jobs/notification-outbox` | Job endpoints reject unauthorized calls (`403`) |
| `ENABLE_DEMO_BOOKING_CONFIRM` | Set `true` to enable the gated dummy payment & booking confirmation UI (`/bookings`, `/bookings/[bookingId]`) | Disabled (`false`); bookings remain `payment_pending` without a payment provider |

#### Seeding & initial admin bootstrap

- **Bootstrap initial admin:** set `BOOTSTRAP_ADMIN_USER_ID` in `.env.local` and run `npm run bootstrap:admin`.
- **Seed starter learning catalog:** `node --env-file=.env.local scripts/seed-learning-catalog.mjs --admin-user-id <ADMIN_UUID> --apply` (preview without `--apply`).

Keep privileged keys server-side and environment files outside source control. See the [runtime guide](docs/sprint4/RUNTIME_SETUP.md) for full service configuration, account setup, and integration details.

### Development

```sh
npm run dev
```

Open [localhost:3000](http://localhost:3000).

### Production build

```sh
npm run build
npm start
```

## Development commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` | Create an optimized production build |
| `npm start` | Serve the production build |
| `npm run check` | Run type checking, linting, formatting checks, and unit tests |
| `npm test` | Run unit tests |
| `npm run test:integration` | Run integration tests against configured services |
| `npm run test:e2e` | Run Playwright browser tests |
| `npm run format` | Format the repository with Prettier |

Integration and browser tests use dedicated test accounts and environment settings described in the runtime guide. Database migrations and regression checks are maintained under `supabase/`.

## Project structure

```text
src/
  app/                  Pages, Server Actions, and API routes
  components/           Shared interface components
  domains/              Feature services, policies, and validation
  lib/                  Shared infrastructure and Supabase adapters
supabase/
  migrations/           Versioned schema, functions, and access policies
  tests/                Database regression checks
tests/                  Unit, integration, and browser tests
scripts/                Build, verification, and data-management tools
docs/                   Architecture, requirements, and technical documentation
```

## Documentation

- [Documentation & Grader Index](docs/README.md)
- [Architecture overview](docs/architecture/OVERVIEW.md)

- [Runtime and environment setup](docs/sprint4/RUNTIME_SETUP.md)
- [Release and validation records](docs/evidence/SPRINT4_LIVE_RELEASE.md)
- [Requirements traceability](docs/planning/TRACEABILITY.md)
- [Database design](docs/architecture/SPRINT2_DATABASE.md)
- [Diagrams](docs/diagrams/README.md)

## Academic project

Developed by **Group 11** for **Software Engineering, Fall 2026**, with **Group 8** as the client group and **Dr. Tushara Sadasivuni** as the instructor. The project follows an iterative sprint-based development process, connecting requirements, design, implementation, and validation.

## Future Improvements

- Improve platform perforance
- Introduce advance analytics for student progress and tutor performance.
- Expand platform to mobile application.
