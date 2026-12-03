import { BookingLearningNotes } from "./notes";
import Link from "next/link";
import { publicConfig } from "@/lib/supabase/config";
import { protectedContext } from "@/lib/protected-context";
import { getWorkspace } from "@/domains/sessions/service";
import { listBookingRescheduleHistory } from "@/domains/marketplace/service";
import { listMyOnboardingDiagnostics, listStudentDiagnosticsForTutor } from "@/domains/learning/onboarding-diagnostics";
import { formatBookingStatus, formatMoney, formatUtc } from "@/domains/bookings/presentation";
import { loadWorkspace } from "@/components/workspace/load";
import { WorkspaceHeading, WorkspaceError, Section, Status, formatInstant } from "@/components/workspace/ui";
import { DemoBookingConfirmForm } from "../forms";
export default async function BookingDetails({ params }: { params: Promise<{ bookingId: string }> }) {
  if (!publicConfig()) return null;
  const { bookingId } = await params;
  const { actor, client } = await protectedContext();
  const result = await loadWorkspace(() =>
    Promise.all([getWorkspace(client, bookingId), listBookingRescheduleHistory(client, bookingId)]),
  );
  if (!result.ok) return <WorkspaceError title="Booking details" error={result.error} />;
  const [workspace, history] = result.value;
  const { booking } = workspace;
  const diagnostics = await (
    workspace.role === "tutor"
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
  const demoBookingConfirmEnabled = process.env.ENABLE_DEMO_BOOKING_CONFIRM === "true";
  const isPaidStatus = ["confirmed", "in_progress", "completed"].includes(booking.status);
  return (
    <>
      <WorkspaceHeading
        eyebrow="Your saved reservation record"
        title="Booking details."
        description={`${workspace.subjectName} · ${workspace.tutorName}.`}
      >
        <Status>{formatBookingStatus(booking.status)}</Status>
      </WorkspaceHeading>
      <div className="workspace-grid">
        <Section title="Current booking">
          <dl className="workspace-facts">
            <div>
              <dt>Booking reference</dt>
              <dd>{booking.id}</dd>
            </div>
            <div>
              <dt>Starts</dt>
              <dd>{formatUtc(booking.starts_at)}</dd>
            </div>
            <div>
              <dt>Ends</dt>
              <dd>{formatUtc(booking.ends_at)}</dd>
            </div>
            <div>
              <dt>Mode</dt>
              <dd>{booking.mode === "virtual" ? "Virtual" : "In person"}</dd>
            </div>
            <div>
              <dt>Saved price</dt>
              <dd>{formatMoney(booking.price_minor, booking.currency)}</dd>
            </div>
            <div>
              <dt>Platform fee</dt>
              <dd>{formatMoney(booking.platform_fee_minor, booking.currency)}</dd>
            </div>
            {isPaidStatus && (
              <div>
                <dt>Payment</dt>
                <dd>Paid · Demo ({formatMoney(booking.price_minor + booking.platform_fee_minor, booking.currency)})</dd>
              </div>
            )}
          </dl>
          {demoBookingConfirmEnabled && booking.status === "payment_pending" && (
            <DemoBookingConfirmForm
              bookingId={booking.id}
              priceMinor={booking.price_minor}
              platformFeeMinor={booking.platform_fee_minor}
              currency={booking.currency}
            />
          )}
          {booking.cancellation_reason && <p>Cancellation reason: {booking.cancellation_reason}</p>}
          {isPaidStatus && (
            <Link className="button primary" href={`/sessions/${booking.id}`}>
              Open session & private meeting details →
            </Link>
          )}
        </Section>
        <Section title="Time-change history">
          <ul className="workspace-records">
            {history.map((change) => (
              <li className="workspace-record" key={change.id}>
                <h3>Booking version {change.bookingVersion}</h3>
                <dl className="workspace-facts">
                  <div>
                    <dt>Previous time</dt>
                    <dd>
                      {formatUtc(change.oldStartsAt)} – {formatUtc(change.oldEndsAt)}
                    </dd>
                  </div>
                  <div>
                    <dt>New time</dt>
                    <dd>
                      {formatUtc(change.newStartsAt)} – {formatUtc(change.newEndsAt)}
                    </dd>
                  </div>
                </dl>
                <p>{change.reason}</p>
                <p className="hint">
                  Recorded {formatInstant(change.createdAt)} · Participant reference {change.actorId}
                </p>
              </li>
            ))}
          </ul>
          {!history.length && <p>No saved time changes for this booking.</p>}
        </Section>
      </div>
      <div style={{ marginTop: "1.5rem" }}>
        <Section title="Student Diagnostic Context">
          {displayedDiagnostics.length ? (
            <ul className="workspace-records">
              {displayedDiagnostics.map((diag) => (
                <li className="workspace-record" key={diag.id}>
                  <div className="workspace-record-head">
                    <h3>
                      {diag.subjectName} · {diag.levelLabel} ({diag.scorePercent}%)
                    </h3>
                    <Status>{diag.levelLabel}</Status>
                  </div>
                  <p className="hint">
                    {diag.correctCount}/{diag.totalCount} correct · Taken {formatInstant(diag.completedAt)}
                  </p>
                  {diag.topicBreakdown.length > 0 && (
                    <p className="hint">
                      Topics:{" "}
                      {diag.topicBreakdown
                        .map((topic) => `${topic.topic} (${topic.correct}/${topic.total})`)
                        .join(" · ")}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="hint">
              {workspace.role === "tutor"
                ? "This student has not taken the optional onboarding diagnostic yet."
                : "You have not taken the optional onboarding diagnostic yet."}
            </p>
          )}
          <div className="workspace-actions" style={{ marginTop: "0.75rem" }}>
            {workspace.role === "tutor" && isPaidStatus && (
              <Link className="button secondary compact" href="/assessments">
                Assign a diagnostic assessment →
              </Link>
            )}
            {workspace.role === "student" && (
              <Link className="button secondary compact" href="/assessments/diagnostic">
                {displayedDiagnostics.length
                  ? "Review or retake onboarding diagnostic →"
                  : "Take optional 2-minute diagnostic →"}
              </Link>
            )}
          </div>
        </Section>
      </div>
      <div style={{ marginTop: "1.5rem" }}>
        <BookingLearningNotes client={client} bookingId={bookingId} role={workspace.role} />
      </div>
      <p>
        <Link className="small-link" href="/bookings">
          ← All bookings
        </Link>
      </p>
    </>
  );
}
