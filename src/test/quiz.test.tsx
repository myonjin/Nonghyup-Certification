import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { QuizPlayer } from "@/components/QuizPlayer";
import { parseStudyState, serializeStudyState } from "@/lib/study-progress";
import { quizQuestionSchema, quizResult, type QuizQuestion } from "@/lib/quiz";

beforeEach(() => localStorage.clear());

const questions: QuizQuestion[] = [
  {
    id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    question_no: 1,
    prompt: "테스트 문제 A",
    choices: ["선택 A", "선택 B"],
    answer_index: 1,
    explanation: "테스트 해설 A",
  },
  {
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    question_no: 2,
    prompt: "테스트 문제 B",
    choices: ["선택 C", "선택 D"],
    answer_index: 0,
    explanation: "테스트 해설 B",
  },
];
describe("quiz foundation", () => {
  it("rejects invalid answer indexes and blank choices before starting a session", () => {
    expect(quizQuestionSchema.safeParse({ ...questions[0], answer_index: 2 }).success).toBe(false);
    expect(quizQuestionSchema.safeParse({ ...questions[0], choices: [" ", "valid"] }).success).toBe(
      false,
    );
  });
  it("counts unanswered questions as wrong and preserves retry question order", () => {
    expect(quizResult(questions, [])).toMatchObject({ correct: 0, total: 2, wrong: questions });
    expect(quizResult(questions, [1, 1])).toMatchObject({
      correct: 1,
      total: 2,
      wrong: [questions[1]],
    });
  });
  it("highlights the question condition only and returns focus when clearing from feedback", () => {
    const q = {
      ...questions[0]!,
      prompt: "다음 중 적절하지 않은 것은?",
      choices: ["틀린 설명", "다른 설명"],
    };
    render(<QuizPlayer storageKey="undo" questions={[q]} onExit={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: /전체 새로 풀기/ }));
    expect(screen.getByRole("heading").querySelector("mark")).toHaveTextContent("적절하지 않은");
    const option = screen.getByRole("button", { name: "1. 틀린 설명" });
    expect(option.querySelector("mark")).toBeNull();
    fireEvent.click(option);
    fireEvent.click(screen.getByRole("button", { name: "선택 취소" }));
    expect(option).toHaveFocus();
    expect(option).toHaveAttribute("aria-pressed", "false");
    expect(screen.queryByRole("button", { name: "결과 보기" })).not.toBeInTheDocument();
    expect(parseStudyState(localStorage.getItem("undo"), [q]).records).toEqual({});
  });
  it.each([
    [150, 120, false],
    [480, 120, true],
    [600, 900, true],
  ] as const)("aligns the next button at tap height %i with a %i px answer", (y, height, above) => {
    const scroll = vi.spyOn(window, "scrollBy").mockImplementation(() => {});
    const sizes = vi
      .spyOn(HTMLElement.prototype, "offsetHeight", "get")
      .mockImplementation(function (this: HTMLElement) {
        return this.tagName === "BUTTON" ? 56 : height;
      });
    const bounds = vi
      .spyOn(HTMLElement.prototype, "getBoundingClientRect")
      .mockImplementation(function (this: HTMLElement) {
        return { top: this.tagName === "BUTTON" ? 800 : 0, bottom: 56, height: 56 } as DOMRect;
      });
    try {
      render(<QuizPlayer storageKey="tap" questions={questions} onExit={vi.fn()} />);
      fireEvent.click(screen.getByRole("button", { name: /전체 새로 풀기/ }));
      fireEvent.click(screen.getByRole("button", { name: "1. 선택 A" }), { clientY: y, detail: 0 });
      const answer = screen.getByRole("group", { name: "정답 선지" });
      expect(answer).toHaveTextContent("선택 B");
      expect(answer.parentElement?.style.order).toBe(above ? "-1" : "");
      if (height === 900) expect(answer.parentElement?.style.overflowY).toBe("auto");
      expect(scroll).toHaveBeenCalledWith({ top: 828 - y, behavior: "instant" });
      fireEvent.click(screen.getByRole("button", { name: "다음 문제" }));
      expect(screen.getByText("테스트 문제 B")).toBeVisible();
    } finally {
      scroll.mockRestore();
      sizes.mockRestore();
      bounds.mockRestore();
    }
  });
  it("shows feedback immediately, lets the selected answer be cleared, and retries only mistakes", () => {
    render(<QuizPlayer storageKey="test-study" questions={questions} onExit={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: /전체 새로 풀기/ }));
    expect(screen.queryByRole("button", { name: "정답 확인" })).not.toBeInTheDocument();
    expect(screen.queryByText("테스트 해설 A")).not.toBeInTheDocument();
    const wrongChoice = screen.getByRole("button", { name: "1. 선택 A" });
    fireEvent.click(wrongChoice);
    expect(wrongChoice).toBeEnabled();
    expect(wrongChoice).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "2. 선택 B" })).toBeDisabled();
    expect(screen.getByText("테스트 해설 A")).toBeVisible();
    expect(screen.getByRole("group", { name: "정답 선지" })).toHaveTextContent("선택 B");
    fireEvent.click(wrongChoice);
    expect(screen.queryByRole("group", { name: "정답 선지" })).not.toBeInTheDocument();
    expect(wrongChoice).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("button", { name: "2. 선택 B" })).toBeEnabled();
    expect(screen.queryByText("테스트 해설 A")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "다음 문제" })).not.toBeInTheDocument();
    expect(parseStudyState(localStorage.getItem("test-study"), questions).records).toEqual({});
    fireEvent.click(wrongChoice);
    fireEvent.click(screen.getByRole("button", { name: "다음 문제" }));
    expect(
      parseStudyState(localStorage.getItem("test-study"), questions).records[questions[0]!.id],
    ).toMatchObject({ attempts: 1, wrongAttempts: 1 });
    expect(screen.queryByRole("button", { name: "정답 확인" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "1. 선택 C" }));
    expect(screen.getByRole("group", { name: "정답 선지" })).toHaveTextContent("선택 C");
    fireEvent.click(screen.getByRole("button", { name: "결과 보기" }));
    expect(screen.getByText("1 / 2 정답")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "틀린 1문제 다시 풀기" }));
    expect(screen.getByText("테스트 문제 A")).toBeVisible();
    expect(screen.queryByText("테스트 문제 B")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "2. 선택 B" }));
    fireEvent.click(screen.getByRole("button", { name: "결과 보기" }));
    expect(screen.getByText("모두 맞혔어요!")).toBeVisible();
    expect(screen.queryByRole("button", { name: /틀린.*다시/ })).not.toBeInTheDocument();
  });
});

describe("OX practice", () => {
  const ox: QuizQuestion = {
    ...questions[0]!,
    question_kind: "ox",
    choices: ["O", "X"],
    answer_index: 0,
  };
  it("validates canonical O/X ordering", () => {
    expect(quizQuestionSchema.safeParse(ox).success).toBe(true);
    expect(quizQuestionSchema.safeParse({ ...ox, choices: ["X", "O"] }).success).toBe(false);
    expect(quizQuestionSchema.safeParse({ ...ox, choices: ["O", "X", "기타"] }).success).toBe(
      false,
    );
  });
  it("grades OX and allows correcting a wrong answer in retry", () => {
    render(<QuizPlayer storageKey="test-study" questions={[ox]} onExit={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: /전체 새로 풀기/ }));
    fireEvent.click(screen.getByRole("button", { name: "X" }));
    expect(screen.getByText("정답: O")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "결과 보기" }));
    expect(screen.getByText("0 / 1 정답")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "틀린 1문제 다시 풀기" }));
    fireEvent.click(screen.getByRole("button", { name: "O" }));
    fireEvent.click(screen.getByRole("button", { name: "결과 보기" }));
    expect(screen.getByText("모두 맞혔어요!")).toBeVisible();
  });
});

describe("study management", () => {
  it("resumes provisional answers after remount and retains bookmarks and history on new rounds", () => {
    const view = render(
      <QuizPlayer storageKey="resume-study" questions={questions} onExit={vi.fn()} />,
    );
    fireEvent.click(screen.getByRole("button", { name: /전체 새로 풀기/ }));
    fireEvent.click(screen.getByRole("button", { name: "북마크" }));
    fireEvent.click(screen.getByRole("button", { name: "1. 선택 A" }));
    view.unmount();
    render(<QuizPlayer storageKey="resume-study" questions={questions} onExit={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: /이어서 풀기/ }));
    expect(screen.getByRole("button", { name: "1. 선택 A" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("button", { name: "2. 선택 B" })).toBeDisabled();
    expect(screen.getByText("테스트 해설 A")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "다음 문제" }));
    fireEvent.click(screen.getByRole("button", { name: "잠시 멈추기" }));
    fireEvent.click(screen.getByRole("button", { name: /오답 풀기/ }));
    fireEvent.click(screen.getByRole("button", { name: "2. 선택 B" }));
    fireEvent.click(screen.getByRole("button", { name: "결과 보기" }));
    fireEvent.click(screen.getByRole("button", { name: "학습 관리로" }));
    expect(screen.getByRole("button", { name: /오답 풀기/ })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "복습 완료" }));
    expect(screen.getByText("2회 풀이 · 누적 오답 1회 · 최근 정답")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: /전체 새로 풀기/ }));
    expect(screen.getByRole("button", { name: "북마크" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: "잠시 멈추기" }));
    expect(screen.getByText("2회 풀이 · 누적 오답 1회 · 최근 정답")).toBeVisible();
  });

  it("advances a legacy checked answer without counting its attempt again", () => {
    const [first, second] = questions as [QuizQuestion, QuizQuestion];
    localStorage.setItem(
      "legacy-study",
      serializeStudyState(
        {
          records: {
            [first.id]: {
              choice: 0,
              correct: false,
              attempts: 1,
              wrongAttempts: 1,
              bookmarked: false,
              updatedAt: "2026-12-11T00:00:00Z",
            },
          },
          round: {
            ids: [first.id, second.id],
            answers: [0],
            checked: true,
            choice: 0,
            label: "기존 회차",
          },
        },
        questions,
      ),
    );
    render(<QuizPlayer storageKey="legacy-study" questions={questions} onExit={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: /이어서 풀기/ }));
    expect(screen.getByRole("button", { name: "1. 선택 A" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "다음 문제" }));
    expect(screen.getByRole("heading", { name: "테스트 문제 B" })).toBeVisible();
    expect(
      parseStudyState(localStorage.getItem("legacy-study"), questions).records[first.id],
    ).toMatchObject({ attempts: 1, wrongAttempts: 1 });
  });
});

it("keeps later review entries searchable and loads more on request", () => {
  const manyQuestions = Array.from({ length: 23 }, (_, i) => ({
    ...questions[0]!,
    id: `review-${i + 1}`,
    question_no: i + 1,
    prompt: `복습 문항 ${i + 1}`,
  }));
  const records = Object.fromEntries(
    manyQuestions.map((q) => [
      q.id,
      {
        choice: 0,
        correct: false,
        attempts: 1,
        wrongAttempts: 1,
        bookmarked: false,
        updatedAt: "2026-12-11T00:00:00Z",
      },
    ]),
  );
  localStorage.setItem("long-review", serializeStudyState({ records, round: null }, manyQuestions));
  render(<QuizPlayer storageKey="long-review" questions={manyQuestions} onExit={vi.fn()} />);

  expect(screen.getAllByRole("button", { name: /^다시 풀기$/ })).toHaveLength(20);
  expect(screen.queryByText("복습 문항 23", { exact: true })).not.toBeInTheDocument();
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "복습 문항 23" } });
  expect(screen.getByText("복습 문항 23", { exact: true })).toBeVisible();
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "" } });
  fireEvent.click(screen.getByRole("button", { name: /더 보기/ }));
  expect(screen.getByText("복습 문항 23", { exact: true })).toBeVisible();
});
