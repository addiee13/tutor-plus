import Link from "next/link";
import { publicConfig } from "@/lib/supabase/config";
import { protectedContext } from "@/lib/protected-context";
import { DIAGNOSTIC_SUBJECTS, getDiagnosticSubject } from "@/domains/learning/diagnostic-bank";
import { listMyOnboardingDiagnostics } from "@/domains/learning/onboarding-diagnostics";
import { loadWorkspace } from "@/components/workspace/load";
import { WorkspaceHeading, WorkspaceTabs, learningTabs, WorkspaceError } from "@/components/workspace/ui";
import { DiagnosticClient, type ClientDiagnosticSubject } from "./diagnostic-client";

export const dynamic = "force-dynamic";

export default async function DiagnosticAssessmentPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!publicConfig()) return null;
  const { actor, client } = await protectedContext();
  const query = await searchParams;
  const requested = typeof query.subject === "string" ? query.subject : "";
  const initialSubject = getDiagnosticSubject(requested) ?? DIAGNOSTIC_SUBJECTS[0];

  const loaded = await loadWorkspace(() => listMyOnboardingDiagnostics(client, actor.id));
  if (!loaded.ok) {
    return <WorkspaceError title="Optional Diagnostic Assessment" error={loaded.error} />;
  }

  const clientSubjects: ClientDiagnosticSubject[] = DIAGNOSTIC_SUBJECTS.map((subject) => ({
    slug: subject.slug,
    name: subject.name,
    summary: subject.summary,
    questions: subject.questions.map(({ id, topic, prompt, options }) => ({
      id,
      topic,
      prompt,
      options,
    })),
  }));

  return (
    <>
      <WorkspaceHeading
        eyebrow="Optional · ~2 minutes"
        title="Quick subject diagnostic."
        description="Share a quick snapshot of what you already know so tutors can tailor your first session right away."
      >
        <Link className="button subtle compact" href="/dashboard">
          Back to Dashboard
        </Link>
      </WorkspaceHeading>
      <WorkspaceTabs items={learningTabs} current="/assessments" />
      <DiagnosticClient
        subjects={clientSubjects}
        initialSubjectSlug={initialSubject.slug}
        existingResults={loaded.value}
      />
    </>
  );
}
