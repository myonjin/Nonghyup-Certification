import type { QuizMode, QuizQuestion } from "./quiz";

/** 통신연수 과목. 탭에 보이는 순서이고, 값은 quiz_sets.subject와 같다. */
export const TRAINING_SUBJECTS = [
  ["deposit_card", "수신·카드"],
  ["bancassurance", "방카"],
  ["fx", "외환"],
  ["loan", "여신"],
] as const;
export type TrainingSubject = (typeof TRAINING_SUBJECTS)[number][0];

/** 통신연수에서 푸는 문제 유형. 단답형과 약술형은 DB에 남겨 두고 불러오지 않는다. */
export const TRAINING_KINDS = ["ox", "multiple_choice"] as const;

const BUNDLES = [
  ["all", "총문제"],
  ["exam", "기출"],
  ["practice", "연습문제"],
] as const;
type BundleKind = (typeof BUNDLES)[number][0];

/**
 * 과목마다 보이는 묶음의 id. 풀이 기록이 이 id로 저장되므로 바꾸지 않는다.
 * DB에도 같은 id의 빈 문제집이 있다(20261231082250_training_subjects.sql).
 */
const BUNDLE_IDS: Record<TrainingSubject, Record<BundleKind, string>> = {
  deposit_card: {
    all: "1658a3fc-7508-447f-9196-f34cc87eb5ab",
    exam: "6ddcaed1-eee5-4d17-96be-4f7c66372cbf",
    practice: "84fd2d40-bbaf-4851-b40b-5a230528a005",
  },
  bancassurance: {
    all: "0cca7e45-806f-4d17-93c3-53f57717ab3d",
    exam: "f601c03d-7ec6-46ae-a579-984283aa5370",
    practice: "dfd1b8b0-dec0-436c-8689-c01a9880ebfe",
  },
  fx: {
    all: "935fcd61-7f26-4542-b7a4-0091c8f0ff42",
    exam: "ae0d182f-ccc0-41ea-b977-d92b5bb9d41f",
    practice: "1f108a1e-bbf1-48b5-8738-7388fdd27b81",
  },
  loan: {
    all: "c90a005e-837c-4d1f-b3c1-b76f67ab85cc",
    exam: "e296b280-6638-4ab6-bb80-ad4286ea0658",
    practice: "4f5d3fb1-f49c-41b7-93cf-39901873436a",
  },
};

export type TrainingBundle = {
  id: string;
  subject: TrainingSubject;
  subjectName: string;
  kind: BundleKind;
  name: string;
};

const bundles: TrainingBundle[] = TRAINING_SUBJECTS.flatMap(([subject, subjectName]) =>
  BUNDLES.map(([kind, name]) => ({
    id: BUNDLE_IDS[subject][kind],
    subject,
    subjectName,
    kind,
    name,
  })),
);

export const trainingBundle = (id: string) => bundles.find((bundle) => bundle.id === id);
export const subjectBundles = (subject: string) =>
  bundles.filter((bundle) => bundle.subject === subject);

export type TrainingQuestion = QuizQuestion & {
  category: "exam" | "practice";
  /** 같은 문제가 여러 시험지에 실렸을 때 대표 문제의 id */
  duplicate_of: string | null;
};

/** 같은 문제는 한 번만 남긴다. 대표 문제가 묶음 안에 있으면 대표를, 없으면 처음 나온 사본을 쓴다. */
function withoutCopies(rows: readonly TrainingQuestion[]) {
  const present = new Set(rows.map((question) => question.id));
  const shown = new Set<string>();
  return rows.filter(({ duplicate_of: original }) => {
    if (!original) return true;
    if (present.has(original) || shown.has(original)) return false;
    shown.add(original);
    return true;
  });
}

export function bundleQuestions(
  rows: readonly TrainingQuestion[],
  kind: BundleKind,
  mode: QuizMode,
): QuizQuestion[] {
  const members = kind === "all" ? rows : rows.filter((question) => question.category === kind);
  return withoutCopies(members)
    .filter((question) => mode === "all" || question.question_kind === mode)
    .map(({ category: _category, duplicate_of: _original, ...question }, index) => ({
      ...question,
      question_no: index + 1,
    }));
}
