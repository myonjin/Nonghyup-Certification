import { useEffect, useId, useRef, useState } from "react";
import { Undo2 } from "lucide-react";
import { QuizText } from "./QuizText";
import { Button } from "./ui/button";
import { SELF_GRADES, type QuizQuestion } from "@/lib/quiz";

// 연습 답안은 이 문항을 떠나면 지운다. 기존 풀이 기록에는 자기채점 결과만 넣는다.
export function WrittenAnswer({
  question,
  choice,
  checked,
  onGrade,
  onAdvance,
  last,
}: {
  question: QuizQuestion;
  choice: number | null;
  checked: boolean;
  onGrade: (grade: number) => void;
  onAdvance: () => void;
  last: boolean;
}) {
  const [revealed, setRevealed] = useState(choice !== null);
  const [draft, setDraft] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const note = useId();
  const short = question.question_kind === "short_answer";
  const show = revealed || choice !== null;
  useEffect(() => {
    if (revealed) heading.current?.focus();
  }, [revealed]);

  return (
    <div className="min-w-0 space-y-3">
      {(!show || draft) && (
        <label className="block space-y-2">
          <span className="text-sm font-bold text-muted-foreground">
            {short ? "단답형" : "약술형"} · 내 답안
          </span>
          <textarea
            className="block min-h-14 w-full resize-y rounded-xl bg-card px-4 py-3 leading-relaxed outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-ring"
            rows={short ? 2 : 5}
            value={draft}
            autoComplete="off"
            spellCheck={false}
            placeholder={
              short ? "떠오르는 답을 적어 보세요." : "핵심 내용을 내 말로 정리해 보세요."
            }
            aria-describedby={show ? undefined : note}
            onChange={(event) => setDraft(event.target.value)}
            readOnly={show}
          />
        </label>
      )}
      {show ? (
        <>
          <section className="space-y-2 rounded-2xl bg-card p-4">
            <h3
              ref={heading}
              tabIndex={-1}
              className="scroll-mt-24 text-sm font-bold text-brand-green-ink outline-none"
            >
              모범답안
            </h3>
            <QuizText text={question.model_answer!} className="leading-[1.75] font-semibold" />
            <p className="border-t pt-3 text-sm font-bold text-muted-foreground">해설</p>
            <QuizText text={question.explanation} className="leading-[1.75]" />
          </section>
          <fieldset className="min-w-0 space-y-2">
            <legend className="text-15 font-semibold">모범답안의 핵심을 맞혔나요?</legend>
            <div className="grid grid-cols-2 gap-2">
              {SELF_GRADES.map((label, i) => (
                <Button
                  key={label}
                  size="touch"
                  aria-pressed={choice === i}
                  disabled={checked || (choice !== null && choice !== i)}
                  variant={choice === i ? "default" : "outline"}
                  className="h-auto min-h-12 whitespace-normal"
                  onClick={() => onGrade(i)}
                >
                  {label}
                </Button>
              ))}
            </div>
          </fieldset>
          {choice === null ? (
            <Button
              variant="ghost"
              className="min-h-11 text-primary"
              onClick={() => setRevealed(false)}
            >
              <Undo2 aria-hidden="true" />내 답안 다시 쓰기
            </Button>
          ) : (
            <>
              <p role="status" className="text-sm text-muted-foreground">
                {choice === 0 ? "정답으로 기록할게요." : "오답노트에 담아 다시 풀 수 있어요."}
                {!checked && " 선택한 버튼을 다시 누르면 취소돼요."}
              </p>
              <Button size="touch" className="min-h-14 w-full" onClick={onAdvance}>
                {last ? "결과 보기" : "다음 문제"}
              </Button>
            </>
          )}
        </>
      ) : (
        <>
          <p id={note} className="text-sm leading-relaxed text-muted-foreground">
            머릿속으로 풀어도 돼요. 적은 내용은 저장하지 않고 자기채점 결과만 기록해요.
          </p>
          <Button size="touch" className="min-h-14 w-full" onClick={() => setRevealed(true)}>
            모범답안과 해설 보기
          </Button>
        </>
      )}
    </div>
  );
}
