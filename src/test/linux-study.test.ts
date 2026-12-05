import { describe, it, expect } from "vitest";
import { quizQuestionSchema } from "@/lib/quiz";
import sets from "../../content/linux-master/questions.json";
import manifest from "@/lib/linux-study-sets.json";

describe("Linux Master 2 first exam content", () => {
  it("keeps all 187 imported questions and adds 20 clearly labeled OX questions", () => {
    const questions = sets.flatMap((s) => s.questions);
    expect(sets).toHaveLength(10);
    expect(questions).toHaveLength(207);
    expect(new Set(questions.map((q) => q.id)).size).toBe(207);
    expect(questions.filter((q) => q.source_id.startsWith("pdf-"))).toHaveLength(127);
    expect(questions.filter((q) => q.source_id.startsWith("summary-"))).toHaveLength(60);
    expect(questions.filter((q) => q.question_kind === "ox")).toHaveLength(20);
    expect(questions.filter((q) => q.explanation.includes("복원 문항 확인사항:"))).toHaveLength(32);
    for (const set of sets) {
      expect(set.cert_id).toBe("linux-2");
      expect(set.exam_year).toBeNull();
      expect(set.questions.length).toBeLessThanOrEqual(100);
      expect(new Set(set.questions.map((q) => q.question_no)).size).toBe(set.questions.length);
      expect(manifest.find((m) => m.id === set.id)?.count).toBe(set.questions.length);
      for (const q of set.questions)
        expect(quizQuestionSchema.safeParse(q).success, q.source_id).toBe(true);
    }
  });
});
