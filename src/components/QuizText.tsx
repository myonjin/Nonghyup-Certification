import { formatQuizText, type QuizTextBlock } from "@/lib/quiz-text";
import { cn } from "@/lib/utils";

// Emphasize the wording of a negative question only, never clues in the answers.
const negativeCondition =
  /(적절하지 않은|옳지 않은|맞지 않는|알맞지 않은|바르지 않은|옳지 못한|해당하지 않는|해당되지 않는|틀린|아닌)(?= (?:것|설명|내용|경우|명령어|항목|사람|자|파일|명령|용어|방법))/u;

function highlightCondition(text: string) {
  const match = negativeCondition.exec(text);
  if (!match) return text;
  return (
    <>
      {text.slice(0, match.index)}
      <mark className="inline-block max-w-full rounded-sm bg-brand-gold-soft text-inherit underline decoration-brand-gold decoration-2 underline-offset-4">
        {match[0]}
      </mark>
      {text.slice(match.index + match[0].length)}
    </>
  );
}

export function QuizText({
  text,
  className,
  highlightQuestion = false,
}: {
  text: string | QuizTextBlock[];
  className?: string;
  highlightQuestion?: boolean;
}) {
  const blocks = typeof text === "string" ? formatQuizText(text) : text;
  return (
    <span className={cn("block min-w-0 space-y-2 wrap-anywhere", className)}>
      {blocks.map((block, index) => {
        if (block.kind === "list") {
          return (
            <span key={index} role="list" className="block space-y-1.5">
              {block.items.map((item, i) => (
                <span key={i} role="listitem" className="flex items-baseline gap-2">
                  <span className="shrink-0 font-semibold text-muted-foreground">
                    {item.marker}
                  </span>{" "}
                  <span className="min-w-0">{item.text}</span>
                </span>
              ))}
            </span>
          );
        }
        // 원본 시험지의 그림과 해설집만 허용한다. DB에서 받은 임의 주소는 열지 않는다.
        const figure = /^\[자료:(20\d{6}-(\d{2})\.(?:png|jpeg))\]$/.exec(block.text);
        if (figure) {
          return (
            <img
              key={index}
              src={`/quiz/linux-2/${figure[1]}`}
              alt={`리눅스마스터 2급 2차 원문 ${Number(figure[2])}번 지문`}
              className="mx-auto block h-auto w-full max-w-md rounded-md"
            />
          );
        }
        const guide = /^\[해설집:20231209-(1[0-6]|[1-9])\]$/.exec(block.text);
        if (guide) {
          return (
            <a
              key={index}
              href={`/quiz/linux-2/20231209.pdf#page=${guide[1]}`}
              target="_blank"
              rel="noopener noreferrer"
              className="press inline-flex min-h-11 items-center font-semibold text-primary underline"
            >
              원본 해설집 {guide[1]}쪽 열기 (PDF · 새 창)
            </a>
          );
        }
        if (block.kind === "code") {
          return (
            <code
              key={index}
              className="block rounded-lg bg-secondary px-3 py-2 whitespace-pre-wrap font-mono text-[0.9375em] leading-relaxed text-secondary-foreground [word-break:normal]"
            >
              {block.text}
            </code>
          );
        }
        return (
          <span key={index} className="block">
            {highlightQuestion && index === 0 ? highlightCondition(block.text) : block.text}
          </span>
        );
      })}
    </span>
  );
}
