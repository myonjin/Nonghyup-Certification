import collections from "./quiz-collections.json";
export const isQuizCollection = (id: string) => collections.some((c) => c.id === id);
import { z } from "zod";
import { getSupabase } from "./supabase";

export const quizQuestionSchema = z
  .object({
    question_kind: z.enum(["multiple_choice", "ox"]).optional(),
    id: z.string().uuid(),
    question_no: z.number().int().positive(),
    prompt: z.string().trim().min(1),
    choices: z.array(z.string().trim().min(1)).min(2).max(5),
    answer_index: z.number().int().nonnegative(),
    explanation: z.string(),
  })
  .refine(
    (q) =>
      q.question_kind !== "ox" ||
      (q.choices.length === 2 && q.choices[0] === "O" && q.choices[1] === "X"),
    "OX 보기는 O, X 순서여야 해요.",
  )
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
const countedQuizSetSchema = quizSetSchema.extend({
  quiz_questions: z.array(z.object({ count: z.number().int().nonnegative() })),
});
export type CountedQuizSet = QuizSet & { count: number };

export async function loadQuizSets(certId: string): Promise<CountedQuizSet[]> {
  const client = getSupabase();
  if (!client) throw new Error("서버 연결을 확인해 주세요.");
  const { data, error } = await client
    .from("quiz_sets")
    .select("id,title,exam_year,source_label,quiz_questions(count)")
    .eq("cert_id", certId)
    .eq("area", "certification")
    .eq("status", "published")
    .order("exam_year", { ascending: false, nullsFirst: false })
    .order("title", { ascending: true });
  if (error) throw error;
  const sets = z.array(countedQuizSetSchema).parse(data ?? []);
  const counts = new Map(sets.map((set) => [set.id, set.quiz_questions[0]?.count ?? 0]));
  return sets.map(({ quiz_questions, ...set }) => {
    const collection = collections.find((item) => item.id === set.id);
    const count = collection
      ? collection.members.reduce((total, id) => total + (counts.get(id) ?? 0), 0)
      : (quiz_questions[0]?.count ?? 0);
    return { ...set, count };
  });
}
export async function loadQuizQuestions(
  setId: string,
  mode: "all" | "ox" | "multiple_choice" = "all",
): Promise<QuizQuestion[]> {
  const collection = collections.find((c) => c.id === setId);
  if (collection) {
    const parts = await Promise.all(collection.members.map((id) => loadQuizQuestions(id, mode)));
    return parts.flat().map((question, index) => ({ ...question, question_no: index + 1 }));
  }
  const client = getSupabase();
  if (!client) throw new Error("서버 연결을 확인해 주세요.");
  // Bounded practice sessions; large source sets can be split into named parts.
  let request = client
    .from("quiz_questions")
    .select("id,question_no,prompt,choices,answer_index,explanation,question_kind")
    .eq("set_id", setId)
    .order("question_no")
    .limit(100);
  if (mode !== "all") request = request.eq("question_kind", mode);
  const { data, error } = await request;
  if (error) throw error;
  return z.array(quizQuestionSchema).parse(data ?? []);
}

export async function loadTrainingSets(): Promise<QuizSet[]> {
  const client = getSupabase();
  if (!client) throw new Error("서버에 연결하지 못했어요.");
  const { data, error } = await client
    .from("quiz_sets")
    .select("id,title,exam_year,source_label")
    .eq("area", "training")
    .eq("status", "published")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return z.array(quizSetSchema).parse(data ?? []);
}

export async function loadAvailableStudySets() {
  const client = getSupabase();
  if (!client) throw new Error("서버에 연결할 수 없어요.");
  const { data, error } = await client
    .from("quiz_sets")
    .select("id,title,exam_year,source_label,cert_id,area,quiz_questions(count)")
    .eq("status", "published")
    .order("title");
  if (error) throw error;
  const rows = z
    .array(
      quizSetSchema.extend({
        cert_id: z.string().nullable(),
        area: z.enum(["certification", "training"]),
        quiz_questions: z.array(z.object({ count: z.number() })),
      }),
    )
    .parse(data ?? []);
  return rows.filter((row) => (row.quiz_questions[0]?.count ?? 0) > 0);
}
export const availableStudyQuery = {
  queryKey: ["available-study-sets"],
  queryFn: loadAvailableStudySets,
};
