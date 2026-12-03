# Tutor Plus Documentation & Grader Index

This index points to the canonical engineering, architecture, database, testing, and presentation documents for **Tutor Plus** (Group 11, Software Engineering Fall 2026).

## Canonical Documents

| Area | Document | Purpose |
| --- | --- | --- |
| **Software Design Document (SDD)** | [`TutorPlus_SDD_v1_1.pdf`](TutorPlus_SDD_v1_1.pdf) | Complete system design specification |
| **System Architecture** | [`architecture/OVERVIEW.md`](architecture/OVERVIEW.md) | Request flow, roles, module boundaries, and runtime overview |
| **Architecture & Class Design** | [`architecture/ARCHITECTURE.md`](architecture/ARCHITECTURE.md), [`architecture/CLASS_DESIGN.md`](architecture/CLASS_DESIGN.md) | Domain layering and class responsibilities |
| **Database Design & Schema** | [`architecture/DATABASE_DESIGN.md`](architecture/DATABASE_DESIGN.md), [`architecture/SPRINT2_DATABASE.md`](architecture/SPRINT2_DATABASE.md) | PostgreSQL schema, RLS policies, RPCs, and `onboarding_diagnostic_results` |
| **Diagrams (ERD, Class, Sequence, Use Case)** | [`diagrams/README.md`](diagrams/README.md) | PlantUML & Draw.io sources and rendered diagrams |
| **Requirements & Traceability** | [`planning/TRACEABILITY.md`](planning/TRACEABILITY.md), [`planning/CLIENT_REQUIREMENTS.md`](planning/CLIENT_REQUIREMENTS.md) | Requirement-to-implementation-to-test matrix |
| **Runtime & Environment Setup** | [`sprint4/RUNTIME_SETUP.md`](sprint4/RUNTIME_SETUP.md) | Local/hosted Supabase, OAuth, Resend, OpenRouter, Mapbox, and demo flags |
| **Testing & Acceptance** | [`testing/SPRINT4_ACCEPTANCE.md`](testing/SPRINT4_ACCEPTANCE.md), [`sprint4/SECTION10_TESTING.md`](sprint4/SECTION10_TESTING.md) | Unit, integration, SQL regression, and E2E acceptance evidence |
| **Release & Verification Evidence** | [`evidence/SPRINT4_LIVE_RELEASE.md`](evidence/SPRINT4_LIVE_RELEASE.md), [`evidence/BOOKING_EMAILS_2026-12-01.md`](evidence/BOOKING_EMAILS_2026-12-01.md) | Live deployment and feature verification logs |
| **Final Presentation & Demo Script** | [`final-presentation/PRESENTATION_SCRIPT.md`](final-presentation/PRESENTATION_SCRIPT.md), [`final-presentation/DEMO_PROOF_2026-11-09.sql`](final-presentation/DEMO_PROOF_2026-11-09.sql) | Live demo walkthrough and backend-to-frontend DB proof queries |

## Directory Map

- `architecture/` — System overview, class design, and database design
- `diagrams/` — PlantUML/Draw.io diagram sources (`source/`), rendered assets (`rendered/`), and verification tools
- `planning/` — Client requirements, sprint plans, and traceability matrix
- `sprint2/`, `sprint3/`, `sprint4/` — Sprint-by-sprint specs, use cases, runtime setup, and validation records
- `testing/` & `evidence/` — Acceptance criteria, test logs, and live release evidence
- `final-presentation/` — Team/feature summary, presentation script, run-of-show, and SQL proof queries
