import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  DIAGNOSTIC_SUBJECTS,
  getDiagnosticSubject,
  levelForScore,
  scoreDiagnosticSubmission,
} from "../../src/domains/learning/diagnostic-bank";
import { isMissingTableError, listStudentDiagnosticsForTutor } from "../../src/domains/learning/onboarding-diagnostics";
import { DomainError } from "../../src/domains/shared/errors";

vi.mock("server-only", () => ({}));

describe("diagnostic-bank", () => {
  it("provides 5 well-formed questions for each of the 4 subjects", () => {
    expect(DIAGNOSTIC_SUBJECTS.map((s) => s.slug)).toEqual(["math", "science", "reading-writing", "computer-science"]);
    for (const subject of DIAGNOSTIC_SUBJECTS) {
      expect(subject.questions).toHaveLength(5);
      for (const q of subject.questions) {
        expect(q.options).toHaveLength(4);
        expect(q.correctIndex).toBeGreaterThanOrEqual(0);
        expect(q.correctIndex).toBeLessThanOrEqual(3);
        expect(q.topic.trim().length).toBeGreaterThan(0);
        expect(q.prompt.trim().length).toBeGreaterThan(0);
      }
    }
  });

  it("resolves subjects by slug or name case-insensitively", () => {
    expect(getDiagnosticSubject("math")?.name).toBe("Math");
    expect(getDiagnosticSubject("MATH")?.slug).toBe("math");
    expect(getDiagnosticSubject("Reading/Writing")?.slug).toBe("reading-writing");
    expect(getDiagnosticSubject("Computer Science")?.slug).toBe("computer-science");
    expect(getDiagnosticSubject("unknown-subject")).toBeNull();
  });

  it("assigns accurate level thresholds", () => {
    expect(levelForScore(0)).toBe("Foundations");
    expect(levelForScore(39)).toBe("Foundations");
    expect(levelForScore(40)).toBe("Developing");
    expect(levelForScore(69)).toBe("Developing");
    expect(levelForScore(70)).toBe("Proficient");
    expect(levelForScore(89)).toBe("Proficient");
    expect(levelForScore(90)).toBe("Advanced");
    expect(levelForScore(100)).toBe("Advanced");
  });

  it("scores submissions accurately with topic breakdown", () => {
    const math = getDiagnosticSubject("math")!;
    const allCorrect = Object.fromEntries(math.questions.map((q) => [q.id, q.correctIndex]));
    expect(scoreDiagnosticSubmission("math", allCorrect)).toMatchObject({
      subjectSlug: "math",
      subjectName: "Math",
      scorePercent: 100,
      correctCount: 5,
      totalCount: 5,
      levelLabel: "Advanced",
    });

    const fourCorrect = {
      ...allCorrect,
      [math.questions[0].id]: (math.questions[0].correctIndex + 1) % 4,
    };
    const proficient = scoreDiagnosticSubmission("math", fourCorrect);
    expect(proficient.scorePercent).toBe(80);
    expect(proficient.correctCount).toBe(4);
    expect(proficient.levelLabel).toBe("Proficient");
    expect(proficient.topicBreakdown[0]).toEqual({
      topic: math.questions[0].topic,
      correct: 0,
      total: 1,
    });

    const twoCorrect = {
      [math.questions[0].id]: math.questions[0].correctIndex,
      [math.questions[1].id]: math.questions[1].correctIndex,
    };
    expect(scoreDiagnosticSubmission("math", twoCorrect)).toMatchObject({
      scorePercent: 40,
      correctCount: 2,
      levelLabel: "Developing",
    });

    expect(scoreDiagnosticSubmission("math", {})).toMatchObject({
      scorePercent: 0,
      correctCount: 0,
      levelLabel: "Foundations",
    });
  });

  it("throws when scoring an unknown subject", () => {
    expect(() => scoreDiagnosticSubmission("history", {})).toThrow(/Unknown diagnostic subject/);
  });
});

describe("onboarding-diagnostics", () => {
  it("matches only missing-table errors in isMissingTableError", () => {
    expect(isMissingTableError({ code: "42P01", message: "relation does not exist" })).toBe(true);
    expect(isMissingTableError({ code: "PGRST205", message: "schema cache miss" })).toBe(true);
    expect(
      isMissingTableError({
        message: 'relation "public.onboarding_diagnostic_results" does not exist',
      }),
    ).toBe(true);
    expect(
      isMissingTableError({
        message: "Could not find the table 'public.onboarding_diagnostic_results' in the schema cache",
      }),
    ).toBe(true);

    expect(
      isMissingTableError({
        code: "42501",
        message: 'new row violates row-level security policy for table "onboarding_diagnostic_results"',
      }),
    ).toBe(false);
    expect(
      isMissingTableError({
        code: "23503",
        message: 'insert or update on table "onboarding_diagnostic_results" violates foreign key constraint',
      }),
    ).toBe(false);
    expect(isMissingTableError(null)).toBe(false);
  });

  it("throws DomainError('unavailable') on non-missing-table errors like RLS 42501", async () => {
    const client = {
      from: vi.fn(() => ({
        select: vi.fn().mockReturnThis(),
        in: vi.fn().mockReturnThis(),
        order: vi.fn().mockResolvedValue({
          data: null,
          error: {
            code: "42501",
            message: 'permission denied for table "onboarding_diagnostic_results"',
          },
        }),
      })),
    } as unknown as SupabaseClient;

    const getUserById = vi.fn();
    const serviceClient = { auth: { admin: { getUserById } } } as unknown as SupabaseClient;

    await expect(listStudentDiagnosticsForTutor(client, "tutor-user-1", ["student-1"], serviceClient)).rejects.toThrow(
      DomainError,
    );
    expect(getUserById).not.toHaveBeenCalled();
  });

  it("enforces booking authorization in fallback mode when table is missing", async () => {
    const createClient = (bookedStudents: Array<{ student_id: string }>) =>
      ({
        from: vi.fn((table: string) => {
          if (table === "onboarding_diagnostic_results") {
            return {
              select: vi.fn().mockReturnThis(),
              in: vi.fn().mockReturnThis(),
              order: vi.fn().mockResolvedValue({
                data: null,
                error: { code: "PGRST205", message: "Could not find the table" },
              }),
            };
          }
          return {
            select: vi.fn().mockReturnThis(),
            in: vi.fn().mockReturnThis(),
            eq: vi.fn().mockResolvedValue({ data: bookedStudents, error: null }),
          };
        }),
      }) as unknown as SupabaseClient;

    const getUserById = vi.fn().mockResolvedValue({
      data: {
        user: {
          id: "student-1",
          user_metadata: {
            onboarding_diagnostics: [
              {
                id: "diag-1",
                subjectSlug: "math",
                subjectName: "Math",
                scorePercent: 80,
                correctCount: 4,
                totalCount: 5,
                levelLabel: "Proficient",
                topicBreakdown: [],
                completedAt: "2026-12-03T12:00:00.000Z",
              },
            ],
          },
        },
      },
      error: null,
    });
    const serviceClient = { auth: { admin: { getUserById } } } as unknown as SupabaseClient;

    const unauthorized = await listStudentDiagnosticsForTutor(
      createClient([]),
      "tutor-user-1",
      ["student-1"],
      serviceClient,
    );
    expect(unauthorized).toEqual([]);
    expect(getUserById).not.toHaveBeenCalled();

    const authorized = await listStudentDiagnosticsForTutor(
      createClient([{ student_id: "student-1" }]),
      "tutor-user-1",
      ["student-1"],
      serviceClient,
    );
    expect(getUserById).toHaveBeenCalledWith("student-1");
    expect(authorized).toHaveLength(1);
    expect(authorized[0]).toMatchObject({
      studentId: "student-1",
      subjectSlug: "math",
      levelLabel: "Proficient",
    });
  });
});
