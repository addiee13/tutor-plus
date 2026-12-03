// Sprint 3 DEMO FIXTURE. Creates clearly labelled demo-only accounts and bookings so the UC-09 planner/recap and
// UC-07 review flows can be demonstrated end to end. It is NOT a payment: Stripe/checkout is not implemented, so
// each booking is confirmed by applying a "demo-fixture" event through the same server-only provider-boundary
// functions a verified webhook would use, and the already-ended booking is inserted by the database owner because
// the public booking RPC (correctly) refuses past start times. Everything else uses the real user-scoped RPCs.
//
// Usage (never commit the env file):
//   SEED_DEMO_CONFIRM=sprint3-demo node --env-file=.env.cloud scripts/seed-sprint3-demo.mjs
// The three demo-only accounts always get the documented demo password below (override with SPRINT3_DEMO_PASSWORD),
// so rerunning the script keeps the credentials printed in the Sprint 3 report valid. They hold no admin role.
// Each run reuses an upcoming booking whose planner is still empty and a completed booking that is not yet reviewed,
// creating fresh ones when the previous demo used them up.
// Optional: SEED_DB_URL=postgresql://… to target a local stack instead of the linked project (`supabase db query`).
import { randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const publishable = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
/** Documented, demo-only credential for the class walkthrough (Sprint 3 report §9). Not used by any real account. */
const DEFAULT_DEMO_PASSWORD = "TutorPlus-Demo-S3-2026!";
const password = process.env.SPRINT3_DEMO_PASSWORD || DEFAULT_DEMO_PASSWORD;
if (process.env.SEED_DEMO_CONFIRM !== "sprint3-demo") {
  throw new Error("Set SEED_DEMO_CONFIRM=sprint3-demo to create Sprint 3 demo fixture data.");
}
if (!url || !publishable || !serviceKey) throw new Error("Supabase URL, publishable key and service key are required.");
if (password.length < 12) throw new Error("SPRINT3_DEMO_PASSWORD must be at least 12 characters.");

const options = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(url, serviceKey, options);
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

const ACCOUNTS = {
  student: { email: "sprint3.student@example.com", name: "Maya Chen", role: "student" },
  tutor: { email: "sprint3.tutor@example.com", name: "Daniel Brooks", role: "tutor" },
  other: { email: "sprint3.other@example.com", name: "Riley Park", role: "student" },
};

function checked(result, step) {
  if (result.error)
    throw new Error(
      `${step} failed: ${result.error.code ?? result.error.status ?? "error"} ${result.error.message ?? ""}`,
    );
  return result.data;
}

function sql(statement) {
  const directory = mkdtempSync(join(tmpdir(), "tutorplus-seed-"));
  const file = join(directory, "fixture.sql");
  writeFileSync(file, statement, { mode: 0o600 });
  const target = process.env.SEED_DB_URL ? ["--db-url", process.env.SEED_DB_URL] : ["--linked"];
  const output = execFileSync("supabase", ["db", "query", ...target, "-f", file, "-o", "json"], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
  return JSON.parse(output.slice(output.indexOf("{"), output.lastIndexOf("}") + 1)).rows ?? [];
}

async function findUser(email) {
  for (let page = 1; page < 50; page += 1) {
    const { users } = checked(await admin.auth.admin.listUsers({ page, perPage: 200 }), "list users");
    const match = users.find((user) => user.email === email);
    if (match || users.length < 200) return match ?? null;
  }
  return null;
}

async function ensureAccount({ email, name, role }) {
  const existing = await findUser(email);
  if (existing) {
    checked(
      await admin.auth.admin.updateUserById(existing.id, { password, email_confirm: true }),
      "reset demo password",
    );
    return existing.id;
  }
  const created = checked(
    await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { display_name: name, timezone: "America/New_York", adult_attested: true, initial_role: role },
    }),
    "create demo account",
  );
  return created.user.id;
}

async function signIn(email) {
  const client = createClient(url, publishable, options);
  const session = checked(await client.auth.signInWithPassword({ email, password }), `sign in ${email}`);
  if (!session.user?.email_confirmed_at) throw new Error("Demo account is not email-confirmed.");
  return client;
}

async function confirmWithDemoPaymentEvent(bookingId) {
  const payment = checked(
    await admin.rpc("prepare_booking_payment", { booking: bookingId, request_key: `demo-fixture-pay-${bookingId}` }),
    "prepare demo payment",
  );
  checked(
    await admin.rpc("apply_verified_payment_event", {
      payment,
      event_id: `demo-fixture-evt-${bookingId}`,
      requested_state: "paid",
      occurred_at: new Date().toISOString(),
      provider_payment_id: `demo_fixture_${bookingId}`,
    }),
    "apply demo payment event",
  );
  const details = await admin.from("booking_private_details").select("booking_id").eq("booking_id", bookingId);
  if (!checked(details, "read meeting details").length) {
    checked(
      await admin.from("booking_private_details").insert({
        booking_id: bookingId,
        meeting_url: "https://meet.example.com/tutorplus-sprint3-demo",
      }),
      "add demo meeting link",
    );
  }
}

function utcSlot(daysFromToday, hour) {
  const start = new Date();
  start.setUTCHours(hour, 0, 0, 0);
  start.setTime(start.getTime() + daysFromToday * DAY);
  return { starts: start, ends: new Date(start.getTime() + HOUR) };
}

const ids = {};
for (const [key, account] of Object.entries(ACCOUNTS)) ids[key] = await ensureAccount(account);

// Tutor listing, subject, weekly availability and publication through the tutor's own RLS-scoped session.
const tutorClient = await signIn(ACCOUNTS.tutor.email);
const subject = checked(
  await tutorClient.from("subjects").select("id,name").eq("slug", "math").eq("active", true).single(),
  "read subject",
);
let tutor = checked(
  await tutorClient.from("tutor_profiles").select("id").eq("user_id", ids.tutor).maybeSingle(),
  "read tutor listing",
);
if (!tutor) {
  tutor = checked(
    await tutorClient
      .from("tutor_profiles")
      .insert({
        user_id: ids.tutor,
        public_display_name: "Daniel Brooks",
        headline: "Algebra and pre-calculus coaching (Sprint 3 demo listing)",
        bio: "Demo fixture tutor created for the Tutor Plus Sprint 3 walkthrough. Not a real tutor or credential claim.",
        hourly_rate_minor: 4500,
        currency: "USD",
        supports_virtual: true,
        supports_in_person: false,
      })
      .select("id")
      .single(),
    "create tutor listing",
  );
}
const links = checked(
  await tutorClient.from("tutor_subjects").select("subject_id").eq("tutor_id", tutor.id),
  "read tutor subjects",
);
if (!links.some((link) => link.subject_id === subject.id)) {
  checked(
    await tutorClient.from("tutor_subjects").insert({ tutor_id: tutor.id, subject_id: subject.id }),
    "link subject",
  );
}
const rules = checked(
  await tutorClient.from("availability_rules").select("weekday").eq("tutor_id", tutor.id),
  "read availability",
);
const validFrom = new Date(Date.now() - 21 * DAY).toISOString().slice(0, 10);
for (let weekday = 0; weekday < 7; weekday += 1) {
  if (!rules.some((rule) => rule.weekday === weekday)) {
    checked(
      await tutorClient.from("availability_rules").insert({
        tutor_id: tutor.id,
        weekday,
        local_start: "08:00:00",
        local_end: "22:00:00",
        timezone: "UTC",
        valid_from: validFrom,
      }),
      "add availability",
    );
  }
}
checked(
  await tutorClient.from("tutor_profiles").update({ publication_state: "published" }).eq("id", tutor.id),
  "publish listing",
);

const studentClient = await signIn(ACCOUNTS.student.email);
const studentBookings = checked(
  await studentClient.from("bookings").select("id,status,starts_at,ends_at").eq("tutor_id", tutor.id),
  "read student bookings",
);

// 1. Upcoming confirmed session for the planner, requested through the real student RPC. Reuse one only while its
// planner is still empty, so every demo starts from a clean "before save" state.
const planned = checked(await studentClient.from("session_plans").select("booking_id"), "read plans").map(
  (plan) => plan.booking_id,
);
let upcoming = studentBookings.find(
  (b) =>
    ["confirmed", "payment_pending"].includes(b.status) &&
    Date.parse(b.starts_at) > Date.now() + HOUR &&
    !planned.includes(b.id),
);
if (!upcoming) {
  const busy = new Set(studentBookings.filter((b) => b.status !== "cancelled").map((b) => b.starts_at.slice(0, 10)));
  let offset = 2;
  while (busy.has(utcSlot(offset, 15).starts.toISOString().slice(0, 10)) && offset < 30) offset += 1;
  const slot = utcSlot(offset, 15);
  const id = checked(
    await studentClient.rpc("create_booking", {
      tutor: tutor.id,
      subject: subject.id,
      starts_at: slot.starts.toISOString(),
      ends_at: slot.ends.toISOString(),
      mode: "virtual",
      request_key: `sprint3-demo-upcoming-${slot.starts.toISOString().slice(0, 10)}`,
    }),
    "request upcoming booking",
  );
  upcoming = { id, status: "payment_pending" };
}
if (upcoming.status === "payment_pending") await confirmWithDemoPaymentEvent(upcoming.id);

// 2. An already-ended session for the recap and the review. Reuse one that has not been reviewed yet.
const reviewed = checked(await studentClient.from("reviews").select("booking_id"), "read reviews").map(
  (r) => r.booking_id,
);
let past = studentBookings.find(
  (b) =>
    Date.parse(b.ends_at) < Date.now() && ["confirmed", "completed"].includes(b.status) && !reviewed.includes(b.id),
);
if (!past) {
  const taken = new Set(studentBookings.map((b) => b.starts_at.slice(0, 10)));
  let offset = -2;
  while (taken.has(utcSlot(offset, 15).starts.toISOString().slice(0, 10)) && offset > -14) offset -= 1;
  const slot = utcSlot(offset, 15);
  const [row] = sql(`
    insert into public.bookings(student_id, tutor_id, subject_id, starts_at, ends_at, blocking_starts_at, blocking_ends_at,
      mode, price_minor, platform_fee_minor, currency, status, hold_expires_at, policy_snapshot, request_key)
    values ('${ids.student}', '${tutor.id}', '${subject.id}', '${slot.starts.toISOString()}', '${slot.ends.toISOString()}',
      '${new Date(slot.starts.getTime() - 10 * 60000).toISOString()}', '${new Date(slot.ends.getTime() + 10 * 60000).toISOString()}',
      'virtual', 4500, 0, 'USD', 'payment_pending', now() + interval '15 minutes',
      '{"hourly_rate_minor":4500,"buffer_minutes":10,"hold_minutes":15,"fee_basis_points":0,"fixture":"sprint3-demo-past-session"}',
      'sprint3-demo-past-${slot.starts.toISOString().slice(0, 10)}')
    returning id;`);
  past = { id: row.id, status: "payment_pending" };
}
if (past.status === "payment_pending") await confirmWithDemoPaymentEvent(past.id);
if (past.status !== "completed") {
  // Historical fixture has no preparation: planner RPCs correctly refuse writes after its end time.
  checked(await tutorClient.rpc("mark_session_completed", { booking: past.id }), "mark session delivered");
}

// 3. Published diagnostic assessment ready for the demo student on /assessments and /learning.
const existingDiagnostics = checked(
  await tutorClient
    .from("assessments")
    .select("id,status")
    .eq("tutor_id", tutor.id)
    .eq("student_id", ids.student)
    .eq("purpose", "diagnostic")
    .in("status", ["assigned", "draft"])
    .limit(1),
  "read diagnostic assessments",
);
let diagnosticId = existingDiagnostics[0]?.id ?? null;
let diagnosticStatus = existingDiagnostics[0]?.status ?? null;
if (!diagnosticId) {
  diagnosticId = checked(
    await tutorClient.rpc("create_tagged_learning_assessment", {
      tutor: tutor.id,
      student: ids.student,
      subject: subject.id,
      booking: upcoming.id,
      payload: {
        title: "Algebra & Pre-Calculus Diagnostic",
        instructions: "Complete these 4 diagnostic questions so we can tailor your upcoming study plan.",
        purpose: "diagnostic",
        due_at: null,
        questions: [
          {
            position: 1,
            prompt: "Solve for x: 3x - 7 = 11",
            kind: "single_choice",
            choices: ["x = 4", "x = 6", "x = 18", "x = 2"],
            points: 5,
            correct_choice: "x = 6",
            topic: "Linear Equations",
          },
          {
            position: 2,
            prompt: "What is the slope of the line passing through (1, 3) and (4, 9)?",
            kind: "single_choice",
            choices: ["1/2", "2", "3", "6"],
            points: 5,
            correct_choice: "2",
            topic: "Slope & Linear Functions",
          },
          {
            position: 3,
            prompt: "Factor completely: x^2 - 5x + 6",
            kind: "single_choice",
            choices: ["(x - 2)(x - 3)", "(x + 2)(x + 3)", "(x - 1)(x - 6)", "(x + 1)(x - 6)"],
            points: 5,
            correct_choice: "(x - 2)(x - 3)",
            topic: "Quadratic Factoring",
          },
          {
            position: 4,
            prompt: "If f(x) = 2x^2 - 3, what is f(3)?",
            kind: "single_choice",
            choices: ["9", "12", "15", "33"],
            points: 5,
            correct_choice: "15",
            topic: "Function Evaluation",
          },
        ],
      },
    }),
    "create diagnostic assessment",
  );
  diagnosticStatus = "draft";
}
if (diagnosticStatus === "draft") {
  checked(
    await tutorClient.rpc("assign_learning_assessment", { assessment: diagnosticId }),
    "assign diagnostic assessment",
  );
}

// 4. Active study plan so /study-plans and /progress AI Progress Summary have active goals.
const existingPlans = checked(
  await tutorClient
    .from("study_plans")
    .select("id")
    .eq("tutor_id", tutor.id)
    .eq("student_id", ids.student)
    .eq("status", "active")
    .limit(1),
  "read active study plans",
);
let studyPlanId = existingPlans[0]?.id ?? null;
if (!studyPlanId) {
  studyPlanId = checked(
    await tutorClient.rpc("create_study_plan", {
      tutor: tutor.id,
      student: ids.student,
      subject: subject.id,
      booking: upcoming.id,
      title: "Algebra & Pre-Calculus Foundations Plan",
      description:
        "Structured 3-week plan building fluency in linear equations, factoring, and function transformations.",
      goals: [
        {
          id: randomUUID(),
          title: "Master linear equations and inequalities",
          description: "Solve multi-step equations and interpret slope-intercept form.",
          position: 1,
          topic: "Linear Equations",
          targetDate: new Date(Date.now() + 21 * DAY).toISOString().slice(0, 10),
          baseline: "Comfortable with one-step equations; needs practice with multi-step problems and word setups.",
          schedule: "Two 60-minute tutoring sessions per week plus 30 minutes of daily practice.",
          successCriterion: "Score 85% or higher on the Algebra & Pre-Calculus Diagnostic follow-up.",
          milestones: [
            {
              id: randomUUID(),
              title: "Complete diagnostic and review core equation rules",
              description: "Finish the diagnostic check and review inverse operations.",
              position: 1,
              status: "in_progress",
              targetDate: new Date(Date.now() + 7 * DAY).toISOString().slice(0, 10),
              links: [],
            },
            {
              id: randomUUID(),
              title: "Practice systems of linear equations",
              description: "Solve 10 substitution and elimination problems.",
              position: 2,
              status: "planned",
              targetDate: new Date(Date.now() + 14 * DAY).toISOString().slice(0, 10),
              links: [],
            },
          ],
        },
      ],
    }),
    "create active study plan",
  );
}

// 5. Structured session recap on the completed booking so /sessions/[bookingId] and /progress have recap evidence.
const existingRecap = checked(
  await tutorClient.from("session_recaps").select("booking_id").eq("booking_id", past.id).maybeSingle(),
  "read completed session recap",
);
if (!existingRecap) {
  checked(
    await tutorClient.rpc("publish_structured_session_recap_v2", {
      booking: past.id,
      summary: "Reviewed linear functions, slope-intercept form, and multi-step equation solving.",
      topics: ["Linear Equations", "Slope-Intercept Form"],
      mastery_notes: "Strong grasp of isolating variables; ready for systems of equations.",
      strengths: "Accurate algebraic manipulation and clear step-by-step work.",
      practice_areas: "Word-problem setup and negative sign distribution.",
      next_steps: "Complete the Algebra & Pre-Calculus Diagnostic before our next session.",
      resource_ids: [],
    }),
    "publish completed session recap",
  );
}

await Promise.all([tutorClient.auth.signOut({ scope: "local" }), studentClient.auth.signOut({ scope: "local" })]);
console.log(
  JSON.stringify(
    {
      fixture:
        "Sprint 3 demo data (demo-only accounts; confirmations use demo-fixture provider events, not real payments)",
      accounts: Object.fromEntries(
        Object.entries(ACCOUNTS).map(([key, value]) => [key, { email: value.email, id: ids[key] }]),
      ),
      tutor_profile_id: tutor.id,
      subject: subject.name,
      upcoming_booking_id: upcoming.id,
      completed_booking_id: past.id,
      diagnostic_assessment_id: diagnosticId,
      study_plan_id: studyPlanId,
      recap_booking_id: past.id,
    },
    null,
    2,
  ),
);
