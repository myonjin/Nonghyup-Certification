import { z } from "zod";
import { getSupabase } from "./supabase";

export const quizQuestionSchema = z
  .object({
    id: z.string().uuid(),
    question_no: z.number().int().positive(),
    prompt: z.string().trim().min(1),
    choices: z.array(z.string().trim().min(1)).min(2).max(5),
    answer_index: z.number().int().nonnegative(),
    explanation: z.string(),
  })
  .refine((q) => q.answer_index < q.choices.length, "정답 번호가 보기 범위를 벗어났어요.");
export type QuizQuestion = z.infer<typeof quizQuestionSchema>;
export const quizSetSchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  exam_year: z.number().nullable(),
  source_label: z.string(),
});
export type QuizSet = z.infer<typeof quizSetSchema>;
export function quizResult(questions: readonly QuizQuestion[], answers: readonly number[]) {
  const wrong = questions.filter((q, index) => answers[index] !== q.answer_index);
  return { correct: questions.length - wrong.length, total: questions.length, wrong };
}
export async function loadQuizSets(certId: string): Promise<QuizSet[]> {
  const client = getSupabase();
  if (!client) throw new Error("서버 연결을 확인해 주세요.");
  const { data, error } = await client
    .from("quiz_sets")
    .select("id,title,exam_year,source_label")
    .eq("cert_id", certId)
    .eq("status", "published")
    .order("exam_year", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false });
  if (error) throw error;
  return z.array(quizSetSchema).parse(data ?? []);
}
export async function loadQuizQuestions(setId: string): Promise<QuizQuestion[]> {
  const client = getSupabase();
  if (!client) throw new Error("서버 연결을 확인해 주세요.");
  // Bounded practice sessions; large source sets can be split into named parts.
  const { data, error } = await client
    .from("quiz_questions")
    .select("id,question_no,prompt,choices,answer_index,explanation")
    .eq("set_id", setId)
    .order("question_no")
    .limit(100);
  if (error) throw error;
  return z.array(quizQuestionSchema).parse(data ?? []);
}
