"use server";

import { revalidatePath } from "next/cache";
import { protectedContext } from "@/lib/protected-context";
import { getDiagnosticSubject } from "@/domains/learning/diagnostic-bank";
import { saveOnboardingDiagnostic, type OnboardingDiagnosticResult } from "@/domains/learning/onboarding-diagnostics";
import { safeMessage } from "@/domains/shared/errors";

export type DiagnosticActionState = {
  error?: string;
  result?: OnboardingDiagnosticResult;
};

export async function submitDiagnosticAction(
  _previous: DiagnosticActionState,
  formData: FormData,
): Promise<DiagnosticActionState> {
  try {
    const { actor, client } = await protectedContext();
    const rawSubject = formData.get("subjectSlug");
    const subjectSlug = typeof rawSubject === "string" ? rawSubject.trim() : "";
    const subject = getDiagnosticSubject(subjectSlug);
    if (!subject) {
      return { error: "Please select a valid subject." };
    }

    const answers: Record<string, number> = {};
    for (const question of subject.questions) {
      const rawAnswer = formData.get(`answer_${question.id}`);
      const parsed = typeof rawAnswer === "string" ? Number.parseInt(rawAnswer, 10) : Number.NaN;
      if (!Number.isInteger(parsed) || parsed < 0 || parsed >= question.options.length) {
        return { error: `Please answer all ${subject.questions.length} questions before submitting.` };
      }
      answers[question.id] = parsed;
    }

    const result = await saveOnboardingDiagnostic(client, actor.id, subject.slug, answers);
    revalidatePath("/assessments/diagnostic");
    revalidatePath("/dashboard");
    return { result };
  } catch (error) {
    return { error: safeMessage(error) };
  }
}
