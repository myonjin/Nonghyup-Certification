import { useRef, useState } from "react";
import { Button } from "./ui/button";
import { quizResult, type QuizQuestion } from "@/lib/quiz";

export function QuizPlayer({
  questions,
  onExit,
}: {
  questions: QuizQuestion[];
  onExit: () => void;
}) {
  const [round, setRound] = useState(questions);
  const [answers, setAnswers] = useState<number[]>([]);
  const [choice, setChoice] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const index = checked ? answers.length - 1 : answers.length;
  const finished = !checked && answers.length === round.length;
  const question = round[index];
  const result = quizResult(round, answers);
  function retry(next: QuizQuestion[]) {
    setRound(next);
    setAnswers([]);
    setChoice(null);
    setChecked(false);
  }
  if (finished)
    return (
      <section className="space-y-4 rounded-3xl border bg-card p-5" aria-label="퀴즈 결과">
        <h2 className="text-xl font-bold">학습 완료!</h2>
        <p className="text-3xl font-extrabold text-brand-green-ink">
          {result.correct} / {result.total} 정답
        </p>
        <p className="text-sm text-muted-foreground">
          이번 학습 결과예요. 승진 점수에는 반영되지 않아요.
        </p>
        {result.wrong.length ? (
          <Button size="touch" className="w-full" onClick={() => retry(result.wrong)}>
            틀린 {result.wrong.length}문제 다시 풀기
          </Button>
        ) : (
          <p className="font-semibold text-brand-green-ink">모두 맞혔어요!</p>
        )}
        <Button variant="outline" size="touch" className="w-full" onClick={() => retry(questions)}>
          전체 다시 풀기
        </Button>
        <Button variant="ghost" size="touch" className="w-full" onClick={onExit}>
          문제집 목록으로
        </Button>
      </section>
    );
  if (!question) return <p role="status">문제를 준비하고 있어요.</p>;
  return (
    <section className="space-y-4 rounded-3xl border bg-card p-4 sm:p-5" aria-label="퀴즈 풀기">
      <p className="text-sm font-semibold text-brand-green-ink">
        {index + 1} / {round.length} 문제
      </p>
      <progress
        className="h-2 w-full accent-primary"
        value={index}
        max={round.length}
        aria-label="풀이 진행도"
      />
      <h2
        ref={heading}
        tabIndex={-1}
        className="whitespace-pre-wrap text-lg font-bold outline-none"
      >
        {question.prompt}
      </h2>
      <fieldset
        disabled={checked}
        className={question.question_kind === "ox" ? "grid grid-cols-2 gap-3" : "space-y-2"}
      >
        <legend className="sr-only">정답 선택</legend>
        {question.choices.map((text, i) => (
          <label
            key={i}
            className={`${question.question_kind === "ox" ? "min-h-32 flex-col justify-center items-center" : "min-h-12 items-start"} flex cursor-pointer gap-3 rounded-xl border p-3 ${choice === i ? "border-primary bg-secondary" : "border-border"}`}
          >
            <input
              className="mt-1 size-4 shrink-0 accent-primary"
              type="radio"
              name={`question-${question.id}`}
              checked={choice === i}
              onChange={() => setChoice(i)}
            />
            <span
              className={
                question.question_kind === "ox"
                  ? "text-4xl font-extrabold"
                  : "whitespace-pre-wrap text-sm leading-relaxed"
              }
            >
              {question.question_kind === "ox" ? text : `${i + 1}. ${text}`}
            </span>
          </label>
        ))}
      </fieldset>
      {checked ? (
        <div role="status" className="space-y-2 rounded-2xl bg-accent p-4">
          <p className="font-bold text-accent-foreground">
            {choice === question.answer_index ? "정답이에요!" : "다시 확인해 볼까요?"}
          </p>
          <p className="text-sm font-semibold">
            정답: {question.question_kind === "ox" ? "" : `${question.answer_index + 1}번 · `}
            {question.choices[question.answer_index]}
          </p>
          <p className="whitespace-pre-wrap text-sm leading-relaxed">
            {question.explanation || "해설이 아직 등록되지 않았어요."}
          </p>
        </div>
      ) : null}
      <Button
        size="touch"
        className="w-full"
        disabled={choice === null}
        onClick={() => {
          if (!checked && choice !== null) {
            setAnswers((previous) => [...previous, choice]);
            setChecked(true);
          } else {
            setChecked(false);
            setChoice(null);
            heading.current?.focus();
          }
        }}
      >
        {checked ? (answers.length === round.length ? "결과 보기" : "다음 문제") : "정답 확인"}
      </Button>
      <p className="text-xs text-muted-foreground">
        새로고침하거나 다른 화면으로 이동하면 풀이가 초기화돼요.
      </p>
    </section>
  );
}
