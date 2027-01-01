import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, stripSearchParams, useRouter } from "@tanstack/react-router";
import { BookOpen, ChevronDown } from "lucide-react";
import { z } from "zod";
import { BackLink } from "@/components/BackLink";
import { PageHeader } from "@/components/PageHeader";
import { CombinedQuizLink, QuizChapterGroup } from "@/components/QuizLibraryControls";
import { LinuxFirstGuide } from "@/components/LinuxFirstGuide";
import { QuizSession } from "@/components/QuizSession";
import { QuizLibraryBones, QuizPracticeBones, QuizSkeleton } from "@/components/Skeletons";
import { Button } from "@/components/ui/button";
import { leaveTo } from "@/lib/app-history";
import { getCert } from "@/lib/catalog";
import linuxManifest from "@/lib/linux-study-sets.json";
import {
  availableStudyQuery,
  certificationStudyQuery,
  isQuizCollection,
  type CountedQuizSet,
} from "@/lib/quiz";
import { pageHead } from "@/lib/seo";
import { sharedHtml } from "@/lib/shared-html";
import { prefetchStudySession } from "@/lib/study-prefetch";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/quiz")({
  validateSearch: z.object({
    cert: z.string().default("").catch(""),
    set: z.string().default("").catch(""),
    // 문제를 푸는 중. 주소에 있어야 휴대폰의 뒤로 가기가 문제집 목록이 아니라 학습 현황으로 돌아온다.
    play: z.boolean().default(false).catch(false),
  }),
  search: { middlewares: [stripSearchParams({ cert: "", set: "", play: false })] },
  headers: sharedHtml,
  loaderDeps: ({ search }) => ({ set: search.set }),
  loader: ({ context, deps, cause }) => {
    if (typeof window === "undefined" || cause === "stay") return;
    void context.queryClient.prefetchQuery(availableStudyQuery);
    if (deps.set) prefetchStudySession(context.queryClient, deps.set, "all");
  },
  head: () => pageHead("자격증 학습", "자격증별 문제를 풀고 해설을 확인하세요."),
  pendingComponent: QuizSkeleton,
  component: QuizPage,
});

function QuizPage() {
  const { cert: certId, set: setId, play } = Route.useSearch();
  const router = useRouter();
  const cert = getCert(certId);
  const query = useQuery({ ...certificationStudyQuery(certId), enabled: !!cert });
  const selected = query.data?.find((set) => set.id === setId);

  if (cert && selected) {
    const list = { to: "/quiz", search: { cert: cert.id } } as const;
    const dashboard = { to: "/quiz", search: { cert: cert.id, set: selected.id } } as const;
    return (
      <main>
        {play ? null : (
          <PageHeader
            title={cert.name}
            description={selected.title}
            back={<BackLink {...list} replace label="문제집 목록으로" />}
          />
        )}
        <div className={cn("px-4", play && "pc:pt-4")}>
          <QuizSession
            key={selected.id}
            set={selected}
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

  // 리눅스마스터에는 기출이 아닌 문제가 섞여 있다.
  const description = certId === "linux-2" ? "문제와 해설로 공부해요" : "기출과 해설로 공부해요";

  return (
    <main>
      <PageHeader
        title={cert?.name ?? "자격증 학습"}
        description={cert ? description : undefined}
        back={
          <BackLink
            to="/training"
            search={{ area: "certification" }}
            replace
            label="학습 목록으로"
          />
        }
      />
      <div className="space-y-6 px-4">
        {!cert ? (
          <section className="rounded-2xl bg-card p-5 pc:flex pc:items-center pc:justify-between pc:gap-6">
            <p className="text-15 text-muted-foreground">공부할 자격증을 먼저 골라 주세요.</p>
            <Button asChild size="touch" className="mt-4 w-full pc:mt-0 pc:w-auto">
              <Link to="/training">공부할 자격증 보기</Link>
            </Button>
          </section>
        ) : query.isPending ? (
          setId ? (
            <QuizPracticeBones label="문제집" />
          ) : (
            <QuizLibraryBones />
          )
        ) : query.isError && !query.data ? (
          <section role="status" className="rounded-2xl bg-card p-5">
            <p className="text-15">문제집을 불러오지 못했어요.</p>
            <Button
              variant="outline"
              className="mt-3"
              pending={query.isFetching}
              onClick={() => void query.refetch()}
            >
              다시 시도
            </Button>
          </section>
        ) : (
          <QuizLibrary certId={cert.id} sets={query.data ?? []} />
        )}
        {cert?.id === "credit-manager" ? <CreditManagerNote /> : null}
      </div>
    </main>
  );
}

function QuizLibrary({ certId, sets }: { certId: string; sets: CountedQuizSet[] }) {
  if (!sets.length)
    return (
      <section className="rounded-2xl bg-card px-5 py-10 text-center">
        <BookOpen className="mx-auto mb-3 size-8 text-faint" aria-hidden="true" />
        <h2 className="text-lg font-extrabold tracking-tight">문제를 준비하고 있어요</h2>
        <p className="mt-1.5 text-sm text-muted-foreground">
          문제가 등록되면 여기서 풀어볼 수 있어요.
        </p>
      </section>
    );
  if (certId === "linux-2") return <LinuxLibrary certId={certId} sets={sets} />;
  const combined = sets.filter((set) => isQuizCollection(set.id) && set.count > 0);
  const chapters = sets.filter((set) => !isQuizCollection(set.id));
  const years = [...new Set(chapters.map((set) => set.exam_year))].sort(
    (a, b) => (b ?? 0) - (a ?? 0),
  );

  return (
    <div className="fade-in space-y-6">
      {combined.length ? (
        <div className="space-y-2.5 pc:grid pc:grid-cols-2 pc:gap-3 pc:space-y-0 pc:*:only:col-span-2">
          {combined.map((set) => (
            <CombinedQuizLink
              key={set.id}
              certId={certId}
              label="기출 전체 풀기"
              context={
                certId === "realtor" || certId === "appraiser"
                  ? set.title.split(" · ", 1)[0]
                  : undefined
              }
              set={set}
            />
          ))}
        </div>
      ) : null}
      {years.length > 0 && (
        <section
          aria-labelledby="quiz-years-heading"
          className="space-y-2.5 pc:grid pc:grid-cols-2 pc:items-start pc:gap-3 pc:space-y-0"
        >
          <h2
            id="quiz-years-heading"
            className="px-1 text-lg font-extrabold tracking-tight pc:col-span-2"
          >
            연도별 문제집
          </h2>
          {years.map((year) => (
            <QuizChapterGroup
              key={year ?? "undated"}
              certId={certId}
              label={year === null ? "기타 문제집" : `${year}년`}
              sets={chapters.filter((set) => set.exam_year === year)}
              open={years.length === 1}
            />
          ))}
        </section>
      )}
    </div>
  );
}

/** 1차와 2차를 따로 치르는 시험이라 문제집도 나눈다. 제목이 "2차 "로 시작하면 2차 문제집이다. */
function LinuxLibrary({ certId, sets }: { certId: string; sets: CountedQuizSet[] }) {
  const isSecond = ({ title }: CountedQuizSet) => title.startsWith("2차 ");
  const stages = [
    {
      name: "1차 시험",
      guide: true,
      bundle: sets.find((set) => isQuizCollection(set.id) && !isSecond(set)),
      label: "개념문제 풀기",
      chapters: linuxManifest
        .filter((entry) => entry.title.startsWith("개념 ") || entry.kind === "ox")
        .flatMap((entry) => sets.filter((set) => set.id === entry.id)),
    },
    {
      name: "2차 시험",
      bundle: sets.find((set) => isQuizCollection(set.id) && isSecond(set)),
      label: "회차별 문제 풀기",
      chapters: sets
        .filter((set) => !isQuizCollection(set.id) && isSecond(set))
        .map((set) => ({ ...set, title: set.title.replace(/^2차 /, "") })),
    },
  ].filter(({ bundle, chapters }) => bundle || chapters.length > 0);

  return (
    <div
      className={cn(
        "fade-in space-y-8",
        stages.length > 1 && "pc:grid pc:grid-cols-2 pc:items-start pc:gap-6 pc:space-y-0",
      )}
    >
      {stages.map(({ name, bundle, label, chapters, guide }) => (
        <section key={name} aria-label={name} className="space-y-2.5">
          <div className="px-1">
            <h2 className="text-lg font-extrabold tracking-tight">{name}</h2>
            {bundle ? (
              <p className="mt-0.5 text-sm text-muted-foreground">{bundle.source_label}</p>
            ) : null}
          </div>
          {bundle ? <CombinedQuizLink certId={certId} label="총문제 풀기" set={bundle} /> : null}
          {guide && <LinuxFirstGuide />}
          {chapters.length > 0 ? (
            <QuizChapterGroup
              certId={certId}
              label={label}
              sets={chapters}
              open={stages.length === 1}
            />
          ) : null}
        </section>
      ))}
    </div>
  );
}

function CreditManagerNote() {
  return (
    <details className="group rounded-2xl bg-card">
      <summary className="press-row flex min-h-14 list-none items-center justify-between gap-2 rounded-2xl px-4 py-3 text-15 font-bold [&::-webkit-details-marker]:hidden">
        신용관리사 기출 학습 안내
        <ChevronDown
          className="size-5 shrink-0 text-faint group-open:rotate-180 motion-safe:transition-transform"
          aria-hidden="true"
        />
      </summary>
      <div className="space-y-3 border-t px-4 py-4 text-sm leading-relaxed text-muted-foreground">
        <p>
          회차와 과목을 골라 공부하세요. 문제집마다 이어서 풀기, 오답 풀기, 북마크를 이용할 수
          있어요. 문제와 정답은 제공된 시험 자료를 따르며, 해설은 학습을 돕기 위해 별도로
          작성했어요.
        </p>
        <p>
          법령·금액·기간은 출제연도 기준이에요. 최신 시험을 준비할 때는 개정 내용을 함께 확인해
          주세요.
        </p>
        <p>
          문제 속 약칭: 신용정보법은 「신용정보의 이용 및 보호에 관한 법률」, 채권추심법은 「채권의
          공정한 추심에 관한 법률」, 개인채무자보호법은 「개인금융채권의 관리 및 개인금융채무자의
          보호에 관한 법률」을 뜻해요.
        </p>
      </div>
    </details>
  );
}
