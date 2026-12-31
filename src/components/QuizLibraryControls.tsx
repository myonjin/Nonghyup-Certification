import { Link } from "@tanstack/react-router";
import { ChevronDown, ChevronRight, Play } from "lucide-react";
import type { CountedQuizSet } from "@/lib/quiz";

/** 문제를 모두 모아 푸는 큰 버튼. 자격증과 통신연수가 같은 모양을 쓴다. */
export const COMBINED_QUIZ_LINK =
  "press flex min-h-20 w-full items-center gap-4 rounded-2xl bg-primary-fill px-5 py-4 text-on-fill [--press:0.985]";

export function CombinedQuizLabel({
  label,
  context,
  count,
}: {
  label: string;
  context?: string | undefined;
  count: number;
}) {
  return (
    <>
      <Play className="size-6 shrink-0 fill-current" aria-hidden="true" />
      <span className="min-w-0 flex-1">
        {context ? <span className="block text-sm">{context}</span> : null}
        <span className="block text-17 font-extrabold">{label}</span>
        <span className="block text-sm">총 {count.toLocaleString("ko-KR")}문항</span>
      </span>
      <ChevronRight className="size-5 shrink-0" aria-hidden="true" />
    </>
  );
}

// 누르는 순간 문제를 받기 시작한다(preload="intent"). 화면이 넘어가는 동안 거의 다 받아진다.
export function CombinedQuizLink({
  certId,
  label,
  context,
  set,
}: {
  certId: string;
  label: string;
  context?: string | undefined;
  set: CountedQuizSet;
}) {
  return (
    <Link
      to="/quiz"
      search={{ cert: certId, set: set.id }}
      preload="intent"
      preloadDelay={0}
      className={COMBINED_QUIZ_LINK}
    >
      <CombinedQuizLabel label={label} context={context} count={set.count} />
    </Link>
  );
}

export function QuizChapterGroup({
  certId,
  label,
  sets,
  open = false,
}: {
  certId: string;
  label: string;
  sets: CountedQuizSet[];
  /** 처음부터 펼쳐 둔다. 묶음이 하나뿐이면 한 번 덜 누르게 한다 */
  open?: boolean;
}) {
  const count = sets.reduce((total, set) => total + set.count, 0);
  return (
    <details className="group rounded-2xl bg-card" open={open}>
      <summary className="press-row flex min-h-14 list-none items-center gap-3 rounded-2xl px-4 py-3 [&::-webkit-details-marker]:hidden">
        <span className="flex-1 text-base font-extrabold">{label}</span>
        <span className="text-sm text-muted-foreground tabular-nums">
          {count.toLocaleString("ko-KR")}문항
        </span>
        <ChevronDown
          className="size-5 text-faint group-open:rotate-180 motion-safe:transition-transform"
          aria-hidden="true"
        />
      </summary>
      <ul className="divide-y border-t">
        {sets.map((set) => {
          const title = set.title
            .replace(/^\d{4}(?:년)?\s+/, "")
            .replace(/\s+·\s+\d+(?:문항|문제)$/, "");
          return (
            <li key={set.id}>
              <Link
                to="/quiz"
                search={{ cert: certId, set: set.id }}
                preload="intent"
                preloadDelay={0}
                className="press-row flex min-h-13 w-full items-center gap-2 px-4 py-2.5 text-15"
              >
                <span className="min-w-0 flex-1 font-semibold wrap-anywhere">{title}</span>
                <span className="shrink-0 text-sm text-muted-foreground tabular-nums">
                  {set.count}문항
                </span>
                <ChevronRight className="size-5 shrink-0 text-faint" aria-hidden="true" />
              </Link>
            </li>
          );
        })}
      </ul>
    </details>
  );
}
