import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import { getSupabase } from "./supabase";
import collections from "./quiz-collections.json";

export const isQuizCollection = (id: string) => collections.some((c) => c.id === id);

const kinds = ["multiple_choice", "ox", "short_answer", "essay"] as const;
export const quizModeSchema = z.enum(["all", ...kinds]);
export type QuizMode = z.infer<typeof quizModeSchema>;
export const SELF_GRADES = ["맞혔어요", "다시 볼게요"] as const;
export function isWritten(q: { question_kind?: (typeof kinds)[number] | undefined }) {
  return q.question_kind === "short_answer" || q.question_kind === "essay";
}

export const quizQuestionSchema = z
  .object({
    question_kind: z.enum(kinds).optional(),
    model_answer: z.string().trim().min(1).nullish(),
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
  .refine((q) => q.answer_index < q.choices.length, "정답 번호가 보기 범위를 벗어났어요.")
  .refine(
    (q) =>
      isWritten(q)
        ? !!q.model_answer &&
          !!q.explanation.trim() &&
          q.answer_index === 0 &&
          q.choices.length === SELF_GRADES.length &&
          SELF_GRADES.every((label, i) => q.choices[i] === label)
        : q.model_answer == null,
    "단답형과 약술형에는 모범답안, 해설, 자기채점 선택지가 필요해요.",
  );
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

const QUESTION_COLUMNS =
  "id,question_no,prompt,choices,answer_index,explanation,question_kind,model_answer";
const collectionQuestionSchema = quizQuestionSchema.and(z.object({ set_id: z.string().uuid() }));
const COLLECTION_PAGE_SIZE = 500;

async function loadCollectionQuestions(
  members: string[],
  mode: QuizMode,
  signal?: AbortSignal,
): Promise<QuizQuestion[]> {
  const client = getSupabase();
  if (!client) throw new Error("서버 연결을 확인해 주세요.");
  const grouped = new Map(members.map((id) => [id, [] as QuizQuestion[]]));
  for (let start = 0; ; start += COLLECTION_PAGE_SIZE) {
    let request = client
      .from("quiz_questions")
      .select(`set_id,${QUESTION_COLUMNS}`)
      .in("set_id", members)
      .order("set_id")
      .order("question_no")
      .range(start, start + COLLECTION_PAGE_SIZE - 1);
    if (mode !== "all") request = request.eq("question_kind", mode);
    if (signal) request = request.abortSignal(signal);
    const { data, error } = await request;
    if (error) throw error;
    const page = z.array(collectionQuestionSchema).parse(data ?? []);
    for (const { set_id, ...question } of page) grouped.get(set_id)?.push(question);
    if (page.length < COLLECTION_PAGE_SIZE) break;
  }
  return members
    .flatMap((id) => grouped.get(id) ?? [])
    .map((question, index) => ({ ...question, question_no: index + 1 }));
}

export async function loadQuizQuestions(
  setId: string,
  mode: QuizMode = "all",
  signal?: AbortSignal,
): Promise<QuizQuestion[]> {
  const collection = collections.find((c) => c.id === setId);
  if (collection) return loadCollectionQuestions(collection.members, mode, signal);
  const client = getSupabase();
  if (!client) throw new Error("서버 연결을 확인해 주세요.");
  let request = client
    .from("quiz_questions")
    .select(QUESTION_COLUMNS)
    .eq("set_id", setId)
    .order("question_no")
    .limit(100);
  if (mode !== "all") request = request.eq("question_kind", mode);
  if (signal) request = request.abortSignal(signal);
  const { data, error } = await request;
  if (error) throw error;
  return z.array(quizQuestionSchema).parse(data ?? []);
}

export function quizQuestionsQuery(setId: string, mode: QuizMode = "all") {
  return queryOptions({
    queryKey: ["quiz-questions", setId, mode],
    queryFn: ({ signal }) => loadQuizQuestions(setId, mode, signal),
    staleTime: 5 * 60_000,
  });
}

const catalogSchema = countedQuizSetSchema.extend({
  cert_id: z.string().nullable(),
  area: z.enum(["certification", "training"]),
});

async function loadStudyCatalog() {
  const client = getSupabase();
  if (!client) throw new Error("서버에 연결할 수 없어요.");
  const { data, error } = await client
    .from("quiz_sets")
    .select("id,title,exam_year,source_label,cert_id,area,quiz_questions(count)")
    .eq("status", "published")
    .order("title");
  if (error) throw error;
  return z.array(catalogSchema).parse(data ?? []);
}

const studyCatalogQuery = queryOptions({
  queryKey: ["available-study-sets"],
  queryFn: loadStudyCatalog,
  staleTime: 2 * 60_000,
});

export const availableStudyQuery = {
  ...studyCatalogQuery,
  // Combined sets share their member questions. Leave them out of totals on the study tab.
  select: (sets: Awaited<ReturnType<typeof loadStudyCatalog>>) =>
    sets.filter((set) => (set.quiz_questions[0]?.count ?? 0) > 0),
};

// 선택한 유형의 개수만 받는다. 문제 본문과 정답은 문제집을 열 때 불러온다.
export function trainingCountsQuery(mode: QuizMode) {
  return queryOptions({
    queryKey: ["training-counts", mode],
    queryFn: async ({ signal }) => {
      const client = getSupabase();
      if (!client) throw new Error("서버에 연결할 수 없어요.");
      const { data, error } = await client
        .from("quiz_sets")
        .select("id,quiz_questions(count)")
        .eq("area", "training")
        .eq("status", "published")
        .eq("quiz_questions.question_kind", mode)
        .abortSignal(signal);
      if (error) throw error;
      const rows = z
        .array(countedQuizSetSchema.pick({ id: true, quiz_questions: true }))
        .parse(data);
      return Object.fromEntries(rows.map((row) => [row.id, row.quiz_questions[0]?.count ?? 0]));
    },
    enabled: mode !== "all",
    staleTime: 2 * 60_000,
  });
}

export function certificationStudyQuery(certId: string) {
  return {
    ...studyCatalogQuery,
    select: (allSets: Awaited<ReturnType<typeof loadStudyCatalog>>): CountedQuizSet[] => {
      const sets = allSets.filter((set) => set.cert_id === certId && set.area === "certification");
      const counts = new Map(sets.map((set) => [set.id, set.quiz_questions[0]?.count ?? 0]));
      return sets
        .map(({ quiz_questions, ...set }) => {
          const collection = collections.find((item) => item.id === set.id);
          const count = collection
            ? collection.members.reduce((total, id) => total + (counts.get(id) ?? 0), 0)
            : (quiz_questions[0]?.count ?? 0);
          return { ...set, count };
        })
        .filter((set) => set.count > 0);
    },
  };
}
