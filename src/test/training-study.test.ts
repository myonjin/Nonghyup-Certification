import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  bundleQuestions,
  subjectBundles,
  TRAINING_SUBJECTS,
  trainingBundle,
  type TrainingQuestion,
} from "@/lib/training-study";

const row = (
  id: string,
  category: TrainingQuestion["category"],
  extra: Partial<TrainingQuestion> = {},
): TrainingQuestion => ({
  id,
  question_no: 7,
  prompt: `문제 ${id}`,
  choices: ["O", "X"],
  answer_index: 0,
  explanation: "해설",
  question_kind: "ox",
  model_answer: null,
  duplicate_of: null,
  category,
  ...extra,
});
const ids = (questions: { id: string }[]) => questions.map((q) => q.id);

describe("training bundles", () => {
  it("shows subjects in the order the owner gave", () => {
    expect(TRAINING_SUBJECTS.map(([, name]) => name)).toEqual([
      "수신·카드",
      "방카",
      "외환",
      "여신",
    ]);
  });

  it("offers 총문제, 기출 and 연습문제 for each subject and finds them by id", () => {
    for (const [subject, name] of TRAINING_SUBJECTS) {
      const bundles = subjectBundles(subject);
      expect(bundles.map((bundle) => bundle.name)).toEqual(["총문제", "기출", "연습문제"]);
      for (const bundle of bundles) {
        expect(trainingBundle(bundle.id)).toEqual(bundle);
        expect(bundle.subjectName).toBe(name);
      }
    }
    const all = TRAINING_SUBJECTS.flatMap(([subject]) => subjectBundles(subject));
    expect(new Set(all.map((bundle) => bundle.id)).size).toBe(12);
    expect(trainingBundle("")).toBeUndefined();
  });

  it("shows a question that appears on several papers once per bundle", () => {
    const rows = [
      row("practice", "practice"),
      row("copy-1", "exam", { duplicate_of: "practice" }),
      row("copy-2", "exam", { duplicate_of: "practice" }),
      row("other", "exam"),
    ];
    expect(ids(bundleQuestions(rows, "all", "all"))).toEqual(["practice", "other"]);
    expect(ids(bundleQuestions(rows, "exam", "all"))).toEqual(["copy-1", "other"]);
    expect(ids(bundleQuestions(rows, "practice", "all"))).toEqual(["practice"]);
  });

  it("keeps the original even when a copy comes first, so saved answers stay attached", () => {
    const rows = [row("copy", "exam", { duplicate_of: "original" }), row("original", "exam")];
    expect(ids(bundleQuestions(rows, "exam", "all"))).toEqual(["original"]);
  });

  it("keeps only the chosen question type and numbers the rest from 1", () => {
    const rows = [
      row("ox-1", "exam"),
      row("short", "exam", {
        question_kind: "short_answer",
        choices: ["맞혔어요", "다시 볼게요"],
        model_answer: "답",
      }),
      row("ox-2", "practice"),
    ];
    const result = bundleQuestions(rows, "all", "ox");
    expect(result.map((q) => [q.id, q.question_no])).toEqual([
      ["ox-1", 1],
      ["ox-2", 2],
    ]);
    expect(result[0]).not.toHaveProperty("duplicate_of");
    expect(result[0]).not.toHaveProperty("category");
    expect(bundleQuestions(rows, "practice", "short_answer")).toEqual([]);
  });

  it("has an empty set in the database for every bundle, because study records point at it", () => {
    const folder = join(process.cwd(), "supabase/migrations");
    const file = readdirSync(folder).find((name) => name.endsWith("_training_subjects.sql"));
    const sql = readFileSync(join(folder, file!), "utf8");
    for (const [subject] of TRAINING_SUBJECTS)
      for (const { id, subjectName, name } of subjectBundles(subject))
        expect(sql).toContain(
          `('${id}', 'training', '${subject}', 'bundle', '${subjectName} ${name}'`,
        );
  });
});
