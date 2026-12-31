import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, stripSearchParams, useRouter } from "@tanstack/react-router";
import { ArrowUpRight, BookOpen, ChevronDown, ChevronRight, Search } from "lucide-react";
import { useState } from "react";
import { z } from "zod";
import { BackLink } from "@/components/BackLink";
import { PageHeader } from "@/components/PageHeader";
import { QuizSession } from "@/components/QuizSession";
import { Segmented } from "@/components/Segmented";
import { STUDY_NOTE, StudyCoursesBones, StudySkeleton } from "@/components/Skeletons";
import { Button } from "@/components/ui/button";
import { leaveTo } from "@/lib/app-history";
import { getCert } from "@/lib/catalog";
import { availableStudyQuery, quizModeSchema, trainingCountsQuery } from "@/lib/quiz";
import { pageHead } from "@/lib/seo";
import { sharedHtml } from "@/lib/shared-html";
import { studyIssuers } from "@/lib/study-issuers";
import { prefetchStudySession } from "@/lib/study-prefetch";

export const Route = createFileRoute("/training")({
  validateSearch: z.object({
    area: z.enum(["certification", "training"]).default("certification").catch("certification"),
    set: z.string().default("").catch(""),
    mode: quizModeSchema.default("all").catch("all"),
    // 문제를 푸는 중 (src/routes/quiz.tsx와 같다)
    play: z.boolean().default(false).catch(false),
  }),
  search: {
    middlewares: [stripSearchParams({ area: "certification", set: "", mode: "all", play: false })],
  },
  headers: sharedHtml,
  loaderDeps: ({ search }) => ({ set: search.set, mode: search.mode }),
  loader: ({ context, deps, cause }) => {
    if (typeof window === "undefined" || cause === "stay") return;
    void context.queryClient.prefetchQuery(availableStudyQuery);
    if (deps.set) prefetchStudySession(context.queryClient, deps.set, deps.mode);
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
  ["short_answer", "단답형"],
  ["essay", "약술형"],
] as const;

const ROW =
  "press-row flex min-h-18 items-center gap-3 px-4 py-3 first:rounded-t-2xl last:rounded-b-2xl";

function StudyPage() {
  const { area, set: selectedId, mode, play } = Route.useSearch();
  const navigate = Route.useNavigate();
  const router = useRouter();
  const query = useQuery(availableStudyQuery);
  const [search, setSearch] = useState("");
  const keyword = search.trim().toLocaleLowerCase();
  const sets = query.data ?? [];
  const selected =
    area === "training"
      ? sets.find((set) => set.area === "training" && set.id === selectedId)
      : undefined;
  const counts = useQuery(trainingCountsQuery(area === "training" && !selected ? mode : "all"));

  if (selected) {
    const list = { to: "/training", search: { area, mode } } as const;
    const dashboard = { to: "/training", search: { area, mode, set: selected.id } } as const;
    return (
      <main>
        {play ? null : (
          <PageHeader
            title={selected.title}
            back={<BackLink {...list} replace label="연수 자료 목록으로" />}
          />
        )}
        <div className="px-4">
          <QuizSession
            key={selected.id + mode}
            set={selected}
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
  const training = sets.filter((s) => s.area === "training");
  const filtered = training.flatMap((set) => {
    const count = mode === "all" ? set.quiz_questions[0]?.count : counts.data?.[set.id];
    const matches = (set.title + " " + set.source_label).toLocaleLowerCase().includes(keyword);
    return count && matches ? [{ ...set, count }] : [];
  });

  return (
    <main>
      <PageHeader title="학습" description={STUDY_NOTE} />
      <div className="px-4">
        <Segmented
          label="학습 종류"
          value={area}
          options={AREAS}
          onChange={(value) => {
            setSearch("");
            void navigate({ search: { area: value, mode }, replace: true, resetScroll: false });
          }}
        />
        <label className="relative my-3 block">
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
            placeholder={
              area === "certification" ? "공부할 자격증 검색" : "연수 자료 이름이나 출처 검색"
            }
            className="min-h-12 w-full rounded-xl bg-card pr-3 pl-11 text-base outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-ring"
          />
        </label>

        {query.isPending ? (
          <StudyCoursesBones />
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
            <ul className="fade-in divide-y rounded-2xl bg-card">
              {certs.map(({ id, name, count }) => (
                <li key={id}>
                  <Link
                    to="/quiz"
                    search={{ cert: id }}
                    preload="intent"
                    preloadDelay={0}
                    className={ROW}
                  >
                    <StudyIcon />
                    <span className="min-w-0 flex-1">
                      <span className="block text-base leading-snug font-bold wrap-anywhere">
                        {name}
                        {id === "linux-2" ? " · 1차" : ""}
                      </span>
                      <span className="mt-0.5 block text-sm text-muted-foreground">
                        {count.toLocaleString("ko-KR")}문항 · 해설과 오답 재도전
                      </span>
                    </span>
                    <ChevronRight className="size-5 shrink-0 text-faint" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyStudy searching={!!keyword} />
          )
        ) : (
          <div className="space-y-3">
            {training.length ? (
              <>
                <Segmented
                  label="문제 유형"
                  value={mode}
                  options={MODES}
                  minWidth="3.6em"
                  onChange={(value) =>
                    void navigate({
                      search: (previous) => ({ ...previous, mode: value }),
                      replace: true,
                      resetScroll: false,
                    })
                  }
                />
                {mode !== "all" && counts.isPending ? (
                  <StudyCoursesBones />
                ) : mode !== "all" && counts.isError && !counts.data ? (
                  <div role="status" className="rounded-2xl bg-card p-4">
                    <p className="text-15">유형별 문항 수를 불러오지 못했어요.</p>
                    <Button
                      className="mt-2"
                      variant="outline"
                      pending={counts.isFetching}
                      onClick={() => void counts.refetch()}
                    >
                      다시 시도
                    </Button>
                  </div>
                ) : filtered.length ? (
                  <>
                    <p role="status" className="px-1 text-sm leading-relaxed text-muted-foreground">
                      {filtered.length}개 문제집 ·{" "}
                      {filtered.reduce((sum, set) => sum + set.count, 0)}문항
                      {mode === "short_answer" || mode === "essay"
                        ? " · 모범답안을 보고 직접 채점해요."
                        : null}
                    </p>
                    <ul className="fade-in divide-y rounded-2xl bg-card">
                      {filtered.map((set) => (
                        <li key={set.id}>
                          <Link
                            to="/training"
                            search={{ area, mode, set: set.id }}
                            preload="intent"
                            preloadDelay={0}
                            className={ROW}
                          >
                            <StudyIcon />
                            <span className="min-w-0 flex-1">
                              <span className="block text-base leading-snug font-bold wrap-anywhere">
                                {set.title}
                              </span>
                              <span className="mt-0.5 block text-sm text-muted-foreground">
                                {set.count}문항 · {set.source_label}
                              </span>
                            </span>
                            <ChevronRight
                              className="size-5 shrink-0 text-faint"
                              aria-hidden="true"
                            />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </>
                ) : (
                  <p
                    role="status"
                    className="rounded-2xl bg-card p-5 text-sm text-muted-foreground"
                  >
                    검색어나 문제 유형을 바꿔 보세요. 일치하는 문제가 없어요.
                  </p>
                )}
              </>
            ) : (
              <EmptyStudy searching={!!keyword} />
            )}
            <Link
              to="/"
              search={{ section: "training" }}
              className="press flex min-h-14 items-center gap-3 rounded-2xl bg-card px-4 py-3 text-15 font-bold [--press:0.985]"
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

function StudyIcon() {
  return (
    <span
      aria-hidden="true"
      className="grid size-11 shrink-0 place-items-center rounded-xl bg-secondary text-primary"
    >
      <BookOpen className="size-5" />
    </span>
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
      <ul className="divide-y border-t px-4">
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

function EmptyStudy({ searching }: { searching: boolean }) {
  return (
    <div className="rounded-2xl bg-card px-5 py-9 text-center">
      <BookOpen className="mx-auto mb-3 size-8 text-faint" aria-hidden="true" />
      <h3 className="font-bold">
        {searching ? "검색 결과가 없어요" : "공개된 학습 자료가 아직 없어요"}
      </h3>
      <p className="mt-1.5 text-sm text-muted-foreground">
        {searching ? "다른 이름으로 찾아보세요." : "문제가 등록되면 여기에 보여요."}
      </p>
    </div>
  );
}
