import { useAuth } from "@/lib/auth";
import { useQuery } from "@tanstack/react-query";
import { QuizPlayer } from "./QuizPlayer";
import { Button } from "./ui/button";
import { loadQuizQuestions, type QuizSet } from "@/lib/quiz";
export function QuizSession({
  set,
  onExit,
  mode = "all",
}: {
  set: QuizSet;
  onExit: () => void;
  mode?: "all" | "ox" | "multiple_choice";
}) {
  const { user, ready } = useAuth();
  const storageKey = `pq-study-v1:${user?.id ?? "guest"}:${set.id}:${mode}`;
  const query = useQuery({
    queryKey: ["quiz-questions", set.id, mode],
    queryFn: () => loadQuizQuestions(set.id, mode),
  });
  return (
    <>
      <p className="text-sm font-semibold">{set.title}</p>
      <p className="text-xs text-muted-foreground">출처: {set.source_label}</p>
      {query.isPending || !ready ? (
        <p role="status">문제를 불러오는 중…</p>
      ) : query.isError ? (
        <div role="status">
          <p>문제를 불러오지 못했어요.</p>
          <Button onClick={() => void query.refetch()}>다시 시도</Button>
          <Button variant="ghost" onClick={onExit}>
            목록으로
          </Button>
        </div>
      ) : !query.data.length ? (
        <div>
          <p>선택한 유형의 문제를 준비하고 있어요.</p>
          <Button variant="ghost" onClick={onExit}>
            목록으로
          </Button>
        </div>
      ) : (
        <QuizPlayer
          key={storageKey}
          storageKey={storageKey}
          {...(user ? { cloud: { userId: user.id, setId: set.id, mode } } : {})}
          questions={query.data}
          onExit={onExit}
        />
      )}
    </>
  );
}
