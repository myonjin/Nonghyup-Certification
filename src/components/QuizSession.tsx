import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { QuizPlayer } from "./QuizPlayer";
import { SignInLink } from "./SignInLink";
import { QuizPracticeBones } from "./Skeletons";
import { Button } from "./ui/button";
import { useAuth } from "@/lib/auth";
import { quizQuestionsQuery, type QuizSet } from "@/lib/quiz";

export function QuizSession({
  set,
  onExit,
  playing,
  onPlayingChange,
  mode = "all",
}: {
  set: QuizSet;
  onExit: () => void;
  /** 문제를 푸는 중인지. 주소에 적어 두어서 휴대폰의 뒤로 가기가 학습 현황으로 돌아온다 */
  playing: boolean;
  onPlayingChange: (playing: boolean) => void;
  mode?: "all" | "ox" | "multiple_choice";
}) {
  const { user, ready } = useAuth();
  const storageKey = `pq-study-v1:${user?.id ?? "guest"}:${set.id}:${mode}`;
  const query = useQuery(quizQuestionsQuery(set.id, mode));

  if (query.isPending || !ready) return <QuizPracticeBones />;
  if (query.isError && !query.data)
    return (
      <Notice text="문제를 불러오지 못했어요.">
        <Button onClick={() => void query.refetch()} pending={query.isFetching}>
          다시 시도
        </Button>
        <Button variant="ghost" onClick={onExit}>
          목록으로
        </Button>
      </Notice>
    );
  if (!query.data?.length)
    return (
      <Notice text="고른 유형의 문제를 준비하고 있어요.">
        <Button variant="outline" onClick={onExit}>
          목록으로
        </Button>
      </Notice>
    );
  return (
    <>
      <QuizPlayer
        key={storageKey}
        storageKey={storageKey}
        {...(user ? { cloud: { userId: user.id, setId: set.id, mode } } : {})}
        questions={query.data}
        onExit={onExit}
        active={playing}
        onActiveChange={onPlayingChange}
        signIn={
          <SignInLink className="press inline-flex min-h-11 items-center font-bold text-primary">
            로그인하고 이어서 공부하기
          </SignInLink>
        }
      />
      {playing ? null : (
        <p className="mt-5 px-1 text-xs text-muted-foreground">출처: {set.source_label}</p>
      )}
    </>
  );
}

function Notice({ text, children }: { text: string; children: ReactNode }) {
  return (
    <div role="status" className="rounded-2xl bg-card p-5">
      <p className="text-15">{text}</p>
      <div className="mt-3 flex flex-wrap gap-2">{children}</div>
    </div>
  );
}
