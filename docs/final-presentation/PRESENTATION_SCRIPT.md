# Tutor Plus — Final Project Video Demo Script (8–12 Minutes)

**Course:** Software Engineering, Fall 2026 · **Instructor:** Dr. Tushara Sadasivuni · **Client:** Group 8  
**Team (Group 11):** Adam Dalwai · Edu M. Okpok · Shadmaan Akhand · Kien Duong · Nikhil Rodrigo  
**Live Application:** `https://tutor-plus.me` (Next.js App Router on Vercel + Supabase PostgreSQL/Auth/Storage + OpenRouter + Resend)

---

## Pre-Recording Checklist (5 Minutes Before Recording)

1. **Two active, non-banned accounts** pre-staged in two separate browser profiles (Chrome Profile 1 = Student, Chrome Profile 2 = Tutor):
   - Note: `sprint3.*` fixture accounts are banned in production and the demo quick-login helper is disabled on `/login`. Sign in with real active Student and Tutor accounts (or use browser password autofill).
2. **Supabase SQL Editor tab** open with `docs/final-presentation/DEMO_PROOF_2026-11-09.sql` preloaded (read-only queries across all sprint tables).
3. **Environment verified**:
   - `ENABLE_DEMO_BOOKING_CONFIRM=true` set on the target demo environment so `"Confirm demo booking"` transitions `payment_pending` bookings to `confirmed`.
   - `OPENAI_API_KEY`, `OPENAI_BASE_URL=https://openrouter.ai/api/v1`, `OPENAI_MODEL=nvidia/nemotron-3.5-lightning:free` configured for `/assistant` and `/progress`.
   - `RESEND_API_KEY` and `PLATFORM_JOB_SECRET` configured for booking confirmation emails.
4. **Clean browser**: close unrelated tabs, hide bookmarks bar if needed, and keep zoom at 100%–110% for readability.

---

## Run of Show (Target: ~10 Minutes)

| Segment | Time | Focus | Rubric / Feature Coverage |
| --- | --- | --- | --- |
| 1. Intro & Homepage | 0:00–1:00 | Team intro, `/` landing page, public navigation | Team, project overview, UI design |
| 2. Backend-to-Frontend DB Tour | 1:00–2:30 | Supabase tables → `src/domains/*` → Frontend UI | PostgreSQL schema, table population, RLS |
| 3. Login & Onboarding Diagnostic | 2:30–4:00 | `/login`, `/dashboard`, `/assessments/diagnostic` | Auth, **Insert** (`onboarding_diagnostic_results`) |
| 4. Search & Explainable Matching | 4:00–5:15 | `/tutors`, `/matching`, `/tutors/[tutorId]` | **Search** (filters, PostGIS/availability, ranking) |
| 5. Booking & Dummy Payment Confirm | 5:15–6:45 | Request booking → `"Confirm demo booking"` → `/bookings/[bookingId]` | **Insert** (`bookings`) + **Update** (`payments`, `confirmed`) |
| 6. Tutor Context & Session Workspace | 6:45–8:15 | Tutor profile: `/tutor-studio`, `/bookings/[id]`, `/sessions/[id]` | **Update** (`session_plans` goals/agenda), tutor diagnostic context |
| 7. Learning, Progress & AI | 8:15–9:30 | `/progress` AI summary, `/resources`, `/assistant`, `/reviews` | OpenRouter AI, trigger-computed ratings |
| 8. Tech Highlights & Wrap-Up | 9:30–10:30 | Architecture, constraints, test suite (`273/273`), closing | Technical depth & summary |

---

## Detailed Script

### 1. Team Intro & Homepage (`0:00–1:00`)

**Screen:** `https://tutor-plus.me/` (Landing page, signed out).

**Action:**
- Show the hero section, student/tutor overview sections, and top navigation (`Find a tutor`, `For students`, `For tutors`, `Sign in`, `Get started`).
- Briefly open `/tutors` while signed out to show `DiscoveryHeader` keeps public discovery accessible.

**Say:**
> “Hello everyone, we are **Group 11**—Adam Dalwai, Edu M. Okpok, Shadmaan Akhand, Kien Duong, and Nikhil Rodrigo—presenting **Tutor Plus**, built for Software Engineering Fall 2026 with Group 8 as our client and Dr. Tushara Sadasivuni as our instructor.
> Tutor Plus is a full-stack tutoring platform for adult learners, independent tutors, and administrators. On our homepage, visitors can explore how the platform connects tutor discovery, structured session preparation, diagnostic assessments, and progress tracking before signing in.”

---

### 2. Backend-to-Frontend Table Population (`1:00–2:30`)

**Screen:** Supabase Dashboard → SQL Editor (`docs/final-presentation/DEMO_PROOF_2026-11-09.sql`, Query 1) + brief glance at `supabase/migrations/`.

**Action:**
- Run Query 1 in `DEMO_PROOF_2026-11-09.sql` to show live row counts across all sprint tables (`profiles`, `tutor_profiles`, `availability_rules`, `bookings`, `payments`, `session_plans`, `onboarding_diagnostic_results`, `assessments`, `assessment_attempts`, `study_plans`, `reviews`, `resources`, `notifications`).
- Explain how server-side domain services (`src/domains/auth`, `marketplace`, `bookings`, `sessions`, `learning`, `platform`) query Supabase PostgreSQL under Row-Level Security (RLS) to populate each Next.js App Router page.

**Say:**
> “Before walking through the user flows, let’s look at how our PostgreSQL database in Supabase populates the frontend. Across our versioned migrations, we have normalized tables for identity (`profiles`, `user_roles`), discovery (`tutor_profiles`, `subjects`, `availability_rules`), transactions (`bookings`, `payments`, `payment_events`), session collaboration (`session_plans`, `session_recaps`), diagnostics and learning (`onboarding_diagnostic_results`, `assessments`, `study_plans`), and reputation/platform feeds (`reviews`, `resources`, `notifications`).
> Every page in our Next.js App Router calls server-side domain services that enforce authorization and PostgreSQL Row-Level Security—so the UI only ever renders records the signed-in user is permitted to see.”

---

### 3. Student Login & Optional Onboarding Diagnostic (`2:30–4:00`)

**Screen:** Chrome Profile 1 (Student) → `/login` → `/dashboard` → `/assessments/diagnostic`.

**Action:**
1. Sign in as the active Student account on `/login`.
2. On `/dashboard`, point out the role-aware `AppHeader` (`Overview`, `My profile`, `Find a tutor`, `Bookings`, `Learning`, `Resources`, `Reviews`, `Updates`) and the **“Optional: Share your subject level with tutors”** card.
3. Click through to `/assessments/diagnostic`, select **Math** (or another subject), answer the 5 multiple-choice questions, and submit.
4. Show the immediate server-scored result (`Foundations` / `Developing` / `Proficient` / `Advanced`, percentage, and per-topic breakdown) and reload or switch to Supabase SQL Editor (Query 2) to show the new `public.onboarding_diagnostic_results` row (**Insert**).

**Say:**
> “I’m signing in as a student. On the dashboard, new learners see an optional 2-minute diagnostic assessment card. Taking this diagnostic isn’t required to browse or book, but it gives tutors immediate context on the student’s starting level and topic strengths before the first lesson.
> Let’s complete the 5-question Math diagnostic. When I submit, the server scores the responses against our protected answer bank—the answer keys are never sent to the client—and persists the result to `onboarding_diagnostic_results` in PostgreSQL. Now the student has a clear level badge and topic breakdown, and can jump straight to finding a tutor for that subject.”

---

### 4. Search & Explainable Tutor Matching (`4:00–5:15`)

**Screen:** `/tutors` → `/matching` → `/tutors/[tutorId]`.

**Action:**
1. On `/tutors`, filter by **Subject** (e.g., `Math`), **Budget**, and **Teaching mode** (`Virtual`) (**Search**).
2. Open `/matching` briefly to show explainable match factors (subject fit, availability, rate, mode).
3. Click into a published tutor’s profile (`/tutors/[tutorId]`) showing bio, subjects, hourly rate, and reviews.

**Say:**
> “Next, let’s search for a tutor. On `/tutors`, students can filter published listings by subject, budget, teaching mode, and availability. We also provide explainable matching at `/matching`, which ranks eligible tutors using transparent, versioned scoring factors rather than opaque black-box scores. Opening a tutor’s profile shows their subjects, hourly rate, and verified student reviews.”

---

### 5. Booking Request & Gated Dummy Payment Confirmation (`5:15–6:45`)

**Screen:** `/bookings` (or `/tutors/[tutorId]`) → `/bookings/[bookingId]`.

**Action:**
1. Select the tutor, subject, teaching mode (`Virtual`), and an open time slot, add optional booking notes, and click **Request booking** (**Insert** into `bookings` as `payment_pending`).
2. Show the new reservation in `pending` status with its hold expiration and price breakdown.
3. Click **Confirm demo booking** (our gated dummy payment module enabled via `ENABLE_DEMO_BOOKING_CONFIRM=true`).
4. Show the booking transition to **Confirmed**, with the **Paid · Demo** summary and unlocked **Open session workspace →** button.
5. Briefly run Query 3 in `DEMO_PROOF_2026-11-09.sql` to show the `bookings` row (`confirmed`) and `payments` row (`paid`).

**Say:**
> “Let’s book an open slot with this tutor. Submitting the request runs a transactional PostgreSQL RPC with an exclusion constraint so two students can never double-book the same tutor or time range. Initially, the booking is saved as `payment_pending` with a 15-minute hold.
> Because live Stripe checkout is outside our demo scope, we built a gated dummy payment confirmation flow (`ENABLE_DEMO_BOOKING_CONFIRM`). Clicking **Confirm demo booking** invokes our server-only payment boundary (`prepare_booking_payment` and `apply_verified_payment_event`), creates the `payments` record, attaches a virtual meeting link, and transitions the booking to `confirmed`—unlocking the session workspace.”

---

### 6. Tutor View: Studio, Diagnostic Context & Session Workspace (`6:45–8:15`)

**Screen:** Chrome Profile 2 (Tutor) → `/tutor-studio` → `/bookings/[bookingId]` → `/sessions/[bookingId]`.

**Action:**
1. Switch to the Tutor browser profile and open `/tutor-studio`. Point out profile/availability management and the **Diagnostic Assessments & Student Readiness** section showing booked students’ onboarding diagnostic levels.
2. Open the newly confirmed booking (`/bookings/[bookingId]`) and `/sessions/[bookingId]`.
3. Highlight the **Student Diagnostic Context** panel (showing the student’s Math diagnostic score and topic breakdown from Step 3!).
4. Have the Student save **Goals & Questions** on `/sessions/[bookingId]` (**Update** `session_plans`), then refresh the Tutor view to show the student’s goals appear read-only for the tutor while the tutor saves an **Agenda** (**Update** `session_plans`).

**Say:**
> “Now let’s switch to the Tutor’s view. In **Tutor Studio**, tutors manage their public listing, subjects, weekly availability, and can also see a **Diagnostic Assessments & Student Readiness** overview for their booked students.
> Opening the newly confirmed booking and its **Session Workspace**, the tutor immediately sees the **Student Diagnostic Context** panel—the exact score and topic-by-topic breakdown from the student’s onboarding diagnostic. On `/sessions/[bookingId]`, the student shares their lesson goals and questions, and the tutor writes the session agenda. PostgreSQL RLS and column-level permissions ensure each side can only edit their own fields.”

---

### 7. Learning Progress, AI Assistant & Reviews (`8:15–9:30`)

**Screen:** Chrome Profile 1 (Student) → `/progress` → `/resources` → `/assistant` → `/reviews`.

**Action:**
1. On `/progress`, show the topic records, charts, and click **Generate AI progress summary** (powered by OpenRouter). Point out the source citations and draft-only caveat.
2. Open `/resources` and click **Discuss a learning question with the assistant →** (`/assistant`), optionally selecting a resource, and ask a short question (e.g., `"Explain how to factor x^2 - 5x + 6"`). Show the live AI response.
3. Briefly visit `/reviews` to show how completed sessions can be reviewed once, updating `tutor_rating_summaries` via database trigger.

**Say:**
> “After sessions and assessments, students track their evidence on `/progress`. Both our **AI Progress Summary** and our **Learning Assistant** (`/assistant`) use a shared server-side OpenRouter adapter with per-user daily quotas, audit logging in `private.assistant_requests`, and explicit source citations so AI suggestions never overwrite human-confirmed mastery. Finally, `/reviews` ties ratings directly to completed bookings using database triggers.”

---

### 8. Technical Highlights & Wrap-Up (`9:30–10:30`)

**Screen:** Return to `/dashboard` or `README.md` / terminal test summary.

**Say:**
> “To summarize our architecture: Tutor Plus is a modular Next.js 16 and TypeScript monolith deployed on Vercel, backed by Supabase PostgreSQL with PostGIS, Row-Level Security, and GiST exclusion constraints for double-booking prevention. All 21 unit test suites (273 tests), TypeScript checks, linting, and production builds pass cleanly.
> Thank you for watching—we are Group 11, and that is Tutor Plus.”
