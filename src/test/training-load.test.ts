import { QueryClient } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { quizQuestionsQuery } from "@/lib/quiz";
import { subjectBundles } from "@/lib/training-study";
import { copyOf, fxQuestion, server } from "./fake-study-server";

vi.mock("@/lib/supabase", () => import("./fake-study-server"));

const [all, exam, practice] = subjectBundles("fx");
let client: QueryClient;
beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  server.questionRequests = 0;
});
const prompts = async (id: string) =>
  (await client.fetchQuery(quizQuestionsQuery(id))).map((q) => q.prompt);

describe("loading a training bundle", () => {
  it("reads the subject once and serves every bundle in book order from it", async () => {
    server.questions = [
      fxQuestion(1, "외환 2권 · 2차평가 A", 1),
      fxQuestion(2, "외환 1권 · 평가 모음 A", 2, "exam", copyOf(3)),
      fxQuestion(3, "외환 1권 · 연습 1장", 5, "practice"),
      fxQuestion(4, "외환 1권 · 평가 모음 A", 1),
    ];
    expect(await prompts(all!.id)).toEqual(["문제 3", "문제 4", "문제 1"]);
    expect(await prompts(exam!.id)).toEqual(["문제 4", "문제 2", "문제 1"]);
    expect(await prompts(practice!.id)).toEqual(["문제 3"]);
    expect(server.questionRequests).toBe(1);
  });

  it("leaves out short-answer and essay questions", async () => {
    const written = { choices: ["맞혔어요", "다시 볼게요"], model_answer: "답" };
    server.questions = [
      fxQuestion(1, "외환 1권", 1),
      fxQuestion(2, "외환 1권", 2, "exam", { ...written, question_kind: "short_answer" }),
      fxQuestion(3, "외환 1권", 3, "exam", { ...written, question_kind: "essay" }),
      fxQuestion(4, "외환 1권", 4, "exam", { question_kind: "multiple_choice" }),
    ];
    expect(await prompts(all!.id)).toEqual(["문제 1", "문제 4"]);
  });

  it("keeps reading when a subject has more questions than one page", async () => {
    server.questions = Array.from({ length: 501 }, (_, i) => fxQuestion(i, "외환 1권", i + 1));
    expect(await prompts(all!.id)).toHaveLength(501);
    expect(server.questionRequests).toBe(2);
  });
});
