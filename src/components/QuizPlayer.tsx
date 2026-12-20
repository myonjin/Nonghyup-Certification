import { QuizReadingSize } from "./QuizReadingSize";
import { readingSizes, readQuizSize } from "@/lib/quiz-reading";
import { QuizText } from "./QuizText";
import { QuizPracticeSkeleton } from "./StudySkeletons";
import { StudySyncStatus } from "./StudySyncStatus";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Bookmark, Check, Pause, RotateCcw, Play, ListChecks, Search, Undo2 } from "lucide-react";
import { Button } from "./ui/button";
import { quizResult, type QuizQuestion } from "@/lib/quiz";
import { formatQuizText } from "@/lib/quiz-text";
import { useStudyProgress, type StudyRound } from "@/lib/study-progress";
import { cn } from "@/lib/utils";

const REVIEW_PAGE_SIZE = 20;

export function QuizPlayer({
  questions,
  onExit,
  storageKey,
  cloud,
}: {
  questions: QuizQuestion[];
  onExit: () => void;
  storageKey: string;
  cloud?: { userId: string; setId: string; mode: "all" | "ox" | "multiple_choice" };
}) {
  const { state, update, loaded, saveError, syncStatus, retrySync, loadError } = useStudyProgress(
    storageKey,
    questions,
    cloud,
  );
  const [active, setActive] = useState(false);
  const [reviewFilter, setReviewFilter] = useState("wrong");
  const [search, setSearch] = useState("");
  const [reviewLimit, setReviewLimit] = useState(REVIEW_PAGE_SIZE);
  const [shuffle, setShuffle] = useState(false);
  const [limit, setLimit] = useState("all");
  const [readingSize, setReadingSize] = useState(readQuizSize);
  const dashboard = useRef<HTMLElement>(null);
  const practice = useRef<HTMLElement>(null);
  const selectedOption = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const nextButton = useRef<HTMLButtonElement>(null);
  const toolbar = useRef<HTMLDivElement>(null);
  const feedback = useRef<HTMLDivElement>(null);
  const answerPanel = useRef<HTMLDivElement>(null);
  const tapY = useRef<number | null>(null);
  const round = state.round;
  const byId = useMemo(() => new Map(questions.map((q) => [q.id, q])), [questions]);
  const completed = !!round && !round.checked && round.answers.length === round.ids.length;
  const index = round ? round.answers.length - (round.checked ? 1 : 0) : 0;
  const questionId = round?.ids[index];
  const question = questionId ? byId.get(questionId) : undefined;
  const choice = round?.choice ?? null;
  useEffect(() => {
    if (!active) return;
    heading.current?.focus({ preventScroll: true });
    const target = completed ? heading.current : practice.current;
    target?.scrollIntoView?.({ block: "start", behavior: "instant" });
  }, [active, index, completed, question?.id]);
  useLayoutEffect(() => {
    const y = tapY.current;
    tapY.current = null;
    const button = nextButton.current;
    const panel = answerPanel.current;
    const container = feedback.current;
    if (y === null || !button || !panel || !container || !toolbar.current) return;

    const viewport = window.visualViewport;
    const top = Math.max(toolbar.current.getBoundingClientRect().bottom, viewport?.offsetTop ?? 0);
    const bottomPadding = parseFloat(
      getComputedStyle(document.documentElement).scrollPaddingBottom,
    );
    const bottom = viewport
      ? Math.min(viewport.offsetTop + viewport.height, window.innerHeight - (bottomPadding || 0))
      : window.innerHeight - (bottomPadding || 0);
    const halfHeight = button.offsetHeight / 2;
    const center = Math.max(top + halfHeight, Math.min(y, bottom - halfHeight));
    const gap = parseFloat(getComputedStyle(container).rowGap) || 0;
    const spaceAbove = center - halfHeight - gap - top;
    const spaceBelow = bottom - center - halfHeight - gap;
    const panelHeight = panel.offsetHeight;
    // Keep the answer above the thumb and the explanation below it whenever possible.
    // For very long choices, show the beginning of the answer, never just the last line.
    const above =
      panelHeight <= spaceAbove ||
      (panelHeight > spaceBelow && spaceAbove > spaceBelow && spaceAbove >= 160);
    if (above) {
      panel.style.order = "-1";
      if (panelHeight > spaceAbove) {
        panel.style.maxHeight = `${spaceAbove}px`;
        panel.style.overflowY = "auto";
        panel.tabIndex = 0;
        panel.setAttribute("aria-label", "정답 선지 전체 보기 · 위아래로 스크롤");
      }
    }

    // Short OX feedback still needs enough page height to scroll to the tapped position.
    const offset = above ? Math.min(panelHeight, spaceAbove) + gap : 0;
    container.style.minHeight = `${Math.ceil(window.innerHeight - center + halfHeight + offset - (bottomPadding || 0))}px`;
    const rect = button.getBoundingClientRect();
    window.scrollBy({ top: rect.top + rect.height / 2 - center, behavior: "instant" });
  }, [choice, questionId]);

  function begin(pool: QuizQuestion[], label: string) {
    const ids = pool.map((q) => q.id);
    if (shuffle)
      for (let i = ids.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [ids[i], ids[j]] = [ids[j]!, ids[i]!];
      }
    const selected = limit === "10" ? ids.slice(0, 10) : ids;
    if (!selected.length) return;
    update((s) => ({
      ...s,
      round: { ids: selected, answers: [], choice: null, checked: false, label },
    }));
    setActive(true);
  }
  function showDashboard() {
    setActive(false);
    requestAnimationFrame(() => {
      dashboard.current?.focus({ preventScroll: true });
      dashboard.current?.scrollIntoView?.({ block: "start", behavior: "instant" });
    });
  }
  function bookmark(id: string) {
    update((s) => {
      const previous = s.records[id];
      return {
        ...s,
        records: {
          ...s.records,
          [id]: {
            choice: previous?.choice ?? null,
            correct: previous?.correct ?? null,
            attempts: previous?.attempts ?? 0,
            wrongAttempts: previous?.wrongAttempts ?? 0,
            bookmarked: !previous?.bookmarked,
            updatedAt: new Date().toISOString(),
          },
        },
      };
    });
  }
  function toggleAnswer(questionId: string, selected: number) {
    update((s) => {
      const r = s.round;
      if (!r || r.checked || r.ids[r.answers.length] !== questionId) return s;
      if (r.choice !== null && r.choice !== selected) return s;
      return { ...s, round: { ...r, choice: r.choice === selected ? null : selected } };
    });
  }
  function advance(q: QuizQuestion) {
    update((s) => {
      const r = s.round;
      if (!r || r.choice === null || r.ids[r.answers.length - Number(r.checked)] !== q.id) return s;

      const next: StudyRound = { ...r, choice: null, checked: false };
      // Rounds saved by older versions already recorded checked answers.
      if (r.checked) return { ...s, round: next };

      const previous = s.records[q.id];
      const correct = r.choice === q.answer_index;
      return {
        ...s,
        round: { ...next, answers: [...r.answers, r.choice] },
        records: {
          ...s.records,
          [q.id]: {
            choice: r.choice,
            correct,
            attempts: (previous?.attempts ?? 0) + 1,
            wrongAttempts: (previous?.wrongAttempts ?? 0) + Number(!correct),
            bookmarked: previous?.bookmarked ?? false,
            updatedAt: new Date().toISOString(),
          },
        },
      };
    });
  }
  const savingNote = (
    <StudySyncStatus status={syncStatus} saveError={saveError} onRetry={retrySync} />
  );
  if (!loaded)
    return loadError ? (
      <section className="space-y-3 rounded-3xl border bg-card p-5">
        <h2 className="font-bold">학습 기록을 확인할 수 없어요</h2>
        <p className="text-sm text-muted-foreground">
          이전에 저장한 기록을 보호하기 위해 계정 연결 후 학습을 시작해요.
        </p>
        {savingNote}
        <Button variant="ghost" onClick={onExit}>
          문제집 목록으로
        </Button>
      </section>
    ) : (
      <QuizPracticeSkeleton label="학습 기록을 불러오는 중…" />
    );
  if (active && round) {
    if (completed) {
      const result = quizResult(
        round.ids.map((id) => byId.get(id)!),
        round.answers,
      );
      return (
        <div className="space-y-4">
          {savingNote}
          <section aria-label="퀴즈 결과" className="space-y-4 rounded-3xl border bg-card p-5">
            <span className="inline-flex rounded-full bg-accent px-3 py-1 text-sm font-bold text-brand-green-ink">
              이번 회차 완료
            </span>
            <h2 ref={heading} tabIndex={-1} className="text-2xl font-extrabold outline-none">
              한 걸음 더 익혔어요!
            </h2>
            <p className="text-4xl font-extrabold text-brand-green-ink">
              {result.correct} / {result.total} 정답
            </p>
            <p className="text-sm text-muted-foreground">
              이번 회차 결과예요. 승진 점수·통신연수 통과 기록에는 반영되지 않아요.
            </p>
            {result.wrong.length ? (
              <Button
                size="touch"
                className="w-full"
                onClick={() => begin(result.wrong, "이번 회차 오답 복습")}
              >
                틀린 {result.wrong.length}문제 다시 풀기
              </Button>
            ) : (
              <p className="font-bold text-brand-green-ink">모두 맞혔어요!</p>
            )}
            <Button
              variant="outline"
              size="touch"
              className="w-full"
              onClick={() => begin(questions, "전체 새로 풀기")}
            >
              전체 다시 풀기
            </Button>
            <Button size="touch" variant="secondary" className="w-full" onClick={showDashboard}>
              학습 관리로
            </Button>
            <Button size="touch" variant="ghost" className="w-full" onClick={onExit}>
              문제집 목록으로
            </Button>
          </section>
        </div>
      );
    }
    if (!question) return <Button onClick={showDashboard}>학습 관리로</Button>;
    const prompt = formatQuizText(question.prompt);
    const ox = question.question_kind === "ox";
    return (
      <div className="space-y-4">
        {savingNote}
        <p className="text-sm font-semibold text-brand-green-ink">{round.label}</p>
        <section
          ref={practice}
          className={cn(
            "min-h-[calc(100dvh-5rem-env(safe-area-inset-bottom,0px))] space-y-4 pb-4",
            readingSizes[readingSize],
          )}
          aria-label="퀴즈 풀기"
        >
          <div ref={toolbar} className="sticky top-0 z-10 bg-background pt-1">
            <div className="flex items-center gap-1 pb-1">
              <Button
                variant="ghost"
                className="size-11 [&_svg]:size-5"
                aria-label="잠시 멈추기"
                title="잠시 멈추기"
                onClick={showDashboard}
              >
                <Pause className="size-5" aria-hidden="true" />
              </Button>
              <p className="mr-auto text-sm font-semibold tabular-nums text-muted-foreground">
                <span className="text-base font-bold text-brand-green-ink">{index + 1}</span> /{" "}
                {round.ids.length} 문제
              </p>
              <QuizReadingSize size={readingSize} onChange={setReadingSize} />
              <Button
                variant="ghost"
                className="size-11 [&_svg]:size-5 aria-pressed:text-brand-green-ink"
                aria-label="북마크"
                title="북마크"
                aria-pressed={!!state.records[question.id]?.bookmarked}
                onClick={() => bookmark(question.id)}
              >
                <Bookmark
                  className={cn("size-5", state.records[question.id]?.bookmarked && "fill-current")}
                  aria-hidden="true"
                />
              </Button>
            </div>
            <progress
              className="block h-1 w-full appearance-none overflow-hidden rounded-full bg-track [&::-webkit-progress-bar]:bg-track [&::-webkit-progress-value]:bg-brand-green [&::-moz-progress-bar]:bg-brand-green"
              value={index + 1}
              max={round.ids.length}
              aria-label="현재 문제"
            />
          </div>
          <h2
            ref={heading}
            tabIndex={-1}
            className="text-[1.125em] leading-relaxed font-bold text-balance outline-none"
          >
            <QuizText text={prompt.slice(0, 1)} highlightQuestion />
          </h2>
          {prompt.length > 1 ? (
            <QuizText
              text={prompt.slice(1)}
              className={cn(
                "leading-[1.75]",
                prompt[1]?.kind !== "code" && "rounded-xl bg-muted px-3.5 py-3",
              )}
            />
          ) : null}
          <fieldset className={cn("min-w-0", ox ? "grid grid-cols-2 gap-3" : "space-y-3")}>
            <legend className="sr-only">정답 선택</legend>
            {question.choices.map((text, i) => {
              const correct = choice !== null && i === question.answer_index;
              return (
                <button
                  key={i}
                  ref={choice === i ? selectedOption : undefined}
                  type="button"
                  disabled={round.checked || (choice !== null && choice !== i)}
                  aria-pressed={choice === i}
                  onClick={(event) => {
                    tapY.current = choice === null && event.clientY > 0 ? event.clientY : null;
                    toggleAnswer(question.id, i);
                  }}
                  className={cn(
                    "flex w-full touch-manipulation scroll-mt-16 rounded-2xl border-2 text-left transition-colors enabled:cursor-pointer aria-[pressed=false]:enabled:hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                    ox
                      ? "min-h-28 flex-col items-center justify-center gap-2 p-4"
                      : "min-h-14 items-start gap-2.5 px-3 py-3 sm:gap-3 sm:px-4",
                    correct
                      ? "border-brand-green bg-accent"
                      : choice === i
                        ? "border-destructive/60 bg-destructive/5"
                        : "border-border bg-card",
                  )}
                >
                  {ox ? (
                    <span className="text-4xl font-extrabold">{text}</span>
                  ) : (
                    <>
                      <span className="relative grid size-7 shrink-0 place-items-center rounded-lg bg-background text-sm font-semibold tabular-nums">
                        {i + 1}.
                        {correct ? (
                          <Check
                            className="absolute -right-1 -bottom-0.5 size-3.5 rounded-full bg-accent text-brand-green-ink"
                            aria-hidden="true"
                          />
                        ) : null}
                      </span>{" "}
                      <QuizText text={text} className="flex-1 leading-[1.75]" />
                    </>
                  )}
                  {ox && correct ? (
                    <Check className="size-5 shrink-0 text-brand-green-ink" aria-hidden="true" />
                  ) : null}
                </button>
              );
            })}
          </fieldset>
          {choice !== null ? (
            <div ref={feedback} className="flex flex-col gap-3">
              <Button
                ref={nextButton}
                size="touch"
                className="h-14 w-full shrink-0 touch-manipulation scroll-mt-16 scroll-mb-2"
                onClick={() => advance(question)}
              >
                {index + 1 === round.ids.length ? "결과 보기" : "다음 문제"}
              </Button>
              <div
                ref={answerPanel}
                className="shrink-0 rounded-2xl border border-brand-green/30 bg-card px-4 pb-2 [&[tabindex]>div:first-child]:top-0"
              >
                <div className="sticky top-14 z-10 flex flex-wrap items-center justify-between gap-x-2 bg-card py-1">
                  <div role="status" className="flex flex-wrap items-baseline gap-x-2">
                    <p
                      className={cn(
                        "font-bold",
                        choice === question.answer_index
                          ? "text-brand-green-ink"
                          : "text-destructive",
                      )}
                    >
                      {choice === question.answer_index ? "정답이에요!" : "틀렸어요."}
                    </p>
                    <p className="text-sm font-semibold">
                      정답:{" "}
                      {ox
                        ? question.choices[question.answer_index]
                        : `${question.answer_index + 1}번`}
                    </p>
                  </div>
                  {!round.checked ? (
                    <Button
                      variant="ghost"
                      className="min-h-11 px-1"
                      onClick={() => {
                        const selected = selectedOption.current;
                        toggleAnswer(question.id, choice);
                        selected?.focus({ preventScroll: true });
                        selected?.scrollIntoView?.({ block: "nearest", behavior: "instant" });
                      }}
                    >
                      <Undo2 aria-hidden="true" />
                      선택 취소
                    </Button>
                  ) : null}
                </div>
                {!ox ? (
                  <div
                    role="group"
                    aria-label="정답 선지"
                    className="flex gap-2 border-t py-2 font-semibold"
                  >
                    <Check
                      className="mt-1 size-5 shrink-0 text-brand-green-ink"
                      aria-hidden="true"
                    />
                    <QuizText
                      text={question.choices[question.answer_index]!}
                      className="flex-1 leading-[1.75]"
                    />
                  </div>
                ) : null}
              </div>
              <div className="space-y-1 rounded-2xl bg-muted p-4">
                <p className="text-sm font-bold">해설</p>
                <QuizText
                  text={question.explanation || "해설이 아직 등록되지 않았어요."}
                  className="leading-[1.75]"
                />
              </div>
            </div>
          ) : null}
        </section>
      </div>
    );
  }
  const unanswered = questions.filter((q) => !state.records[q.id]?.attempts);
  const wrong = questions.filter((q) => state.records[q.id]?.correct === false);
  const bookmarked = questions.filter((q) => state.records[q.id]?.bookmarked);
  const solved = questions.length - unanswered.length;
  const recovered = questions.filter(
    (q) => state.records[q.id]?.correct === true && (state.records[q.id]?.wrongAttempts ?? 0) > 0,
  ).length;
  const reviewSearch = search.trim().replace(/\s+/g, " ").toLocaleLowerCase();
  const reviews = questions.filter((q) => {
    const r = state.records[q.id];
    const matches =
      reviewFilter === "wrong"
        ? r?.correct === false
        : reviewFilter === "bookmarked"
          ? r?.bookmarked
          : reviewFilter === "recovered"
            ? r?.correct === true && r.wrongAttempts > 0
            : (r?.attempts ?? 0) > 0;
    return (
      matches &&
      (!reviewSearch || q.prompt.replace(/\s+/g, " ").toLocaleLowerCase().includes(reviewSearch))
    );
  });
  return (
    <div className="space-y-5">
      {savingNote}
      <section
        ref={dashboard}
        tabIndex={-1}
        aria-label="내 학습 현황"
        className="scroll-mt-4 rounded-3xl bg-[#087548] p-5 text-white outline-none"
      >
        <p className="text-sm font-semibold text-white/85">내 학습 현황</p>
        <h2 className="mt-2 text-2xl font-extrabold">
          {solved ? "익숙한 문제를 늘려가요" : "한 문제부터 시작해 볼까요?"}
        </h2>
        <p className="mt-3 text-sm">
          {questions.length}문제 중 {solved}문제 학습 · 최근 정답 {solved - wrong.length}문제
        </p>
        <progress
          aria-label="전체 학습 진도"
          value={solved}
          max={questions.length}
          className="mt-3 h-2 w-full accent-[#FFC10E]"
        />
        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
          {[
            ["안 푼 문제", unanswered.length],
            ["남은 오답", wrong.length],
            ["복습 완료", recovered],
          ].map(([label, count]) => (
            <div key={label} className="rounded-xl bg-white/10 p-2">
              <strong className="block text-xl">{count}</strong>
              <span className="text-xs">{label}</span>
            </div>
          ))}
        </div>
        {round && !completed ? (
          <Button
            size="touch"
            className="mt-4 w-full bg-[#FFC10E] text-[#3f3500] hover:bg-[#ffd24b]"
            onClick={() => setActive(true)}
          >
            <Play aria-hidden="true" />
            이어서 풀기 · {index + 1}/{round.ids.length}
          </Button>
        ) : null}
        {completed ? (
          <Button
            size="touch"
            variant="secondary"
            className="mt-4 w-full"
            onClick={() => setActive(true)}
          >
            지난 회차 결과 보기
          </Button>
        ) : null}
      </section>
      <section aria-labelledby="practice-heading" className="space-y-3">
        <h2 id="practice-heading" className="text-lg font-extrabold">
          어떻게 공부할까요?
        </h2>
        <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-muted p-3 text-sm">
          <label className="flex min-h-11 items-center gap-2">
            <span>한 번에</span>
            <select
              aria-label="한 번에 풀 문제 수"
              value={limit}
              onChange={(e) => setLimit(e.target.value)}
              className="rounded-lg border bg-card px-2 py-2"
            >
              <option value="all">전체</option>
              <option value="10">최대 10문제</option>
            </select>
          </label>
          <label className="flex min-h-11 items-center gap-2">
            <input
              type="checkbox"
              checked={shuffle}
              onChange={(e) => setShuffle(e.target.checked)}
              className="size-4 accent-primary"
            />
            순서 섞기
          </label>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {[
            { label: "안 푼 문제", pool: unanswered, Icon: Play, desc: "새 개념부터 차근차근" },
            { label: "오답 풀기", pool: wrong, Icon: RotateCcw, desc: "다시 맞히면 복습 완료" },
            {
              label: "북마크 풀기",
              pool: bookmarked,
              Icon: Bookmark,
              desc: "기억하고 싶은 문제만",
            },
            {
              label: "전체 새로 풀기",
              pool: questions,
              Icon: ListChecks,
              desc: "기록은 유지하고 새 회차",
            },
          ].map(({ label, pool, Icon, desc }) => (
            <button
              type="button"
              key={label}
              disabled={!pool.length}
              onClick={() => begin(pool, label)}
              className="rounded-2xl border bg-card p-4 text-left transition-colors hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Icon className="mb-3 size-6 text-primary" aria-hidden="true" />
              <span className="block font-bold">{label}</span>
              <span className="mt-1 block text-sm text-primary">{pool.length}문제</span>
              <span className="mt-2 block text-xs text-muted-foreground">{desc}</span>
            </button>
          ))}
        </div>
        <p className="text-xs leading-relaxed text-muted-foreground">
          새 회차를 시작하면 기존 회차의 이어풀기는 대체돼요. 누적 풀이·오답·북마크는 그대로
          남습니다.
        </p>
      </section>
      <section
        aria-labelledby="review-heading"
        className="space-y-3 rounded-3xl border bg-card p-4"
      >
        <h2 id="review-heading" className="text-lg font-extrabold">
          나의 복습 노트
        </h2>
        <div className="grid grid-cols-2 gap-2" role="group" aria-label="복습 기록 분류">
          {[
            ["wrong", "남은 오답"],
            ["bookmarked", "북마크"],
            ["recovered", "복습 완료"],
            ["all", "풀이 기록"],
          ].map(([value, label]) => (
            <Button
              key={value}
              variant={reviewFilter === value ? "default" : "outline"}
              aria-pressed={reviewFilter === value}
              onClick={() => {
                setReviewFilter(value!);
                setReviewLimit(REVIEW_PAGE_SIZE);
              }}
            >
              {label}
            </Button>
          ))}
        </div>
        <label className="relative block">
          <span className="sr-only">복습 문제 검색</span>
          <Search
            className="absolute left-3 top-3.5 size-4 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setReviewLimit(REVIEW_PAGE_SIZE);
            }}
            placeholder="문제 내용으로 찾기"
            className="h-11 w-full rounded-xl border bg-background pl-9 pr-3 text-base"
          />
        </label>
        {reviews.length ? (
          <ul className="divide-y">
            {reviews.slice(0, reviewLimit).map((q) => {
              const r = state.records[q.id]!;
              return (
                <li key={q.id} className={cn("space-y-2 py-4", readingSizes[readingSize])}>
                  <QuizText
                    text={q.prompt}
                    className="leading-relaxed font-semibold"
                    highlightQuestion
                  />
                  <p className="text-xs text-muted-foreground">
                    {r.attempts}회 풀이 · 누적 오답 {r.wrongAttempts}회
                    {r.correct === true
                      ? " · 최근 정답"
                      : r.correct === false
                        ? " · 복습 필요"
                        : ""}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="min-h-11"
                      onClick={() => begin([q], "한 문제 복습")}
                    >
                      다시 풀기
                    </Button>
                    <Button
                      variant="ghost"
                      className="min-h-11"
                      aria-label={`문제 ${q.question_no} 북마크`}
                      aria-pressed={r.bookmarked}
                      onClick={() => bookmark(q.id)}
                    >
                      <Bookmark
                        className={cn("size-4", r.bookmarked && "fill-current")}
                        aria-hidden="true"
                      />
                      {r.bookmarked ? "북마크 해제" : "북마크"}
                    </Button>
                  </div>
                  {r.attempts > 0 ? (
                    <details className="rounded-xl bg-muted p-3">
                      <summary className="cursor-pointer font-semibold">정답·해설 보기</summary>
                      <p className="mt-2 font-semibold">정답</p>
                      <QuizText
                        text={q.choices[q.answer_index]!}
                        className="mt-1 leading-relaxed"
                      />
                      <QuizText text={q.explanation} className="mt-2 leading-relaxed" />
                    </details>
                  ) : null}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="py-5 text-center text-sm leading-relaxed text-muted-foreground">
            {search.trim()
              ? "검색 결과가 없어요."
              : reviewFilter === "wrong"
                ? "남은 오답이 없어요. 틀린 문제는 여기에 모아드릴게요."
                : reviewFilter === "bookmarked"
                  ? "풀다가 북마크를 누르면 여기에 모여요."
                  : reviewFilter === "recovered"
                    ? "오답을 다시 맞히면 복습 완료에 표시돼요."
                    : "문제를 풀면 학습 기록이 쌓여요."}
          </p>
        )}
        {reviews.length > reviewLimit ? (
          <Button
            variant="outline"
            className="min-h-11 w-full"
            onClick={() => setReviewLimit((count) => count + REVIEW_PAGE_SIZE)}
          >
            더 보기 · {reviewLimit} / {reviews.length}문항
          </Button>
        ) : null}
      </section>
      <Button variant="ghost" className="w-full" onClick={onExit}>
        문제집 목록으로
      </Button>
    </div>
  );
}
