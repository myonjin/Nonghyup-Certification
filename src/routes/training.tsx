import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, stripSearchParams, useRouter } from "@tanstack/react-router";
import { ArrowUpRight, BookOpen, ChevronDown, ChevronRight, Search } from "lucide-react";
import { useState } from "react";
import { z } from "zod";
import { BackLink } from "@/components/BackLink";
import { PageHeader } from "@/components/PageHeader";
import { COMBINED_QUIZ_LINK, CombinedQuizLabel } from "@/components/QuizLibraryControls";
import { QuizSession } from "@/components/QuizSession";
import { Segmented } from "@/components/Segmented";
import {
  STUDY_NOTE,
  StudyCoursesBones,
  StudySkeleton,
  TrainingBones,
} from "@/components/Skeletons";
import { Button } from "@/components/ui/button";
import { leaveTo } from "@/lib/app-history";
import { getCert } from "@/lib/catalog";
import { availableStudyQuery, trainingQuestionsQuery } from "@/lib/quiz";
import { pageHead } from "@/lib/seo";
import { sharedHtml } from "@/lib/shared-html";
import { studyIssuers } from "@/lib/study-issuers";
import { prefetchStudySession } from "@/lib/study-prefetch";
import {
  bundleQuestions,
  subjectBundles,
  TRAINING_KINDS,
  TRAINING_SUBJECTS,
  trainingBundle,
} from "@/lib/training-study";

export const Route = createFileRoute("/training")({
  validateSearch: z.object({
    area: z.enum(["certification", "training"]).default("certification").catch("certification"),
    // 통신연수 과목. 비어 있으면 문제가 있는 첫 과목을 연다
    subject: z
      .enum(["", ...TRAINING_SUBJECTS.map(([id]) => id)])
      .default("")
      .catch(""),
    set: z.string().default("").catch(""),
    mode: z
      .enum(["all", ...TRAINING_KINDS])
      .default("all")
      .catch("all"),
    // 문제를 푸는 중 (src/routes/quiz.tsx와 같다)
    play: z.boolean().default(false).catch(false),
  }),
  search: {
    middlewares: [
      stripSearchParams({ area: "certification", subject: "", set: "", mode: "all", play: false }),
    ],
  },
  headers: sharedHtml,
  loaderDeps: ({ search }) => ({ subject: search.subject, set: search.set, mode: search.mode }),
  loader: ({ context, deps, cause }) => {
    if (typeof window === "undefined" || cause === "stay") return;
    void context.queryClient.prefetchQuery(availableStudyQuery);
    if (deps.set) prefetchStudySession(context.queryClient, deps.set, deps.mode);
    else if (deps.subject)
      void context.queryClient.prefetchQuery(trainingQuestionsQuery(deps.subject));
  },
  head: () => pageHead("학습", "준비된 자격증·통신연수 문제를 한곳에서 공부하세요."),
  pendingComponent: StudySkeleton,
  component: StudyPage,
});

const AREAS = [
  ["certification", "자격증"],
  ["training", "통신연수"],
] as const;
const MODES = [
  ["all", "전체"],
  ["ox", "OX"],
  ["multiple_choice", "객관식"],
] as const;

const ROW =
  "press-row flex min-h-18 items-center gap-3 px-4 py-3 first:rounded-t-2xl last:rounded-b-2xl";

function StudyPage() {
  const { area, subject: chosen, set: selectedId, mode, play } = Route.useSearch();
  const navigate = Route.useNavigate();
  const router = useRouter();
  const query = useQuery(availableStudyQuery);
  const [search, setSearch] = useState("");
  const keyword = search.trim().toLocaleLowerCase();
  const sets = query.data ?? [];
  const ready = new Set(sets.map((set) => set.subject));
  const selected = area === "training" ? trainingBundle(selectedId) : undefined;
  const subject =
    selected?.subject ?? (chosen || (TRAINING_SUBJECTS.find(([id]) => ready.has(id))?.[0] ?? ""));
  const questions = useQuery({
    ...trainingQuestionsQuery(subject),
    enabled: area === "training" && ready.has(subject),
  });
  const modeName = MODES.find(([id]) => id === mode)?.[1];

  if (selected) {
    const place = { area, subject: selected.subject, mode } as const;
    const list = { to: "/training", search: place } as const;
    const dashboard = { to: "/training", search: { ...place, set: selected.id } } as const;
    return (
      <main>
        {play ? null : (
          <PageHeader
            title={selected.subjectName}
            description={mode === "all" ? selected.name : `${selected.name} · ${modeName}`}
            back={<BackLink {...list} replace label="통신연수 목록으로" />}
          />
        )}
        <div className="px-4">
          <QuizSession
            key={selected.id + mode}
            set={{
              id: selected.id,
              title: `${selected.subjectName} ${selected.name}`,
              exam_year: null,
              source_label: "교재 기준 · 문제마다 해설 끝에 적혀 있어요",
            }}
            mode={mode}
            playing={play}
            onPlayingChange={(playing) => {
              if (playing)
                void router.navigate({
                  ...dashboard,
                  search: { ...dashboard.search, play: true },
                });
              else leaveTo(router, router.buildLocation(dashboard).href);
            }}
            onExit={() => leaveTo(router, router.buildLocation(list).href)}
          />
        </div>
      </main>
    );
  }

  const certs = [
    ...new Set(
      sets.flatMap((s) =>
        s.area === "certification" && s.cert_id && getCert(s.cert_id) ? [s.cert_id] : [],
      ),
    ),
  ]
    .map((id) => ({
      id,
      name: getCert(id)!.name,
      count: sets
        .filter((s) => s.area === "certification" && s.cert_id === id)
        .reduce((sum, s) => sum + (s.quiz_questions[0]?.count ?? 0), 0),
    }))
    .filter(({ name }) => name.toLocaleLowerCase().includes(keyword));
  const subjectName = TRAINING_SUBJECTS.find(([id]) => id === subject)?.[1] ?? "통신연수";
  const [combined, ...bundles] = subjectBundles(subject)
    .map(({ id, kind, name }) => ({
      id,
      name,
      count: bundleQuestions(questions.data ?? [], kind, mode).length,
    }))
    .filter(({ count }) => count > 0);

  return (
    <main>
      <PageHeader title="학습" description={STUDY_NOTE} />
      <div className="px-4">
        <div className="pc:mb-5 pc:flex pc:flex-wrap pc:gap-3">
          <Segmented
            className="pc:w-80"
            label="학습 종류"
            value={area}
            options={AREAS}
            onChange={(value) => {
              setSearch("");
              void navigate({ search: { area: value, mode }, replace: true, resetScroll: false });
            }}
          />
          {area === "training" ? (
            <Segmented
              label="과목"
              className="my-3 pc:my-0 pc:w-96"
              value={subject}
              options={TRAINING_SUBJECTS}
              onChange={(value) =>
                void navigate({
                  search: (previous) => ({ ...previous, subject: value }),
                  replace: true,
                  resetScroll: false,
                })
              }
            />
          ) : (
            <label className="relative my-3 block pc:my-0 pc:w-96">
              <span className="sr-only">학습 자료 검색</span>
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <input
                type="search"
                enterKeyHint="search"
                autoComplete="off"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.nativeEvent.isComposing)
                    event.currentTarget.blur();
                }}
                placeholder="공부할 자격증 검색"
                className="min-h-12 w-full rounded-xl bg-card pr-3 pl-11 text-base outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-ring pc:min-h-12.5"
              />
            </label>
          )}
        </div>

        {query.isPending ? (
          area === "training" ? (
            <TrainingBones />
          ) : (
            <StudyCoursesBones />
          )
        ) : query.isError && !query.data ? (
          <div role="status" className="rounded-2xl bg-card p-5">
            <p className="text-15">자료를 불러오지 못했어요.</p>
            <Button
              variant="outline"
              className="mt-3"
              pending={query.isFetching}
              onClick={() => void query.refetch()}
            >
              다시 시도
            </Button>
          </div>
        ) : area === "certification" ? (
          certs.length ? (
            <ul className="fade-in divide-y rounded-2xl bg-card pc:grid pc:grid-cols-2 pc:gap-3 pc:divide-y-0 pc:rounded-none pc:bg-transparent">
              {certs.map(({ id, name, count }) => (
                <li key={id} className="pc:rounded-2xl pc:bg-card">
                  <Link
                    to="/quiz"
                    search={{ cert: id }}
                    preload="intent"
                    preloadDelay={0}
                    className={ROW}
                  >
                    <StudyRow name={name} count={count} />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyStudy
              title={keyword ? "검색 결과가 없어요" : "공개된 학습 자료가 아직 없어요"}
              note={keyword ? "다른 이름으로 찾아보세요." : "문제가 등록되면 여기에 보여요."}
            />
          )
        ) : (
          // PC: 왼쪽에 문제, 오른쪽에 유형 고르기와 내 기록
          <div className="space-y-3 pc:grid pc:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] pc:grid-rows-[auto_1fr] pc:items-start pc:gap-x-6 pc:*:col-start-1">
            {!ready.has(subject) ? (
              <EmptyStudy
                title={`${subjectName} 문제를 준비하고 있어요`}
                note="문제가 등록되면 여기서 풀어볼 수 있어요."
              />
            ) : questions.isPending ? (
              <TrainingBones />
            ) : questions.isError && !questions.data ? (
              <div role="status" className="rounded-2xl bg-card p-5">
                <p className="text-15">문제를 불러오지 못했어요.</p>
                <Button
                  className="mt-3"
                  variant="outline"
                  pending={questions.isFetching}
                  onClick={() => void questions.refetch()}
                >
                  다시 시도
                </Button>
              </div>
            ) : (
              <>
                {combined ? (
                  <Link
                    to="/training"
                    search={{ area, subject, mode, set: combined.id }}
                    preload="intent"
                    preloadDelay={0}
                    className={COMBINED_QUIZ_LINK}
                  >
                    <CombinedQuizLabel label={`${combined.name} 풀기`} count={combined.count} />
                  </Link>
                ) : (
                  <p
                    role="status"
                    className="rounded-2xl bg-card p-5 text-15 text-muted-foreground"
                  >
                    {subjectName}에는 {modeName} 문제가 없어요.
                  </p>
                )}
                {bundles.length ? (
                  <ul className="fade-in divide-y rounded-2xl bg-card">
                    {bundles.map(({ id, name, count }) => (
                      <li key={id}>
                        <Link
                          to="/training"
                          search={{ area, subject, mode, set: id }}
                          preload="intent"
                          preloadDelay={0}
                          className={ROW}
                        >
                          <StudyRow name={name} count={count} />
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : null}
                <div className="space-y-2 pt-2 pb-1 pc:col-start-2! pc:row-start-1 pc:mt-0! pc:pt-0">
                  <h2 className="px-1 text-sm font-semibold text-muted-foreground">문제 유형</h2>
                  <Segmented
                    label="문제 유형"
                    value={mode}
                    options={MODES}
                    onChange={(value) =>
                      void navigate({
                        search: (previous) => ({ ...previous, mode: value }),
                        replace: true,
                        resetScroll: false,
                      })
                    }
                  />
                </div>
              </>
            )}
            <Link
              to="/"
              search={{ section: "training" }}
              className="press flex min-h-14 items-center gap-3 rounded-2xl bg-card px-4 py-3 text-15 font-bold [--press:0.985] pc:col-start-2! pc:row-start-2"
            >
              내 통신연수 통과 기록 보기
              <ChevronRight className="ml-auto size-5 text-faint" aria-hidden="true" />
            </Link>
          </div>
        )}

        {area === "certification" ? <IssuerGuide /> : null}
      </div>
    </main>
  );
}

function StudyRow({ name, count }: { name: string; count: number }) {
  return (
    <>
      <span
        aria-hidden="true"
        className="grid size-11 shrink-0 place-items-center rounded-xl bg-secondary text-primary"
      >
        <BookOpen className="size-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-base leading-snug font-bold wrap-anywhere">{name}</span>
        <span className="mt-0.5 block text-sm text-muted-foreground">
          {count.toLocaleString("ko-KR")}문항 · 해설과 오답 재도전
        </span>
      </span>
      <ChevronRight className="size-5 shrink-0 text-faint" aria-hidden="true" />
    </>
  );
}

function IssuerGuide() {
  return (
    <details className="group mt-3 rounded-2xl bg-card">
      <summary className="press-row flex min-h-14 list-none items-center justify-between gap-2 rounded-2xl px-4 py-3 text-15 font-bold [&::-webkit-details-marker]:hidden">
        시험기관 공식 안내
        <ChevronDown
          className="size-5 shrink-0 text-faint group-open:rotate-180 motion-safe:transition-transform"
          aria-hidden="true"
        />
      </summary>
      <ul className="divide-y border-t px-4 pc:grid pc:grid-cols-3 pc:gap-x-8 pc:divide-y-0 pc:py-2">
        {studyIssuers.map(({ id, issuer, url, note, syllabus, application }) => (
          <li key={id} className="py-3">
            <h3 className="text-15 font-bold">{getCert(id)!.name}</h3>
            <OutLink href={url}>{issuer}</OutLink>
            {note ? <Note>{note}</Note> : null}
            {application ? (
              <>
                <OutLink href={application.url}>{application.label}</OutLink>
                <Note>{application.note}</Note>
                {application.links.map((link) => (
                  <OutLink key={link.url} href={link.url}>
                    {link.label}
                  </OutLink>
                ))}
              </>
            ) : null}
            {syllabus ? (
              <>
                <OutLink href={syllabus.url}>{syllabus.label}</OutLink>
                {syllabus.note ? <Note>{syllabus.note}</Note> : null}
              </>
            ) : null}
          </li>
        ))}
      </ul>
    </details>
  );
}

function OutLink({ href, children }: { href: string; children: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="press flex min-h-11 items-center gap-1 text-sm font-semibold text-primary"
    >
      <span className="min-w-0 wrap-anywhere">{children}</span>
      <ArrowUpRight className="size-4 shrink-0" aria-hidden="true" />
      <span className="sr-only">(새 창)</span>
    </a>
  );
}

function Note({ children }: { children: string }) {
  return <p className="text-xs leading-relaxed text-muted-foreground">{children}</p>;
}

function EmptyStudy({ title, note }: { title: string; note: string }) {
  return (
    <div className="rounded-2xl bg-card px-5 py-9 text-center">
      <BookOpen className="mx-auto mb-3 size-8 text-faint" aria-hidden="true" />
      <h3 className="font-bold">{title}</h3>
      <p className="mt-1.5 text-sm text-muted-foreground">{note}</p>
    </div>
  );
}
