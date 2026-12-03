# Tutor Plus architecture

Tutor Plus uses **React and TypeScript with Next.js** for the application, **Supabase** for PostgreSQL, authentication, and file storage, and **Vercel** for application hosting.

## Logical architecture

Tutor Plus is a **modular monolith**: one application, organized into modules with clear responsibilities.

```mermaid
flowchart TD
    A[User opens a page or submits a form] --> B[Next.js page or server action]
    B --> C[Feature service checks input and permissions]
    C --> D[Supabase PostgreSQL reads or saves records]
```

| Area | Responsibility |
| --- | --- |
| Interface | Displays pages, forms, and saved information |
| Feature services | Handle profiles, bookings, learning activities, and other application rules |
| Database | Stores records and enforces relationships and access policies |

**Example:** a student requests a booking. The server checks the request, and a database function validates the schedule and saves the reservation. The bookings page then reads the saved record.

The code follows the same organization: pages in `src/app`, shared interface elements in `src/components`, feature services in `src/domains`, and database changes in `supabase/migrations`.

## Identity, roles, and sessions

**Supabase Auth identifies the signed-in user.** The `profiles` table stores application profile information, and `user_roles` stores Student, Tutor, and Administrator capabilities. One account can have both Student and Tutor capabilities.

The server checks the current user, account status, and required permissions. Database **Row-Level Security (RLS)** adds another layer of access control.

For example, the `bookings_read` policy allows an active booking participant to read the booking: either its student or the account that owns its tutor profile. Being a tutor alone does not give access to every student's bookings.

## Transactional business invariants

These are **rules the database enforces when records change**.

| Rule | How it is enforced |
| --- | --- |
| A booking refers to an existing student, tutor, and subject | Foreign keys connect the records |
| The tutor offers the selected subject | The tutor-and-subject pair must exist in `tutor_subjects` |
| A session ends after it starts | A database check validates the times |
| Active reservations cannot overlap for the same tutor or student | Exclusion constraints reject conflicting time ranges |

The application also checks availability and booking state. The database provides the final check, including when two users request a conflicting time at once.

Session times are stored as time-zone-aware timestamps and displayed in the viewer's time zone. Booking requests and payment completion are separate: live Stripe checkout is outside the demonstrated implementation, while a gated demo-only confirmation path (`ENABLE_DEMO_BOOKING_CONFIRM=true`) lets participants confirm a `payment_pending` reservation through the server-side `prepare_booking_payment` and `apply_verified_payment_event` provider boundary.

## Database relationships

In `bookings`, the main fields to follow are:

| Field | Meaning |
| --- | --- |
| `student_id` | Links to the student's record in `profiles` |
| `tutor_id` | Links to the tutor's listing in `tutor_profiles` |
| `subject_id` | Links to the selected entry in `subjects` |
| `starts_at` | Stores the scheduled start time |
| `status` | Records the booking's current stage |

Assignments, assessments, reviews, and session records have their own relationships to users and relevant learning activities. They are separate records rather than additional fields in one large bookings table. In addition, `public.onboarding_diagnostic_results` (`supabase/migrations/202612030001_onboarding_diagnostics.sql`, backed by `src/domains/learning/diagnostic-bank.ts` and `src/domains/learning/onboarding-diagnostics.ts`) stores optional per-subject student diagnostics taken at `/assessments/diagnostic` and surfaces them as tutor diagnostic context on `/bookings/[bookingId]`, `/sessions/[bookingId]`, `/tutor-studio`, and `/assessments`.

## Technical reference

The [versioned migrations](../../supabase/migrations) define the schema and policies. [Domain services](../../src/domains) implement the application rules. The [runtime guide](../sprint4/RUNTIME_SETUP.md) covers environment setup.

The earlier [September architecture proposal](ARCHITECTURE.md) is retained as a historical design document. This overview describes the implemented structure without treating every originally proposed integration as completed.
