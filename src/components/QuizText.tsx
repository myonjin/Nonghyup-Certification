import { formatQuizText, type QuizTextBlock } from "@/lib/quiz-text";
import { cn } from "@/lib/utils";

export function QuizText({
  text,
  className,
}: {
  text: string | QuizTextBlock[];
  className?: string;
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
        if (block.kind === "code") {
          return (
            <code
              key={index}
              className="block rounded-lg bg-secondary px-3 py-2 whitespace-pre-wrap font-mono text-sm leading-relaxed text-secondary-foreground [word-break:normal]"
            >
              {block.text}
            </code>
          );
        }
        return (
          <span key={index} className="block">
            {block.text}
          </span>
        );
      })}
    </span>
  );
}
