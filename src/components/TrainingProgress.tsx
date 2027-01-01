import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { BookOpen, ChevronRight, LogIn, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmSheet } from "./ConfirmSheet";
import { ProgressBar } from "./ProgressBar";
import { SignInLink } from "./SignInLink";
import { Bone, Loading, RowBones } from "./Skeletons";
import { Button } from "./ui/button";
import { useLast } from "@/hooks/use-last";
import { useAuth } from "@/lib/auth";
import { friendlyError } from "@/lib/friendly-error";
import {
  TRAINING_TARGET,
  trainingStanding,
  useTrainingCourses,
  useTrainingMutation,
  type TrainingCourse,
} from "@/lib/training-progress";

export function TrainingProgress() {
  const { user, ready } = useAuth();
  const query = useTrainingCourses();
  const mutation = useTrainingMutation();
  const [name, setName] = useState("");
  const [deleting, setDeleting] = useState<TrainingCourse | null>(null);
  const shown = useLast(deleting);
  const standing = trainingStanding(query.data ?? []);
  const onError = (error: Error) =>
    toast.error(friendlyError(error, "저장하지 못했어요. 다시 시도해 주세요."));

  if (!ready || (user && query.isPending))
    return (
      <Loading label="연수 기록">
        <Bone className="h-44 w-full rounded-2xl" />
        <RowBones rows={3} className="mt-3" />
      </Loading>
    );
  if (!user)
    return (
      <section className="rounded-2xl bg-card p-5 pc:flex pc:items-center pc:justify-between pc:gap-6 pc:p-7">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight">통신연수 5과목 목표</h2>
          <p className="mt-1.5 text-15 text-muted-foreground">
            로그인하면 준비 중인 과목과 통과한 과목을 저장할 수 있어요.
          </p>
        </div>
        <Button asChild size="touch" className="mt-5 w-full pc:mt-0 pc:w-auto pc:shrink-0">
          <SignInLink>
            <LogIn aria-hidden="true" /> 로그인 / 회원가입
          </SignInLink>
        </Button>
      </section>
    );
  if (query.isError)
    return (
      <div role="status" className="rounded-2xl bg-card p-5">
        <p className="text-15">연수 기록을 불러오지 못했어요.</p>
        <Button variant="outline" className="mt-3" onClick={() => void query.refetch()}>
          다시 시도
        </Button>
      </div>
    );

  const courses = query.data ?? [];
  const adding = mutation.isPending && mutation.variables.kind === "add";
  return (
    <div className="fade-in space-y-3 pc:grid pc:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] pc:grid-rows-[auto_1fr] pc:items-start pc:gap-x-6">
      <section className="rounded-2xl bg-linear-to-br from-card via-accent to-brand-green/15 p-5">
        <h2 className="text-sm font-bold text-accent-foreground">통과한 통신연수</h2>
        <p className="mt-2 flex items-baseline gap-1.5">
          <strong className="text-4xl font-extrabold tracking-tight text-brand-green-ink tabular-nums">
            {standing.passed}
          </strong>
          <span className="text-sm font-medium text-muted-foreground">/ {TRAINING_TARGET}과목</span>
        </p>
        <ProgressBar
          label="통신연수 달성도"
          value={standing.progress}
          valueText={`${TRAINING_TARGET}과목 중 ${standing.passed}과목 통과`}
          className="mt-4 bg-brand-green-ink/12"
        />
        <p className="mt-3 text-sm font-semibold text-accent-foreground">
          {standing.remaining
            ? `목표까지 ${standing.remaining}과목 남았어요`
            : `${TRAINING_TARGET}과목 목표를 달성했어요!`}
        </p>
      </section>

      <section
        className="rounded-2xl bg-card p-5 pc:col-start-2 pc:row-span-2 pc:row-start-1 pc:mt-0!"
        aria-labelledby="training-courses-heading"
      >
        <h2 id="training-courses-heading" className="text-lg font-extrabold tracking-tight">
          내 연수 과목
        </h2>
        {courses.length ? (
          <ul className="mt-1 divide-y">
            {courses.map((course) => (
              <li key={course.id} className="flex items-center gap-1 py-1.5">
                <label className="flex min-h-13 min-w-0 flex-1 cursor-pointer items-center gap-3">
                  <input
                    type="checkbox"
                    checked={course.passed}
                    onChange={(event) =>
                      mutation.mutate(
                        { kind: "toggle", id: course.id, passed: event.target.checked },
                        { onError },
                      )
                    }
                    className="size-6 shrink-0 accent-primary-fill"
                  />
                  <span className="min-w-0">
                    <span className="block text-15 font-bold wrap-anywhere">
                      {course.course_name}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {course.passed ? "통과했어요" : "준비 중 · 통과하면 체크하세요"}
                    </span>
                  </span>
                </label>
                <Button
                  variant="ghost"
                  size="touch-icon"
                  className="-mr-3 text-muted-foreground"
                  aria-label={`${course.course_name} 삭제`}
                  onClick={() => setDeleting(course)}
                >
                  <Trash2 aria-hidden="true" />
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-1.5 text-sm text-muted-foreground">
            준비 중이거나 이미 통과한 과목부터 등록해 보세요.
          </p>
        )}
        <form
          className="mt-3 flex flex-wrap gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (!name.trim() || adding) return;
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
          <label className="sr-only" htmlFor="training-course-name">
            과목명
          </label>
          <input
            id="training-course-name"
            value={name}
            maxLength={100}
            onChange={(event) => setName(event.target.value)}
            placeholder="수강하는 과목 이름"
            enterKeyHint="done"
            autoComplete="off"
            className="min-h-12 min-w-0 flex-[1_1_10em] rounded-xl bg-muted px-4 text-base outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-ring"
          />
          <Button type="submit" size="touch" disabled={!name.trim()} pending={adding}>
            추가
          </Button>
        </form>
        <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
          직접 등록하는 기록이에요. 자격증 점수와는 따로 세요.
        </p>
      </section>

      <Link
        to="/training"
        search={{ area: "training" }}
        className="press flex min-h-14 items-center gap-3 rounded-2xl bg-card px-4 py-3 text-15 font-bold [--press:0.985] pc:col-start-1"
      >
        <BookOpen className="size-5 text-primary" aria-hidden="true" />
        통신연수 학습 자료 보기
        <ChevronRight className="ml-auto size-5 text-faint" aria-hidden="true" />
      </Link>

      <ConfirmSheet
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title="이 과목을 지울까요?"
        confirmLabel="과목 삭제"
        onConfirm={() => {
          if (deleting) mutation.mutate({ kind: "delete", id: deleting.id }, { onError });
        }}
      >
        ‘{shown?.course_name}’ 기록이 사라지고 통과한 과목 수도 다시 세요. 되돌릴 수 없어요.
      </ConfirmSheet>
    </div>
  );
}
