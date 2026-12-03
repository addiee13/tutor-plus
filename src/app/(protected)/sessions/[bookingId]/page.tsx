import { BookingLearningNotes } from "../../bookings/[bookingId]/notes";
import { AgendaLearningLinks, SessionAttachments } from "./learning-tools";
import { loadWorkspace } from "@/components/workspace/load";
import { WorkflowForm } from "@/components/workspace/workflow-form";
import { deleteReflectionAction } from "../../learning/actions";
import Link from "next/link";
import { PrivateMeetingDetails } from "./meeting";
import { publicConfig } from "@/lib/supabase/config";
import { protectedContext } from "@/lib/protected-context";
import { isDomainError, safeMessage } from "@/domains/shared/errors";
import { formatBookingStatus, formatUtc } from "@/domains/bookings/presentation";
import { formatViewerInstant, viewerTimeZone } from "@/lib/time-presentation";
import { getWorkspace, listSessionRecapResourceOptions } from "@/domains/sessions/service";
import { listMyOnboardingDiagnostics, listStudentDiagnosticsForTutor } from "@/domains/learning/onboarding-diagnostics";
import type { SessionPhase, SessionWorkspace } from "@/domains/sessions/types";
import { AgendaForm, CompleteSessionForm, GoalsForm, RecapForm, ReflectionForm } from "./forms";
import styles from "../sessions.module.css";

export const dynamic = "force-dynamic";

const PHASE_LABELS: Record<SessionPhase, string> = {
  planning: "Planning — before the session",
  ended: "Session time has ended",
  completed: "Completed",
  unavailable: "Not open for planning",
};

/** The visible journey of a session; "unavailable" sits outside it, with every step still upcoming. */
const PHASE_STEPS: readonly (readonly [SessionPhase, string])[] = [
  ["planning", "Planning"],
  ["ended", "Session ended"],
  ["completed", "Completed"],
];

function PhaseStepper({ phase }: { phase: SessionPhase }) {
  const index = PHASE_STEPS.findIndex(([key]) => key === phase);
  return (
    <ol className={styles.stepper} aria-label="Session progress">
      {PHASE_STEPS.map(([key, label], step) => {
        const state = index < 0 || step > index ? "upcoming" : step < index ? "done" : "current";
        return (
          <li key={key} className={styles[state]} aria-current={state === "current" ? "step" : undefined}>
            <span className={styles.stepMark} aria-hidden="true">
              {state === "done" ? "✓" : step + 1}
            </span>
            <span className={styles.stepLabel}>
              {label}
              {state === "done" && <span className="visually-hidden"> (done)</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export default async function SessionWorkspacePage({ params }: { params: Promise<{ bookingId: string }> }) {
  if (!publicConfig()) return null;
  const { bookingId } = await params;
  const { actor, client } = await protectedContext();
  let workspace: SessionWorkspace;
  try {
    workspace = await getWorkspace(client, bookingId);
  } catch (error) {
    const denied = isDomainError(error, "forbidden");
    return (
      <>
        <section className="page-heading">
          <span className="eyebrow">Session planner &amp; recap</span>
          <h1 id="denied-heading">{denied ? "This workspace isn’t available." : "Session workspace."}</h1>
        </section>
        <section className="panel" aria-labelledby="denied-heading">
          <div className="notice warning" role="alert">
            {denied
              ? "Only the student and tutor on this booking can open its session workspace. No session details were shown."
              : safeMessage(error)}
          </div>
          <Link className="button secondary" href="/bookings">
            Back to bookings
          </Link>
        </section>
      </>
    );
  }

  const { booking, role, phase, can, plan, recap, reflection } = workspace;
  const bookingRef = booking.id;
  const recapOptions = can.publishRecap
    ? await loadWorkspace(() => listSessionRecapResourceOptions(client, bookingRef))
    : null;
  const diagnostics = await (
    role === "tutor"
      ? listStudentDiagnosticsForTutor(client, actor.id, [booking.student_id])
      : listMyOnboardingDiagnostics(client, actor.id)
  ).catch(() => []);
  const matchingDiagnostic = diagnostics.find(
    (entry) =>
      entry.subjectName.toLowerCase() === workspace.subjectName.toLowerCase() ||
      entry.subjectSlug === workspace.subjectName.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
  );
  const displayedDiagnostics = matchingDiagnostic
    ? [matchingDiagnostic, ...diagnostics.filter((entry) => entry.id !== matchingDiagnostic.id)]
    : diagnostics;
  return (
    <>
      <section className="page-heading">
        <span className="eyebrow">Session planner &amp; recap</span>
        <h1>Session workspace.</h1>
        <p>
          {role === "student"
            ? "Share your goals before the lesson, read your tutor’s recap afterwards, and keep a private reflection."
            : "Read your student’s goals, prepare an agenda, and publish a recap once the session has ended."}
        </p>
      </section>

      <section className={`panel ${styles.overview}`} aria-label="Booking summary">
        <PhaseStepper phase={phase} />
        <dl className={styles.summary}>
          <div>
            <dt>Subject</dt>
            <dd>{workspace.subjectName}</dd>
          </div>
          <div>
            <dt>{role === "student" ? "Tutor" : "Your listing"}</dt>
            <dd>{workspace.tutorName}</dd>
          </div>
          <div>
            <dt>Session ({viewerTimeZone(workspace.viewerTimezone)})</dt>
            <dd>
              <time
                dateTime={booking.starts_at}
                data-testid="viewer-local-time"
                data-timezone={viewerTimeZone(workspace.viewerTimezone)}
              >
                {formatViewerInstant(booking.starts_at, workspace.viewerTimezone)}
              </time>{" "}
              – <time dateTime={booking.ends_at}>{formatViewerInstant(booking.ends_at, workspace.viewerTimezone)}</time>
            </dd>
          </div>
          <div>
            <dt>Canonical session (UTC)</dt>
            <dd>
              {formatUtc(booking.starts_at)} – {formatUtc(booking.ends_at)}
            </dd>
          </div>
          <div>
            <dt>Status</dt>
            <dd>
              <span className="status-chip" data-status={booking.status} data-testid="session-status">
                {formatBookingStatus(booking.status)}
              </span>{" "}
              <span className={styles.meta}>{PHASE_LABELS[phase]}</span>
            </dd>
          </div>
        </dl>
        <p className={styles.meta}>
          You are viewing this booking as its <strong>{role}</strong>. Booking reference {bookingRef}.
        </p>
        {can.markCompleted && <CompleteSessionForm bookingId={bookingRef} />}
      </section>

      {phase !== "unavailable" && (
        <div className="workspace-grid equal" style={{ marginBlock: "1.5rem" }}>
          <BookingLearningNotes client={client} bookingId={bookingRef} role={role} />
          <PrivateMeetingDetails client={client} bookingId={bookingRef} isTutor={role === "tutor"} />
        </div>
      )}
      <section
        className="panel workspace-section"
        style={{ marginBlock: "1.5rem" }}
        aria-labelledby="diagnostic-context-heading"
      >
        <h2 id="diagnostic-context-heading">Student Diagnostic Context</h2>
        {displayedDiagnostics.length ? (
          <ul className="workspace-records">
            {displayedDiagnostics.map((diag) => (
              <li className="workspace-record" key={diag.id}>
                <div className="workspace-record-head">
                  <h3>
                    {diag.subjectName} · {diag.levelLabel} ({diag.scorePercent}%)
                  </h3>
                  <span className="status-chip">{diag.levelLabel}</span>
                </div>
                <p className={styles.meta}>
                  {diag.correctCount}/{diag.totalCount} correct · Taken{" "}
                  {formatViewerInstant(diag.completedAt, workspace.viewerTimezone)}
                </p>
                {diag.topicBreakdown.length > 0 && (
                  <p className="hint">
                    Topics:{" "}
                    {diag.topicBreakdown.map((topic) => `${topic.topic} (${topic.correct}/${topic.total})`).join(" · ")}
                  </p>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="hint">
            {role === "tutor"
              ? "This student has not taken the optional onboarding diagnostic yet."
              : "You have not taken the optional onboarding diagnostic yet."}
          </p>
        )}
        <div className="workspace-actions" style={{ marginTop: "0.75rem" }}>
          {role === "tutor" && ["confirmed", "in_progress", "completed"].includes(booking.status) && (
            <Link className="button secondary compact" href="/assessments">
              Assign a diagnostic assessment →
            </Link>
          )}
          {role === "student" && (
            <Link className="button secondary compact" href="/assessments/diagnostic">
              {displayedDiagnostics.length
                ? "Review or retake onboarding diagnostic →"
                : "Take optional 2-minute diagnostic →"}
            </Link>
          )}
        </div>
      </section>
      {phase === "unavailable" ? (
        <div className={`notice warning ${styles.unavailable}`} role="status">
          The planner opens once a booking is confirmed. This booking is{" "}
          <code>{formatBookingStatus(booking.status)}</code>, so there is nothing to plan yet.
        </div>
      ) : (
        <div className={styles.grid}>
          <section className={`panel ${styles.card}`} aria-labelledby="goals-heading">
            <span className="tag">Student</span>
            <h2 id="goals-heading">Goals and questions</h2>
            {can.editGoals ? (
              <GoalsForm
                bookingId={bookingRef}
                goals={plan?.student_goals}
                questions={plan?.student_questions}
                priorityTopics={plan?.priority_topics}
              />
            ) : (
              <SavedText
                empty={
                  role === "tutor" ? "Your student hasn’t shared goals yet." : "No goals were saved for this session."
                }
                entries={[
                  ["Goals", plan?.student_goals],
                  ["Questions", plan?.student_questions],
                  ["Priority topics", plan?.priority_topics?.join(" · ")],
                ]}
                updatedAt={plan?.student_updated_at}
              />
            )}
            {can.editGoals && plan?.student_updated_at && <Saved at={plan.student_updated_at} />}
          </section>

          <section className={`panel ${styles.card}`} aria-labelledby="agenda-heading">
            <span className="tag clay">Tutor</span>
            <h2 id="agenda-heading">Agenda</h2>
            {can.editAgenda ? (
              <AgendaForm bookingId={bookingRef} agenda={plan?.tutor_agenda} />
            ) : (
              <SavedText
                empty={role === "student" ? "Your tutor hasn’t added an agenda yet." : "No agenda was saved."}
                entries={[["Agenda", plan?.tutor_agenda]]}
                updatedAt={plan?.tutor_updated_at}
              />
            )}
            {can.editAgenda && plan?.tutor_updated_at && <Saved at={plan.tutor_updated_at} />}
          </section>

          <section className={`panel ${styles.card}`} aria-labelledby="recap-heading">
            <span className="tag">Recap</span>
            <h2 id="recap-heading">Session recap</h2>
            {recapOptions && !recapOptions.ok && (
              <p className="notice warning" role="alert">
                {safeMessage(recapOptions.error)}
              </p>
            )}
            {can.publishRecap && recapOptions?.ok ? (
              <RecapForm
                bookingId={bookingRef}
                summary={recap?.summary}
                masteryNotes={recap?.mastery_notes}
                nextSteps={recap?.next_steps}
                published={!!recap}
                topics={recap?.topics}
                strengths={recap?.strengths}
                practiceAreas={recap?.practice_areas}
                resourceOptions={recapOptions.value}
                selectedResourceIds={workspace.recapResources.map((resource) => resource.id)}
              />
            ) : recap ? (
              <SavedText
                empty=""
                entries={[
                  ["What we covered", recap.summary],
                  ["Topics covered", recap.topics?.join(" · ")],
                  ["Observed strengths", recap.strengths],
                  ["Areas to practise", recap.practice_areas],
                  ["Additional tutor notes", recap.mastery_notes],
                  ["Next steps", recap.next_steps],
                ]}
                updatedAt={recap.updated_at}
              />
            ) : (
              <p data-testid="recap-pending">
                {phase === "planning"
                  ? "The recap opens after the session ends. Nothing has been published yet."
                  : "Recap pending — your tutor hasn’t published one yet."}
              </p>
            )}
            {!!workspace.recapResources.length && (
              <ul>
                {workspace.recapResources.map((resource) => (
                  <li key={resource.id}>
                    <a href={resource.url} target="_blank" rel="noreferrer">
                      {resource.title} ↗
                    </a>
                  </li>
                ))}
              </ul>
            )}
            {recap && (
              <p className={styles.meta} data-testid="recap-provenance">
                Published by {workspace.tutorName} on {formatUtc(recap.published_at)} · revision {recap.revision} · last
                updated {formatUtc(recap.updated_at)}
              </p>
            )}
          </section>

          {role === "student" ? (
            <section className={`panel ${styles.card} ${styles.private}`} aria-labelledby="reflection-heading">
              <span className="tag ink">Private to you</span>
              <h2 id="reflection-heading">Your reflection</h2>
              {can.writeReflection ? (
                <ReflectionForm bookingId={bookingRef} reflection={reflection?.reflection} />
              ) : (
                <p>Your private reflection opens after the session ends.</p>
              )}
              {reflection && <Saved at={reflection.updated_at} />}
            </section>
          ) : (
            <section className={`panel ${styles.card} ${styles.private}`} aria-labelledby="privacy-heading">
              <span className="tag ink">Privacy</span>
              <h2 id="privacy-heading">Student reflection</h2>
              <p data-testid="reflection-private">
                Student reflections are private to the student. They are never shown to tutors, and this page does not
                request them.
              </p>
            </section>
          )}
        </div>
      )}

      {phase !== "unavailable" && (
        <div className="workspace-grid equal" style={{ marginBlock: "1.5rem" }}>
          <AgendaLearningLinks client={client} workspace={workspace} />
          <SessionAttachments workspace={workspace} />
        </div>
      )}
      {role === "student" && reflection && (
        <section className="panel workspace-section" style={{ marginBlock: "1.5rem" }}>
          <h2>Delete your optional reflection</h2>
          <p>This removes only your private reflection. Shared session and required learning evidence remain.</p>
          <WorkflowForm
            title="Delete optional reflection"
            action={deleteReflectionAction}
            hidden={{ bookingId: bookingRef }}
            submit="Delete reflection"
            fields={[
              {
                name: "confirmed",
                label: "I confirm I want to delete my optional reflection",
                type: "checkbox",
                required: true,
                wide: true,
              },
            ]}
          />
        </section>
      )}
      <p className="session-note">
        <Link href="/bookings">← Back to bookings</Link>
        {role === "student" && booking.status === "completed" && (
          <>
            {" · "}
            <Link href="/reviews">Review this session</Link>
          </>
        )}
      </p>
    </>
  );
}

function Saved({ at }: { at: string }) {
  return <p className={styles.meta}>Last saved {formatUtc(at)}</p>;
}

function SavedText({
  entries,
  empty,
  updatedAt,
}: {
  entries: [string, string | null | undefined][];
  empty: string;
  updatedAt?: string | null;
}) {
  const present = entries.filter((entry): entry is [string, string] => !!entry[1]);
  if (!present.length) return <p>{empty}</p>;
  return (
    <>
      {present.map(([label, value]) => (
        <div key={label}>
          <span className={styles.label}>{label}</span>
          <p className={styles.readout}>{value}</p>
        </div>
      ))}
      {updatedAt && <p className={styles.meta}>Last updated {formatUtc(updatedAt)}</p>}
    </>
  );
}
