import { readFileSync, existsSync } from "node:fs";
import { render, screen } from "@testing-library/react";
import { it, expect } from "vitest";
import { QuizText } from "@/components/QuizText";
import { quizQuestionSchema, quizResult } from "@/lib/quiz";
import collections from "@/lib/quiz-collections.json";
import sets from "../../content/linux-master/second.json";

it("2차 기출 9회분의 지문, 정답, 해설집 연결과 채점을 검증한다", () => {
  expect(sets).toHaveLength(9);
  const members = collections.find((c) => c.id === "0676704f-5a0f-5f10-aaa1-2ccc11132637")!.members;
  expect(members.slice(4)).toEqual(sets.map((s) => s.id));
  const figures = new Set<string>();
  const ids = new Set<string>();
  for (const set of sets) {
    expect(set.questions).toHaveLength(80);
    const qs = set.questions.map((q, i) => {
      ids.add(q.id);
      expect(q.question_no).toBe(i + 1);
      expect(q.choices).toHaveLength(4);
      const file = q.prompt.match(/\[자료:(.*?)\]/)?.[1];
      if (file) {
        figures.add(file);
        expect(readFileSync("public/quiz/linux-2/" + file).length).toBeGreaterThan(0);
      }
      return quizQuestionSchema.parse(q);
    });
    expect(
      quizResult(
        qs,
        qs.map((q) => q.answer_index),
      ).correct,
    ).toBe(80);
  }
  expect(ids.size).toBe(720);
  expect(figures.size).toBe(327);
  expect(existsSync("public/quiz/linux-2/20231209.pdf")).toBe(true);
  const last = sets.at(-1)!.questions;
  expect(last.filter((q) => q.explanation.includes("[해설집:"))).toHaveLength(80);
  render(
    <>
      <QuizText text={last[0]!.prompt} />
      <QuizText text={last[0]!.explanation} />
    </>,
  );
  expect(screen.getByRole("img")).toHaveAttribute("src", "/quiz/linux-2/20231209-01.png");
  expect(screen.getByRole("link")).toHaveAttribute("href", "/quiz/linux-2/20231209.pdf#page=1");
});
