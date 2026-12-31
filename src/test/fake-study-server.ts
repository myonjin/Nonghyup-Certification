type Row = Record<string, unknown>;

/** 서버 자리에 두는 작은 표. 과목으로 거르고 한 번에 범위만큼 준다. */
export const server = { sets: [] as Row[], questions: [] as Row[], questionRequests: 0 };

export function getSupabase() {
  return {
    auth: { getSession: () => Promise.resolve({ data: { session: null } }) },
    from: (table: "quiz_sets" | "quiz_questions") => {
      let subject: unknown;
      let from = 0;
      let to = Infinity;
      const request = {
        select: () => request,
        order: () => request,
        abortSignal: () => request,
        eq: (column: string, value: unknown) => {
          if (column === "quiz_sets.subject") subject = value;
          return request;
        },
        range: (start: number, end: number) => {
          [from, to] = [start, end];
          return request;
        },
        then: (resolve: (result: { data: Row[]; error: null }) => void) => {
          if (table === "quiz_sets") return resolve({ data: server.sets, error: null });
          server.questionRequests += 1;
          const rows = server.questions.filter((row) => row["subject"] === subject);
          resolve({ data: rows.slice(from, to + 1), error: null });
        },
      };
      return request;
    },
  };
}

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

export const fxQuestion = (
  n: number,
  title: string,
  no: number,
  category = "exam",
  extra: Row = {},
): Row => ({
  subject: "fx",
  id: uuid(n),
  question_no: no,
  prompt: `문제 ${n}`,
  choices: ["O", "X"],
  answer_index: 0,
  explanation: "해설",
  question_kind: "ox",
  model_answer: null,
  duplicate_of: null,
  quiz_sets: { title, category },
  ...extra,
});
export const copyOf = (n: number) => ({ duplicate_of: uuid(n) });

export const trainingSet = (n: number, title: string, subject: string, count: number): Row => ({
  id: uuid(900 + n),
  title,
  exam_year: null,
  source_label: "교재 기준",
  cert_id: null,
  area: "training",
  subject,
  quiz_questions: [{ count }],
});
