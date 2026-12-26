import type { TestDoc, TestUpsert } from "./api/learnApi";

/** How many questions a Daily Challenge should have. */
export const DAILY_QUESTIONS = 5;
export const MAX_QUESTIONS = 10;
export const MAX_OPTIONS = 6;
export const DEFAULT_INTRO = "Five quick questions. Take your time!";

/** The server replaces the whole test on save, so every field is sent back as it was unless changed. */
export function docToUpsert(doc: TestDoc, changes: Partial<TestUpsert> = {}): TestUpsert {
  return {
    slug: doc.slug,
    title: doc.title,
    courseIds: (doc.courseIds ?? []).map(String),
    isActive: doc.isActive !== false,
    recommended: Boolean(doc.recommended),
    kind: doc.kind ?? "test",
    subject: doc.subject ?? "",
    grades: doc.grades ?? [],
    dailyOn: doc.dailyOn ?? null,
    durationMins: doc.durationMins,
    totalMarks: doc.totalMarks,
    attemptsCount: doc.attemptsCount ?? 0,
    generalInstructions: doc.generalInstructions ?? "",
    testInstructions: doc.testInstructions ?? "",
    sections: (doc.sections ?? []).map((s) => ({ id: s.id, title: s.title, order: s.order ?? 0 })),
    questions: doc.questions.map((q) => ({
      publicId: q.publicId,
      sectionId: q.sectionId,
      type: "single",
      text: q.text,
      options: q.options.map((o) => ({ id: o.id, text: o.text })),
      correctOptionId: q.correctOptionId,
      marks: q.marks,
      negativeMarks: q.negativeMarks ?? 0,
      explanation: q.explanation ?? "",
    })),
    ...changes,
  };
}

/** A short random tag, so new ids never clash with old ones. */
export const shortId = () => Math.random().toString(36).slice(2, 8);
