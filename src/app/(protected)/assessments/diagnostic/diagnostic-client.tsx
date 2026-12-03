"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import type { OnboardingDiagnosticResult } from "@/domains/learning/onboarding-diagnostics";
import { submitDiagnosticAction, type DiagnosticActionState } from "./actions";
import styles from "./diagnostic.module.css";

export type ClientDiagnosticQuestion = {
  id: string;
  topic: string;
  prompt: string;
  options: [string, string, string, string];
};

export type ClientDiagnosticSubject = {
  slug: string;
  name: string;
  summary: string;
  questions: ClientDiagnosticQuestion[];
};

const initialState: DiagnosticActionState = {};

export function DiagnosticClient({
  subjects,
  initialSubjectSlug,
  existingResults,
}: {
  subjects: ClientDiagnosticSubject[];
  initialSubjectSlug: string;
  existingResults: OnboardingDiagnosticResult[];
}) {
  const [selectedSlug, setSelectedSlug] = useState(initialSubjectSlug);
  const [retakingSlug, setRetakingSlug] = useState<string | null>(null);
  const [state, action, pending] = useActionState(async (previous: DiagnosticActionState, formData: FormData) => {
    const next = await submitDiagnosticAction(previous, formData);
    if (next.result) {
      setRetakingSlug(null);
    }
    return next;
  }, initialState);

  const activeSubject = subjects.find((s) => s.slug === selectedSlug) ?? subjects[0];
  const latestForSubject =
    state.result && state.result.subjectSlug === activeSubject.slug
      ? state.result
      : existingResults.find((r) => r.subjectSlug === activeSubject.slug);

  const showResultCard = Boolean(latestForSubject && retakingSlug !== activeSubject.slug);

  function selectSubject(slug: string) {
    setSelectedSlug(slug);
    setRetakingSlug(null);
  }

  return (
    <>
      <div className={styles.banner} role="note">
        <strong>Optional · ~2 minutes per subject</strong>
        <p>
          Taking a quick diagnostic gives tutors immediate context on your current level, strengths, and focus areas so
          your sessions start tailored to you. You can skip this anytime or retake it later.
        </p>
      </div>

      <section className="panel workspace-section" aria-labelledby="subject-picker-heading">
        <span className="eyebrow">Step 1</span>
        <h2 id="subject-picker-heading">Choose a subject</h2>
        <div className={styles.subjectGrid} role="tablist" aria-label="Diagnostic subjects">
          {subjects.map((subject) => {
            const isActive = subject.slug === activeSubject.slug;
            const completed = existingResults.find((r) => r.subjectSlug === subject.slug);
            return (
              <button
                key={subject.slug}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`${styles.subjectCard} ${isActive ? styles.subjectCardActive : ""}`}
                onClick={() => selectSubject(subject.slug)}
              >
                <strong>{subject.name}</strong>
                <span className={styles.subjectMeta}>
                  {completed ? `${completed.levelLabel} · ${completed.scorePercent}%` : "5 questions · ~2 min"}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {showResultCard && latestForSubject ? (
        <section className={styles.resultCard} aria-live="polite" aria-labelledby="diagnostic-result-heading">
          <div className={styles.resultHeader}>
            <div>
              <span className="eyebrow">Diagnostic result · {latestForSubject.subjectName}</span>
              <h2 id="diagnostic-result-heading">
                {latestForSubject.scorePercent}% ({latestForSubject.correctCount} of {latestForSubject.totalCount}{" "}
                correct)
              </h2>
            </div>
            <span className={styles.levelBadge}>{latestForSubject.levelLabel}</span>
          </div>
          <p className="hint">
            Tutors you book for {latestForSubject.subjectName} will see this summary so they can tailor your first
            session.
          </p>
          <div className={styles.topicGrid} aria-label="Topic breakdown">
            {latestForSubject.topicBreakdown.map((entry) => (
              <div key={entry.topic} className={styles.topicRow}>
                <span>{entry.topic}</span>
                <strong>
                  {entry.correct}/{entry.total}
                </strong>
              </div>
            ))}
          </div>
          <div className={styles.resultActions}>
            <Link className="button primary" href={`/tutors?q=${encodeURIComponent(latestForSubject.subjectName)}`}>
              Find a tutor for {latestForSubject.subjectName} <span aria-hidden="true">→</span>
            </Link>
            <Link className="button secondary" href="/dashboard">
              Back to Dashboard
            </Link>
            <button type="button" className="button subtle" onClick={() => setRetakingSlug(activeSubject.slug)}>
              Retake {latestForSubject.subjectName}
            </button>
          </div>
        </section>
      ) : (
        <section className="panel workspace-section" aria-labelledby="questions-heading">
          <span className="eyebrow">Step 2 · {activeSubject.name}</span>
          <h2 id="questions-heading">5 quick questions</h2>
          <p>{activeSubject.summary}</p>

          {state.error && (
            <div className="notice warning" role="alert">
              {state.error}
            </div>
          )}

          <form action={action}>
            <input type="hidden" name="subjectSlug" value={activeSubject.slug} />
            <div className={styles.questionList}>
              {activeSubject.questions.map((question, qIndex) => (
                <fieldset key={question.id} className={styles.questionCard} disabled={pending}>
                  <legend className={styles.questionTopic}>
                    Question {qIndex + 1} · {question.topic}
                  </legend>
                  <p className={styles.questionPrompt}>{question.prompt}</p>
                  <div className={styles.optionList}>
                    {question.options.map((option, optIndex) => (
                      <label key={optIndex} className={styles.optionLabel}>
                        <input
                          className={styles.optionInput}
                          type="radio"
                          name={`answer_${question.id}`}
                          value={String(optIndex)}
                          required
                        />
                        <span>{option}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              ))}
            </div>
            <div className={styles.resultActions}>
              <button className="button primary" type="submit" disabled={pending}>
                {pending ? "Scoring…" : `Submit ${activeSubject.name} diagnostic`} <span aria-hidden="true">→</span>
              </button>
              <Link className="button subtle" href="/dashboard">
                Skip for now
              </Link>
            </div>
          </form>
        </section>
      )}

      {existingResults.length > 0 && (
        <section className="panel workspace-section" aria-labelledby="completed-diagnostics-heading">
          <span className="eyebrow">Saved diagnostics</span>
          <h2 id="completed-diagnostics-heading">Your completed subject snapshots</h2>
          <div className={styles.completedList}>
            {existingResults.map((item) => (
              <div key={item.id} className={styles.completedCard}>
                <div className={styles.completedMeta}>
                  <strong>{item.subjectName}</strong>
                  <span className="tag">{item.levelLabel}</span>
                </div>
                <div className={styles.completedMeta}>
                  <span>
                    {item.scorePercent}% ({item.correctCount}/{item.totalCount})
                  </span>
                  <span>{new Date(item.completedAt).toLocaleDateString()}</span>
                </div>
                <button
                  type="button"
                  className="button subtle compact"
                  onClick={() => {
                    setSelectedSlug(item.subjectSlug);
                    setRetakingSlug(item.subjectSlug);
                  }}
                >
                  Retake
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
