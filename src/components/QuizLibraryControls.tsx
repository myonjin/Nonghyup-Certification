import { ArrowRight, ChevronDown, Play } from "lucide-react";
import type { CountedQuizSet } from "@/lib/quiz";
import { Button } from "./ui/button";

export function CombinedQuizButton({
  label,
  context,
  set,
  onSelect,
}: {
  label: string;
  context?: string | undefined;
  set: CountedQuizSet;
  onSelect: (id: string) => void;
}) {
  return (
    <Button
      onClick={() => onSelect(set.id)}
      className="h-auto min-h-20 w-full justify-start gap-4 rounded-xl px-4 py-4 text-left"
    >
      <Play className="size-5 shrink-0" aria-hidden="true" />
      <span className="min-w-0 flex-1 whitespace-normal">
        {context && <span className="block text-sm leading-5">{context}</span>}
        <span className="block text-base font-extrabold">{label}</span>
        <span className="block text-sm text-primary-foreground/90">
          총 {set.count.toLocaleString("ko-KR")}문항
        </span>
      </span>
      <ArrowRight className="size-5 shrink-0" aria-hidden="true" />
    </Button>
  );
}

export function QuizChapterGroup({
  label,
  sets,
  onSelect,
}: {
  label: string;
  sets: CountedQuizSet[];
  onSelect: (id: string) => void;
}) {
  const count = sets.reduce((total, set) => total + set.count, 0);
  return (
    <details className="group rounded-xl border bg-card">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 rounded-xl px-4 py-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
        <span className="flex-1 text-base font-extrabold">{label}</span>
        <span className="text-sm tabular-nums text-muted-foreground">
          {count.toLocaleString("ko-KR")}문항
        </span>
        <ChevronDown
          className="size-5 text-muted-foreground group-open:rotate-180 motion-safe:transition-transform"
          aria-hidden="true"
        />
      </summary>
      <ul className="divide-y border-t px-4">
        {sets.map((set) => {
          const title = set.title
            .replace(/^\d{4}(?:년)?\s+/, "")
            .replace(/\s+·\s+\d+(?:문항|문제)$/, "");
          return (
            <li key={set.id}>
              <button
                type="button"
                onClick={() => onSelect(set.id)}
                className="flex min-h-12 w-full items-center gap-2 rounded-md py-2.5 text-left text-sm hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <span className="flex-1 font-semibold">{title}</span>
                <span className="shrink-0 tabular-nums text-muted-foreground">{set.count}문항</span>
                <ArrowRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              </button>
            </li>
          );
        })}
      </ul>
    </details>
  );
}
