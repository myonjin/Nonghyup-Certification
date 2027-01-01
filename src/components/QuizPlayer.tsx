import {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  ALargeSmall,
  Bookmark,
  Check,
  ChevronDown,
  ListChecks,
  Pause,
  Play,
  RotateCcw,
  Search,
  Undo2,
  X,
} from "lucide-react";
import { ProgressBar } from "./ProgressBar";
import { QuizText } from "./QuizText";
import { WrittenAnswer } from "./WrittenAnswer";
import { Segmented } from "./Segmented";
import { QuizPracticeBones } from "./Skeletons";
import { StudySyncStatus } from "./StudySyncStatus";
import { Button } from "./ui/button";
import { isWritten, quizResult, type QuizMode, type QuizQuestion } from "@/lib/quiz";
import { readQuizSize, readingSizes, saveQuizSize, type ReadingSize } from "@/lib/quiz-reading";
import { formatQuizText } from "@/lib/quiz-text";
import { useStudyProgress, type StudyRound } from "@/lib/study-progress";
import { cn } from "@/lib/utils";

const READING_OPTIONS = (Object.keys(readingSizes) as ReadingSize[]).map(
  (size) => [size, size] as const,
);
const REVIEW_FILTERS = [
  ["wrong", "남은 오답"],
  ["bookmarked", "북마크"],
  ["recovered", "복습 완료"],
  ["all", "풀이 기록"],
] as const;
type ReviewFilter = (typeof REVIEW_FILTERS)[number][0];
const REVIEW_PAGE_SIZE = 20;

export function QuizPlayer({
  questions,
  onExit,
  storageKey,
  cloud,
  active: controlledActive,
  onActiveChange,
  signIn,
}: {
  questions: QuizQuestion[];
  onExit: () => void;
  storageKey: string;
  cloud?: { userId: string; setId: string; mode: QuizMode };
  /** 문제를 푸는 중인지. 주지 않으면 이 안에서 기억한다 */
  active?: boolean;
  onActiveChange?: (active: boolean) => void;
  /** 비회원에게 보여 줄 로그인 링크 */
  signIn?: ReactNode;
}) {
  const { state, update, loaded, saveError, syncStatus, retrySync, loadError } = useStudyProgress(
    storageKey,
    questions,
    cloud,
  );
  const [localActive, setLocalActive] = useState(false);
  const active = controlledActive ?? localActive;
  const setActive = (next: boolean) => {
    if (next === active) return;
    (onActiveChange ?? setLocalActive)(next);
  };
  const [reviewFilter, setReviewFilter] = useState<ReviewFilter>("wrong");
  const [search, setSearch] = useState("");
  const [reviewLimit, setReviewLimit] = useState(REVIEW_PAGE_SIZE);
  const [shuffle, setShuffle] = useState(false);
  const [limit, setLimit] = useState("all");
  const [readingSize, setReadingSize] = useState(readQuizSize);
  const [sizing, setSizing] = useState(false);
  const sizingId = useId();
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
  // 풀기를 멈추고 돌아오면 초점을 학습 현황에 둔다. 주소로 오갈 때는 라우터가 보던 자리를 되돌린다.
  const wasActive = useRef(active);
  const keepsScroll = controlledActive !== undefined;
  useEffect(() => {
    if (wasActive.current && !active) {
      dashboard.current?.focus({ preventScroll: true });
      if (!keepsScroll)
        dashboard.current?.scrollIntoView?.({ block: "start", behavior: "instant" });
    }
    wasActive.current = active;
  }, [active, keepsScroll]);
  // 보기를 누르면 '다음 문제'를 누른 자리로 올려서, 손을 옮기지 않고 넘어가게 한다.
  // 해설까지 다 보이면 움직이지 않고, 올릴 때도 페이지가 끝나는 데까지만 올린다.
  // 글이 다 보이는데 화면이 올라가고 아래가 비면 고장 난 것처럼 보인다.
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
    const gap = parseFloat(getComputedStyle(container).rowGap) || 0;
    const overflow = container.getBoundingClientRect().bottom - bottom;
    // 해설 카드의 아래 여백만 조금 가리는 것은 글이 다 보이므로 그대로 둔다.
    if (overflow <= gap) {
      panel.style.order = "-1";
      return;
    }

    const halfHeight = button.offsetHeight / 2;
    const center = Math.max(top + halfHeight, Math.min(y, bottom - halfHeight));
    const spaceAbove = center - halfHeight - gap - top;
    const spaceBelow = bottom - center - halfHeight - gap;
    const panelHeight = panel.offsetHeight;
    // 버튼을 맨 앞에 뒀을 때 누른 자리까지 남은 거리와, 페이지가 끝날 때까지 올릴 수 있는 거리
    const toTap = button.getBoundingClientRect().top + halfHeight - center;
    const reach = document.documentElement.scrollHeight - window.innerHeight - window.scrollY;
    // Keep the answer above the thumb and the explanation below it whenever possible.
    // For very long choices, show the beginning of the answer, never just the last line.
    const above =
      toTap + panelHeight + gap <= reach &&
      (panelHeight <= spaceAbove ||
        (panelHeight > spaceBelow && spaceAbove > spaceBelow && spaceAbove >= 160));
    let distance = toTap;
    if (above) {
      panel.style.order = "-1";
      distance += Math.min(panelHeight, spaceAbove) + gap;
      if (panelHeight > spaceAbove) {
        panel.style.maxHeight = `${spaceAbove}px`;
        panel.style.overflowY = "auto";
        panel.tabIndex = 0;
        panel.setAttribute("aria-label", "정답 선지 전체 보기 · 위아래로 스크롤");
      }
    } else if (toTap > reach) {
      panel.style.order = "-1";
      distance = overflow + gap;
    }
    window.scrollBy({ top: distance, behavior: "instant" });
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
  const showDashboard = () => setActive(false);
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
    setSizing(false);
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
    <StudySyncStatus
      status={syncStatus}
      saveError={saveError}
      onRetry={retrySync}
      signIn={signIn}
    />
  );
  // 푸는 동안에는 문제만 보인다. 저장에 문제가 생겼을 때만 알린다.
  const savingProblem = syncStatus === "error" || saveError ? savingNote : null;
  if (!loaded)
    return loadError ? (
      <section className="space-y-3 rounded-2xl bg-card p-5">
        <h2 className="font-bold">학습 기록을 확인할 수 없어요</h2>
        <p className="text-sm text-muted-foreground">
          이전에 저장한 기록을 보호하기 위해 계정 연결 후 학습을 시작해요.
        </p>
        {savingNote}
        <Button variant="ghost" className="text-primary" onClick={onExit}>
          문제집 목록으로
        </Button>
      </section>
    ) : (
      <QuizPracticeBones label="학습 기록" />
    );
  if (active && round) {
    if (completed) {
      const result = quizResult(
        round.ids.map((id) => byId.get(id)!),
        round.answers,
      );
      const percent = Math.round((result.correct / result.total) * 100);
      return (
        <div className="space-y-3 pt-[calc(env(safe-area-inset-top,0px)+16px)] pc:mx-auto pc:max-w-lg pc:pt-10">
          {savingProblem}
          <section aria-label="퀴즈 결과" className="rounded-2xl bg-card p-5">
            <p className="text-sm font-bold text-brand-green-ink">이번 회차 완료</p>
            <h2
              ref={heading}
              tabIndex={-1}
              className="mt-1 text-2xl font-extrabold tracking-tight outline-none"
            >
              한 걸음 더 익혔어요!
            </h2>
            <p className="mt-4 text-4xl font-extrabold tracking-tight text-brand-green-ink tabular-nums">
              {result.correct} / {result.total} 정답
            </p>
            <ProgressBar label="정답률" value={percent} className="mt-3" />
            <p className="mt-3 text-sm text-muted-foreground">
              이번 회차 결과예요. 승진 점수·통신연수 통과 기록에는 반영되지 않아요.
            </p>
            <div className="mt-5 grid gap-2">
              {result.wrong.length ? (
                <Button size="touch" onClick={() => begin(result.wrong, "이번 회차 오답 복습")}>
                  틀린 {result.wrong.length}문제 다시 풀기
                </Button>
              ) : (
                <p className="rounded-xl bg-accent p-4 text-center font-bold text-accent-foreground">
                  모두 맞혔어요!
                </p>
              )}
              <Button
                variant="secondary"
                size="touch"
                onClick={() => begin(questions, "전체 새로 풀기")}
              >
                전체 다시 풀기
              </Button>
              <Button size="touch" variant="ghost" className="bg-muted" onClick={showDashboard}>
                학습 관리로
              </Button>
              <Button size="touch" variant="ghost" className="text-primary" onClick={onExit}>
                문제집 목록으로
              </Button>
            </div>
          </section>
        </div>
      );
    }
    if (!question) return <Button onClick={showDashboard}>학습 관리로</Button>;
    const prompt = formatQuizText(question.prompt);
    const ox = question.question_kind === "ox";
    const bookmarkedNow = !!state.records[question.id]?.bookmarked;
    return (
      <section
        ref={practice}
        className={cn(
          "min-h-[calc(100dvh-var(--tabbar)-var(--topbar))] space-y-4 pb-4 pc:mx-auto pc:max-w-3xl",
          readingSizes[readingSize],
        )}
        aria-label="퀴즈 풀기"
      >
        <div
          ref={toolbar}
          className="sticky top-(--topbar) z-10 -mx-4 bg-background px-4 pt-[calc(env(safe-area-inset-top,0px)+4px)] pc:pt-3"
        >
          <div className="flex items-center gap-1 pb-1">
            <Button
              variant="ghost"
              size="touch-icon"
              className="-ml-2 [&_svg]:size-6"
              aria-label="잠시 멈추기"
              title="잠시 멈추기"
              onClick={showDashboard}
            >
              <Pause aria-hidden="true" />
            </Button>
            <p className="mr-auto min-w-0 text-sm leading-tight font-semibold text-muted-foreground tabular-nums">
              <span className="text-base font-bold text-brand-green-ink">{index + 1}</span> /{" "}
              {round.ids.length} 문제
              <span className="block text-xs font-medium">{round.label}</span>
            </p>
            <Button
              variant="ghost"
              size="touch-icon"
              className={cn("[&_svg]:size-6", sizing && "bg-secondary text-primary")}
              aria-label="글자 크기"
              title="글자 크기"
              aria-expanded={sizing}
              aria-controls={sizingId}
              onClick={() => setSizing((open) => !open)}
            >
              <ALargeSmall aria-hidden="true" />
            </Button>
            <Button
              variant="ghost"
              size="touch-icon"
              className={cn("-mr-2", bookmarkedNow && "text-brand-gold-ink")}
              aria-label="북마크"
              title="북마크"
              aria-pressed={bookmarkedNow}
              onClick={() => bookmark(question.id)}
            >
              <Bookmark className={cn(bookmarkedNow && "fill-brand-gold")} aria-hidden="true" />
            </Button>
          </div>
          <div id={sizingId} hidden={!sizing} className="pop-in pb-2">
            <Segmented
              label="글자 크기"
              value={readingSize}
              options={READING_OPTIONS}
              onChange={(size) => {
                setReadingSize(size);
                saveQuizSize(size);
              }}
            />
          </div>
          <ProgressBar
            label="현재 문제"
            value={((index + 1) / round.ids.length) * 100}
            valueText={`${round.ids.length}문제 중 ${index + 1}번째`}
            className="h-1"
          />
        </div>
        {savingProblem}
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
              prompt[1]?.kind !== "code" && "rounded-xl bg-card px-4 py-3",
            )}
          />
        ) : null}
        {isWritten(question) ? (
          <WrittenAnswer
            key={question.id}
            question={question}
            choice={choice}
            checked={round.checked}
            onGrade={(grade) => toggleAnswer(question.id, grade)}
            onAdvance={() => advance(question)}
            last={index + 1 === round.ids.length}
          />
        ) : (
          <fieldset className={cn("min-w-0", ox ? "grid grid-cols-2 gap-3" : "space-y-2.5")}>
            <legend className="sr-only">정답 선택</legend>
            {question.choices.map((text, i) => {
              const correct = choice !== null && i === question.answer_index;
              const wrong = choice === i && !correct;
              const Mark = correct ? Check : X;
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
                    "press flex w-full scroll-mt-16 rounded-2xl border-2 text-left [--press:0.985]",
                    ox
                      ? "min-h-28 flex-col items-center justify-center gap-2 p-4"
                      : "min-h-14 items-start gap-2.5 px-3 py-3",
                    correct
                      ? "border-brand-green bg-accent text-accent-foreground"
                      : wrong
                        ? "border-destructive bg-destructive-weak"
                        : "border-transparent bg-card",
                  )}
                >
                  {ox ? (
                    <span className="text-4xl font-extrabold">{text}</span>
                  ) : (
                    <>
                      <span className="relative grid size-7 shrink-0 place-items-center rounded-lg bg-muted text-sm font-semibold text-foreground tabular-nums">
                        {i + 1}.
                        {correct || wrong ? (
                          <Mark
                            className={cn(
                              "absolute -right-1.5 -bottom-1 size-4 rounded-full p-0.5 text-on-fill",
                              correct ? "bg-hero" : "bg-destructive-fill",
                            )}
                            strokeWidth={4}
                            aria-hidden="true"
                          />
                        ) : null}
                      </span>{" "}
                      <QuizText text={text} className="flex-1 leading-[1.75]" />
                    </>
                  )}
                  {ox && (correct || wrong) ? (
                    <Mark
                      className={cn(
                        "size-5 shrink-0",
                        correct ? "text-brand-green-ink" : "text-destructive",
                      )}
                      aria-hidden="true"
                    />
                  ) : null}
                </button>
              );
            })}
          </fieldset>
        )}
        {!isWritten(question) && choice !== null ? (
          <div ref={feedback} className="flex flex-col gap-3">
            <Button
              ref={nextButton}
              size="touch"
              className="min-h-14 w-full shrink-0 scroll-mt-16 scroll-mb-2"
              onClick={() => advance(question)}
            >
              {index + 1 === round.ids.length ? "결과 보기" : "다음 문제"}
            </Button>
            <div
              ref={answerPanel}
              className="shrink-0 rounded-2xl bg-card px-4 pb-2 [&[tabindex]>div:first-child]:top-0"
            >
              <div className="sticky top-[calc(env(safe-area-inset-top,0px)+56px)] z-10 flex pc:top-[calc(var(--topbar)+64px)] flex-wrap items-center justify-between gap-x-2 bg-card py-1">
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
                    className="-mr-2 px-2 text-primary"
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
                  <Check className="mt-1 size-5 shrink-0 text-brand-green-ink" aria-hidden="true" />
                  <QuizText
                    text={question.choices[question.answer_index]!}
                    className="flex-1 leading-[1.75]"
                  />
                </div>
              ) : null}
            </div>
            <div className="space-y-1 rounded-2xl bg-card p-4">
              <p className="text-sm font-bold text-muted-foreground">해설</p>
              <QuizText
                text={question.explanation || "해설이 아직 등록되지 않았어요."}
                className="leading-[1.75]"
              />
            </div>
          </div>
        ) : null}
      </section>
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
    // PC: 왼쪽에 현황과 풀기, 오른쪽에 복습 노트
    <div className="fade-in space-y-6 pc:grid pc:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] pc:grid-rows-[auto_auto_1fr] pc:items-start pc:gap-x-6 pc:*:col-start-1">
      <section
        ref={dashboard}
        tabIndex={-1}
        aria-label="내 학습 현황"
        className="scroll-mt-4 rounded-2xl bg-hero p-5 text-hero-foreground outline-none"
      >
        <p className="text-sm font-semibold text-hero-sub">내 학습 현황</p>
        <h2 className="mt-1 text-2xl font-extrabold tracking-tight">
          {solved ? "익숙한 문제를 늘려가요" : "한 문제부터 시작해 볼까요?"}
        </h2>
        <p className="mt-2 text-sm text-hero-sub">
          {questions.length}문제 중 {solved}문제 학습 · 최근 정답 {solved - wrong.length}문제
        </p>
        <ProgressBar
          label="전체 학습 진도"
          value={(solved / questions.length) * 100}
          valueText={`${questions.length}문제 중 ${solved}문제 학습`}
          className="mt-3 h-2 bg-hero-fill"
          barClassName="bg-brand-gold"
        />
        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
          {(
            [
              ["안 푼 문제", unanswered.length],
              ["남은 오답", wrong.length],
              ["복습 완료", recovered],
            ] as const
          ).map(([label, count]) => (
            <div key={label} className="rounded-xl bg-hero-fill px-1 py-2.5">
              <strong className="block text-xl tabular-nums">{count}</strong>
              <span className="block text-xs text-hero-sub">{label}</span>
            </div>
          ))}
        </div>
        {round && !completed ? (
          <Button
            size="touch"
            className="mt-4 w-full bg-brand-gold text-on-gold hover:bg-brand-gold/90"
            onClick={() => setActive(true)}
          >
            <Play className="fill-current" aria-hidden="true" />
            이어서 풀기 · {index + 1}/{round.ids.length}
          </Button>
        ) : null}
        {completed ? (
          <Button
            size="touch"
            className="mt-4 w-full bg-hero-fill text-hero-foreground hover:bg-hero-fill/90"
            onClick={() => setActive(true)}
          >
            지난 회차 결과 보기
          </Button>
        ) : null}
      </section>
      <div className="-mt-3">{savingNote}</div>
      <section aria-labelledby="practice-heading" className="space-y-3">
        <h2 id="practice-heading" className="px-1 text-lg font-extrabold tracking-tight">
          어떻게 공부할까요?
        </h2>
        <div className="grid grid-cols-2 gap-2.5">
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
              className="press rounded-2xl bg-card p-4 text-left disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Icon className="mb-2.5 size-6 text-primary" aria-hidden="true" />
              <span className="block text-15 font-bold">{label}</span>
              <span className="mt-0.5 block text-sm font-semibold text-primary tabular-nums">
                {pool.length}문제
              </span>
              <span className="mt-1.5 block text-xs text-muted-foreground">{desc}</span>
            </button>
          ))}
        </div>
        <div className="divide-y rounded-2xl bg-card px-4 text-15">
          <label className="flex min-h-13 items-center justify-between gap-3">
            <span>한 번에 풀 문제</span>
            <span className="relative">
              <select
                aria-label="한 번에 풀 문제 수"
                value={limit}
                onChange={(e) => setLimit(e.target.value)}
                className="min-h-11 appearance-none bg-transparent pr-6 text-right text-base font-semibold text-primary"
              >
                <option value="all">전체</option>
                <option value="10">최대 10문제</option>
              </select>
              <ChevronDown
                className="pointer-events-none absolute top-1/2 right-0 size-4 -translate-y-1/2 text-primary"
                aria-hidden="true"
              />
            </span>
          </label>
          <label className="flex min-h-13 cursor-pointer items-center justify-between gap-3">
            <span>순서 섞기</span>
            <input
              type="checkbox"
              checked={shuffle}
              onChange={(e) => setShuffle(e.target.checked)}
              className="size-6 accent-primary-fill"
            />
          </label>
        </div>
        <p className="px-1 text-xs leading-relaxed text-muted-foreground">
          새로 시작하면 풀던 회차의 이어풀기는 바뀌어요. 지금까지의 풀이·오답·북마크는 그대로
          남아요.
        </p>
      </section>
      <section
        aria-labelledby="review-heading"
        className="rounded-2xl bg-card p-4 pc:col-start-2! pc:row-span-3 pc:row-start-1 pc:mt-0! pc:p-5"
      >
        <h2 id="review-heading" className="px-1 text-lg font-extrabold tracking-tight">
          나의 복습 노트
        </h2>
        <Segmented
          className="mt-3"
          label="복습 기록 분류"
          value={reviewFilter}
          options={REVIEW_FILTERS}
          minWidth="4.9em"
          onChange={(value) => {
            setReviewFilter(value);
            setReviewLimit(REVIEW_PAGE_SIZE);
          }}
        />
        <label className="relative mt-2 block">
          <span className="sr-only">복습 문제 검색</span>
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            type="search"
            enterKeyHint="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setReviewLimit(REVIEW_PAGE_SIZE);
            }}
            placeholder="문제 내용으로 찾기"
            className="min-h-12 w-full rounded-xl bg-muted pr-3 pl-11 text-base outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-ring"
          />
        </label>
        {reviews.length ? (
          <ul className="mt-1 divide-y">
            {reviews.slice(0, reviewLimit).map((q) => {
              const r = state.records[q.id]!;
              return (
                <li key={q.id} className={cn("space-y-2 px-1 py-4", readingSizes[readingSize])}>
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
                    <Button variant="secondary" onClick={() => begin([q], "한 문제 복습")}>
                      다시 풀기
                    </Button>
                    <Button
                      variant="ghost"
                      className={cn("text-muted-foreground", r.bookmarked && "text-brand-gold-ink")}
                      aria-label={`문제 ${q.question_no} 북마크`}
                      aria-pressed={r.bookmarked}
                      onClick={() => bookmark(q.id)}
                    >
                      <Bookmark
                        className={cn(r.bookmarked && "fill-brand-gold")}
                        aria-hidden="true"
                      />
                      {r.bookmarked ? "북마크 해제" : "북마크"}
                    </Button>
                  </div>
                  {r.attempts > 0 ? (
                    <details className="group rounded-xl bg-muted px-4">
                      <summary className="flex min-h-11 list-none items-center justify-between gap-2 text-15 font-semibold [&::-webkit-details-marker]:hidden">
                        정답·해설 보기
                        <ChevronDown
                          className="size-5 text-faint group-open:rotate-180"
                          aria-hidden="true"
                        />
                      </summary>
                      <div className="pb-3">
                        <p className="font-semibold">{isWritten(q) ? "모범답안" : "정답"}</p>
                        <QuizText
                          text={q.model_answer ?? q.choices[q.answer_index]!}
                          className="mt-1 leading-relaxed"
                        />
                        <QuizText text={q.explanation} className="mt-2 leading-relaxed" />
                      </div>
                    </details>
                  ) : null}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="px-1 py-5 text-center text-sm leading-relaxed text-muted-foreground">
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
            variant="ghost"
            className="w-full bg-muted text-primary"
            onClick={() => setReviewLimit((count) => count + REVIEW_PAGE_SIZE)}
          >
            더 보기 · {reviewLimit} / {reviews.length}문항
          </Button>
        ) : null}
      </section>
    </div>
  );
}
