# Final demonstration: database, technology, and conclusion

Use this guide for **10:00–13:00** of the demonstration. The quoted text is the spoken script; the short directions identify what to show.

## Before recording

Open these tabs in order:

1. Supabase Table Editor → `public.bookings`, with one prepared demo booking visible.
2. Supabase Schema Visualizer, centered on `bookings`, `profiles`, `tutor_profiles`, and `subjects`.
3. Supabase database policies, filtered to `bookings`.
4. [GitHub repository](https://github.com/addiee13/tutor-plus), with the README visible.
5. [Architecture overview](../architecture/OVERVIEW.md).
6. [Tutor Plus homepage](https://tutor-plus.me).

Use a saved booking from the demonstration so the audience can recognize its time and status. Keep account details and project settings out of view. Use the database policy screen to explain the rule; the privileged Table Editor itself is not a demonstration of a student's restricted access.

## Part 8: Database and backend integration

**10:00–11:00**

### Show one saved booking

Point to `student_id`, `tutor_id`, `subject_id`, `starts_at`, and `status`.

> “Behind the pages we've shown is a PostgreSQL database hosted through Supabase. This booking stores the student, tutor, subject, scheduled time, and current status. The application reads these saved records to display bookings in the appropriate user's account.”

### Show the table relationships

Switch to the Schema Visualizer. Point only to the three relationship lines from `bookings`; leave the rest of the schema in the background.

> “These lines show the relationships between our tables. A booking links to an existing student profile, tutor profile, and subject. Foreign keys keep those references valid. Our other learning features also use connected records.”

### Show the access policy

Open `bookings_read` in the policies list. There is no need to expand its helper function during the recording.

> “We also use Row-Level Security. This policy restricts booking reads to the student involved or the tutor who owns the listing. Server-side permission checks provide another layer of access control.”

## Part 9: Technology stack and technical challenges

**11:00–12:15**

### Show GitHub and the README

Point to `src`, `supabase`, `tests`, and `docs`. Then show the README's **Technology stack** table.

> “Tutor Plus uses React and TypeScript, with Next.js as the application framework. Supabase provides our PostgreSQL database, authentication, and file storage, while Vercel hosts the application. Our repository contains the application code, database migrations, tests, and documentation.”

### Show “Logical architecture”

Open the architecture overview and leave its simple diagram visible.

> “We organized the project as a modular monolith. That means one application, divided into modules for features such as profiles, bookings, and learning activities. The server checks input and permissions before reading or updating database records.”

### Show “Identity, roles, and sessions”

Scroll until the heading and its first two paragraphs are visible.

> “One challenge was supporting different user responsibilities. We store account capabilities in the database and check them on the server. Database policies also restrict which records each user can access.”

### Show “Transactional business invariants”

Keep the rules table visible; do not open SQL files.

> “Another challenge was preventing overlapping bookings. The application checks availability, and database constraints reject conflicting active reservations. Our sprint process helped us build, test, and integrate these features gradually.”

## Part 10: Conclusion

**12:15–13:00**

Return to the Tutor Plus homepage and keep the main headline visible.

> “Tutor Plus brings tutoring and structured learning support into one place for adult learners, tutors, and administrators.
>
> “In this demonstration, we explored account management, tutor discovery, booking requests, learning activities, progress tracking, AI-assisted learning, and administrative tools. We also showed the saved database records, relationships, and access controls behind those features.
>
> “Our goal is to make learning more organized and to support students beyond individual tutoring sessions.
>
> “On behalf of Group 11, thank you for watching our final project demonstration.”

## Keep the explanation aligned with the screen

- Describe the booking status actually visible. A pending request is not a paid or confirmed session.
- The `tutor_id` points to `tutor_profiles`; that listing connects to the tutor's account.
- Describe AI output as learning guidance. It does not establish mastery or automatically change learning records.
- In the conclusion, name only the features actually shown earlier in the recording.
- Rehearse the tab changes once. The timestamps are targets, not measured speaking durations.
