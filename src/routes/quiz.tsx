import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { BookOpen, ChevronLeft } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { CombinedQuizButton, QuizChapterGroup } from "@/components/QuizLibraryControls";
import linuxManifest from "@/lib/linux-study-sets.json";
import { QuizLibrarySkeleton, QuizPracticeSkeleton } from "@/components/StudySkeletons";
import { QuizSession } from "@/components/QuizSession";
import { Button } from "@/components/ui/button";
import { getCert } from "@/lib/catalog";
import { certificationStudyQuery, isQuizCollection } from "@/lib/quiz";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/quiz")({
  validateSearch: z.object({
    cert: z.string().default("").catch(""),
    set: z.string().default("").catch(""),
  }),
  head: () => pageHead("자격증 학습", "자격증별 문제를 풀고 해설을 확인하세요."),
  component: QuizPage,
});
function QuizPage() {
  const { cert: certId, set: selectedId } = Route.useSearch();
  const navigate = Route.useNavigate();
  const selectSet = (id: string) => {
    void navigate({ search: (previous) => ({ ...previous, set: id }), resetScroll: true });
  };
  const cert = getCert(certId);
  return (
    <main>
      <PageHeader title="자격증 학습" description={cert?.name ?? "공부할 자격증을 선택해 주세요"} />
      <div className="space-y-4 px-4 pb-8 sm:px-5">
        <Link
          to="/training"
          search={{ area: "certification" }}
          className="inline-flex min-h-11 items-center gap-1 text-sm font-bold text-primary"
        >
          <ChevronLeft className="size-4" />
          학습 목록으로
        </Link>
        {cert ? (
          <QuizLibrary
            key={cert.id}
            certId={cert.id}
            selectedId={selectedId}
            onSelect={selectSet}
          />
        ) : (
          <p className="rounded-2xl border p-5">레벨표에서 공부할 자격증을 선택해 주세요.</p>
        )}
        {cert?.id === "credit-manager" && (
          <details className="rounded-xl border bg-card px-4 text-sm">
            <summary className="min-h-11 cursor-pointer py-3 font-bold">
              신용관리사 기출 학습 안내
            </summary>
            <div className="space-y-3 pb-4 leading-relaxed text-muted-foreground">
              <p>
                회차와 과목을 골라 공부하세요. 문제집마다 이어서 풀기, 오답 풀기, 북마크를 이용할 수
                있어요. 문제와 정답은 제공된 시험 자료를 따르며, 해설은 학습을 돕기 위해 별도로
                작성했어요.
              </p>
              <p>
                법령·금액·기간은 출제연도 기준이에요. 최신 시험을 준비할 때는 개정 내용을 함께
                확인해 주세요.
              </p>
              <p>
                문제 속 약칭: 신용정보법은 「신용정보의 이용 및 보호에 관한 법률」, 채권추심법은
                「채권의 공정한 추심에 관한 법률」, 개인채무자보호법은 「개인금융채권의 관리 및
                개인금융채무자의 보호에 관한 법률」을 뜻해요.
              </p>
            </div>
          </details>
        )}
      </div>
    </main>
  );
}
function QuizLibrary({
  certId,
  selectedId,
  onSelect,
}: {
  certId: string;
  selectedId: string;
  onSelect: (id: string) => void;
}) {
  const query = useQuery(certificationStudyQuery(certId));
  const selected = query.data?.find((set) => set.id === selectedId);
  if (selected) return <QuizSession key={selected.id} set={selected} onExit={() => onSelect("")} />;
  if (query.isPending)
    return selectedId ? (
      <QuizPracticeSkeleton label="문제집을 불러오는 중…" />
    ) : (
      <QuizLibrarySkeleton />
    );
  if (query.isError && !query.data)
    return (
      <div role="status">
        <p>문제집을 불러오지 못했어요.</p>
        <Button variant="outline" onClick={() => void query.refetch()}>
          다시 시도
        </Button>
      </div>
    );
  if (!query.data?.length)
    return (
      <section className="rounded-3xl border bg-card px-5 py-10 text-center">
        <BookOpen className="mx-auto mb-4 size-10 text-brand-green-ink" aria-hidden="true" />
        <h2 className="text-xl font-bold">문제를 준비하고 있어요</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          아직 공개된 문제가 없어요.
          <br />
          문제가 등록되면 여기서 풀어볼 수 있어요.
        </p>
        <span className="mt-4 inline-block rounded-full bg-accent px-3 py-1 text-xs font-bold text-accent-foreground">
          준비 중
        </span>
      </section>
    );
  const combined = query.data.filter((set) => isQuizCollection(set.id) && set.count > 0);
  const chapters = query.data.filter((set) => !isQuizCollection(set.id));
  const years = [...new Set(chapters.map((set) => set.exam_year))].sort(
    (a, b) => (b ?? 0) - (a ?? 0),
  );

  const isLinux = certId === "linux-2";
  const concepts = linuxManifest
    .filter((entry) => entry.title.startsWith("개념 ") || entry.kind === "ox")
    .flatMap((entry) => chapters.filter((chapter) => chapter.id === entry.id));

  return (
    <div className="space-y-6">
      {combined.map((set) => (
        <CombinedQuizButton
          key={set.id}
          label={isLinux ? "총문제 풀기" : "기출 전체 풀기"}
          context={
            certId === "realtor" || certId === "appraiser"
              ? set.title.split(" · ", 1)[0]
              : undefined
          }
          set={set}
          onSelect={onSelect}
        />
      ))}
      {isLinux
        ? concepts.length > 0 && (
            <QuizChapterGroup label="개념문제 풀기" sets={concepts} onSelect={onSelect} />
          )
        : years.length > 0 && (
            <section aria-labelledby="quiz-years-heading" className="space-y-2.5">
              <h2 id="quiz-years-heading" className="text-base font-extrabold">
                연도별 문제집
              </h2>
              {years.map((year) => (
                <QuizChapterGroup
                  key={year ?? "undated"}
                  label={year === null ? "기타 문제집" : `${year}년`}
                  sets={chapters.filter((set) => set.exam_year === year)}
                  onSelect={onSelect}
                />
              ))}
            </section>
          )}
    </div>
  );
}
