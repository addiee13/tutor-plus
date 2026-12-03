import "server-only";
import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { DomainError } from "../shared/errors";
import { scoreDiagnosticSubmission, type DiagnosticLevel, type TopicBreakdownEntry } from "./diagnostic-bank";

export type OnboardingDiagnosticResult = {
  id: string;
  studentId: string;
  subjectSlug: string;
  subjectName: string;
  scorePercent: number;
  correctCount: number;
  totalCount: number;
  levelLabel: DiagnosticLevel;
  topicBreakdown: TopicBreakdownEntry[];
  completedAt: string;
};

type DbDiagnosticRow = {
  id: string;
  student_id: string;
  subject_slug: string;
  subject_name: string;
  score_percent: number;
  correct_count: number;
  total_count: number;
  level_label: DiagnosticLevel;
  topic_breakdown: TopicBreakdownEntry[] | null;
  completed_at: string;
};

function createServiceRoleClient(): SupabaseClient {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!base || !key) throw new DomainError("configuration");
  return createClient(base, key, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
}

export function isMissingTableError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  const message = error.message ?? "";
  return (
    error.code === "42P01" ||
    error.code === "PGRST205" ||
    /relation\s+"?(?:public\.)?onboarding_diagnostic_results"?\s+does\s+not\s+exist/i.test(message) ||
    /could\s+not\s+find\s+the\s+table\s+['"]?(?:public\.)?onboarding_diagnostic_results['"]?/i.test(message)
  );
}

function mapRow(row: DbDiagnosticRow): OnboardingDiagnosticResult {
  return {
    id: row.id,
    studentId: row.student_id,
    subjectSlug: row.subject_slug,
    subjectName: row.subject_name,
    scorePercent: row.score_percent,
    correctCount: row.correct_count,
    totalCount: row.total_count,
    levelLabel: row.level_label,
    topicBreakdown: Array.isArray(row.topic_breakdown) ? row.topic_breakdown : [],
    completedAt: row.completed_at,
  };
}

function sortByCompletedDesc(items: OnboardingDiagnosticResult[]): OnboardingDiagnosticResult[] {
  return [...items].sort((a, b) => Date.parse(b.completedAt) - Date.parse(a.completedAt));
}

function readMetadataDiagnostics(
  userMetadata: Record<string, unknown> | undefined,
  studentId: string,
): OnboardingDiagnosticResult[] {
  const raw = userMetadata?.onboarding_diagnostics;
  if (!Array.isArray(raw)) return [];
  return sortByCompletedDesc(
    raw
      .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === "object"))
      .map((entry) => ({
        id: typeof entry.id === "string" ? entry.id : randomUUID(),
        studentId,
        subjectSlug: String(entry.subjectSlug ?? ""),
        subjectName: String(entry.subjectName ?? ""),
        scorePercent: Number(entry.scorePercent ?? 0),
        correctCount: Number(entry.correctCount ?? 0),
        totalCount: Number(entry.totalCount ?? 1),
        levelLabel: (entry.levelLabel as DiagnosticLevel) ?? "Foundations",
        topicBreakdown: Array.isArray(entry.topicBreakdown) ? (entry.topicBreakdown as TopicBreakdownEntry[]) : [],
        completedAt: typeof entry.completedAt === "string" ? entry.completedAt : new Date().toISOString(),
      }))
      .filter((entry) => Boolean(entry.subjectSlug)),
  );
}

export async function saveOnboardingDiagnostic(
  client: SupabaseClient,
  userId: string,
  subjectSlug: string,
  answers: Record<string, number>,
  serviceClient?: SupabaseClient,
): Promise<OnboardingDiagnosticResult> {
  const scored = scoreDiagnosticSubmission(subjectSlug, answers);
  const completedAt = new Date().toISOString();

  const { data, error } = await client
    .from("onboarding_diagnostic_results")
    .upsert(
      {
        student_id: userId,
        subject_slug: scored.subjectSlug,
        subject_name: scored.subjectName,
        score_percent: scored.scorePercent,
        correct_count: scored.correctCount,
        total_count: scored.totalCount,
        level_label: scored.levelLabel,
        topic_breakdown: scored.topicBreakdown,
        completed_at: completedAt,
      },
      { onConflict: "student_id,subject_slug" },
    )
    .select(
      "id,student_id,subject_slug,subject_name,score_percent,correct_count,total_count,level_label,topic_breakdown,completed_at",
    )
    .single<DbDiagnosticRow>();

  if (!error && data) {
    return mapRow(data);
  }
  if (!isMissingTableError(error)) {
    throw new DomainError("unavailable");
  }

  const admin = serviceClient ?? createServiceRoleClient();
  const { data: userRes, error: getErr } = await admin.auth.admin.getUserById(userId);
  if (getErr || !userRes.user) throw new DomainError("unavailable");

  const existingMeta = (userRes.user.user_metadata ?? {}) as Record<string, unknown>;
  const existing = readMetadataDiagnostics(existingMeta, userId).filter(
    (entry) => entry.subjectSlug !== scored.subjectSlug,
  );
  const saved: OnboardingDiagnosticResult = {
    id: randomUUID(),
    studentId: userId,
    subjectSlug: scored.subjectSlug,
    subjectName: scored.subjectName,
    scorePercent: scored.scorePercent,
    correctCount: scored.correctCount,
    totalCount: scored.totalCount,
    levelLabel: scored.levelLabel,
    topicBreakdown: scored.topicBreakdown,
    completedAt,
  };
  const updated = sortByCompletedDesc([saved, ...existing]);
  const { error: updErr } = await admin.auth.admin.updateUserById(userId, {
    user_metadata: {
      ...existingMeta,
      onboarding_diagnostics: updated,
    },
  });
  if (updErr) throw new DomainError("unavailable");
  return saved;
}

export async function listMyOnboardingDiagnostics(
  client: SupabaseClient,
  userId: string,
  serviceClient?: SupabaseClient,
): Promise<OnboardingDiagnosticResult[]> {
  const { data, error } = await client
    .from("onboarding_diagnostic_results")
    .select(
      "id,student_id,subject_slug,subject_name,score_percent,correct_count,total_count,level_label,topic_breakdown,completed_at",
    )
    .eq("student_id", userId)
    .order("completed_at", { ascending: false });

  if (!error) {
    return ((data ?? []) as DbDiagnosticRow[]).map(mapRow);
  }
  if (!isMissingTableError(error)) {
    throw new DomainError("unavailable");
  }

  const admin = serviceClient ?? createServiceRoleClient();
  const { data: userRes, error: getErr } = await admin.auth.admin.getUserById(userId);
  if (getErr || !userRes.user) return [];
  return readMetadataDiagnostics(userRes.user.user_metadata as Record<string, unknown> | undefined, userId);
}

export async function listStudentDiagnosticsForTutor(
  client: SupabaseClient,
  tutorUserId: string,
  studentIds: string[],
  serviceClient?: SupabaseClient,
): Promise<OnboardingDiagnosticResult[]> {
  const uniqueIds = Array.from(new Set(studentIds.filter(Boolean)));
  if (!uniqueIds.length) return [];

  const { data, error } = await client
    .from("onboarding_diagnostic_results")
    .select(
      "id,student_id,subject_slug,subject_name,score_percent,correct_count,total_count,level_label,topic_breakdown,completed_at",
    )
    .in("student_id", uniqueIds)
    .order("completed_at", { ascending: false });

  if (!error) {
    return ((data ?? []) as DbDiagnosticRow[]).map(mapRow);
  }
  if (!isMissingTableError(error)) {
    throw new DomainError("unavailable");
  }

  // Fallback when table is not yet pushed: verify tutor-student booking link before reading user_metadata.
  const { data: bookings, error: bookingErr } = await client
    .from("bookings")
    .select("student_id, tutor_profiles!inner(user_id)")
    .in("student_id", uniqueIds)
    .eq("tutor_profiles.user_id", tutorUserId);

  if (bookingErr || !bookings?.length) return [];

  const verifiedStudentIds = Array.from(new Set(bookings.map((row: { student_id: string }) => row.student_id)));
  const admin = serviceClient ?? createServiceRoleClient();
  const collected: OnboardingDiagnosticResult[] = [];
  for (const sid of verifiedStudentIds) {
    const { data: userRes, error: getErr } = await admin.auth.admin.getUserById(sid);
    if (getErr || !userRes.user) continue;
    collected.push(...readMetadataDiagnostics(userRes.user.user_metadata as Record<string, unknown> | undefined, sid));
  }
  return sortByCompletedDesc(collected);
}
