import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "./ui/button";
import { useAuth } from "@/lib/auth";
import { trainingStanding, useTrainingCourses, useTrainingMutation } from "@/lib/training-progress";

export function TrainingProgress() {
  const { user, ready } = useAuth();
  const query = useTrainingCourses();
  const mutation = useTrainingMutation();
  const [name, setName] = useState("");
  const standing = trainingStanding(query.data ?? []);
  const onError = (error: Error) => toast.error(error.message);
  if (!ready) return <p role="status">계정을 확인하고 있어요.</p>;
  if (!user)
    return (
      <section className="rounded-3xl border bg-card p-5">
        <h2 className="text-xl font-bold">통신연수 5과목 목표</h2>
        <p className="my-3 text-sm text-muted-foreground">
          로그인하면 준비 중인 과목과 통과한 과목을 저장할 수 있어요.
        </p>
        <Button asChild>
          <Link to="/auth">로그인 / 회원가입</Link>
        </Button>
      </section>
    );
  if (query.isPending) return <p role="status">연수 기록을 불러오는 중…</p>;
  if (query.isError)
    return (
      <div role="status">
        <p>연수 기록을 불러오지 못했어요.</p>
        <Button onClick={() => void query.refetch()}>다시 시도</Button>
      </div>
    );
  return (
    <div className="space-y-5">
      <section className="rounded-3xl bg-secondary p-5">
        <p className="text-sm font-bold text-brand-blue">통신연수 목표</p>
        <h2 className="mt-2 text-3xl font-extrabold">
          {standing.passed} <span className="text-base text-muted-foreground">/ 5과목 통과</span>
        </h2>
        <progress
          aria-label="통신연수 달성도"
          value={standing.progress}
          max={100}
          className="mt-4 h-2 w-full accent-primary"
        />
        <p className="mt-3 text-sm font-semibold">
          {standing.remaining
            ? `목표까지 ${standing.remaining}과목 남았어요`
            : "5과목 목표를 달성했어요!"}
        </p>
        <p className="mt-2 text-xs text-muted-foreground">
          직접 등록한 통과 기록입니다. 자격증 점수와 별도로 관리해요.
        </p>
      </section>
      <section className="rounded-3xl border bg-card p-5">
        <h2 className="font-bold">내 연수 과목</h2>
        <form
          className="mt-3 space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            mutation.mutate(
              { kind: "add", name },
              {
                onError,
                onSuccess: () => {
                  setName("");
                  toast.success("과목을 추가했어요.");
                },
              },
            );
          }}
        >
          <label className="block text-sm font-semibold" htmlFor="training-course-name">
            과목명
          </label>
          <input
            id="training-course-name"
            value={name}
            maxLength={100}
            onChange={(e) => setName(e.target.value)}
            placeholder="수강하는 연수 과목 이름"
            className="h-12 w-full rounded-xl border bg-background px-3 text-base focus-visible:outline-2 focus-visible:outline-ring"
          />
          <Button type="submit" className="w-full" disabled={!name.trim() || mutation.isPending}>
            과목 추가
          </Button>
        </form>
        {query.data.length ? (
          <ul className="mt-4 divide-y">
            {query.data.map((course) => (
              <li key={course.id} className="flex items-center gap-2 py-3">
                <label className="flex min-h-11 min-w-0 flex-1 items-center gap-3">
                  <input
                    type="checkbox"
                    checked={course.passed}
                    disabled={mutation.isPending}
                    onChange={(e) =>
                      mutation.mutate(
                        { kind: "toggle", id: course.id, passed: e.target.checked },
                        { onError },
                      )
                    }
                    className="size-5 shrink-0 accent-primary"
                  />
                  <span className="min-w-0">
                    <span className="block break-words font-semibold">{course.course_name}</span>
                    <span className="text-xs text-muted-foreground">
                      {course.passed ? "통과 완료" : "준비 중 · 통과하면 체크"}
                    </span>
                  </span>
                </label>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-11 shrink-0"
                  aria-label={`${course.course_name} 삭제`}
                  disabled={mutation.isPending}
                  onClick={() => mutation.mutate({ kind: "delete", id: course.id }, { onError })}
                >
                  <Trash2 className="size-4" />
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 text-sm text-muted-foreground">
            준비 중이거나 이미 통과한 과목부터 등록해 보세요.
          </p>
        )}
      </section>
      <Button asChild variant="outline" className="w-full">
        <Link to="/training" search={{ area: "training" }}>
          학습 자료 찾아보기
        </Link>
      </Button>
    </div>
  );
}
