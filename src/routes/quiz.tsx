import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { ArrowRight, BookOpen, ChevronDown, ChevronLeft, Play } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { LinuxStudyLibrary } from "@/components/LinuxStudyLibrary";
import { QuizSession } from "@/components/QuizSession";
import { Button } from "@/components/ui/button";
import { getCert } from "@/lib/catalog";
import { isQuizCollection, loadQuizSets, type CountedQuizSet } from "@/lib/quiz";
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
        {cert?.id === "linux-2" ? (
          <LinuxStudyLibrary selectedId={selectedId} onSelect={selectSet} />
        ) : cert ? (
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
  const query = useQuery({ queryKey: ["quiz-sets", certId], queryFn: () => loadQuizSets(certId) });
  const selected = query.data?.find((set) => set.id === selectedId);
  if (selected) return <QuizSession key={selected.id} set={selected} onExit={() => onSelect("")} />;
  if (query.isPending) return <p role="status">문제집을 불러오는 중…</p>;
  if (query.isError)
    return (
      <div role="status">
        <p>문제집을 불러오지 못했어요.</p>
        <Button variant="outline" onClick={() => void query.refetch()}>
          다시 시도
        </Button>
      </div>
    );
  if (!query.data.length)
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

  return (
    <div className="space-y-6">
      {combined.map((set) => (
        <Button
          key={set.id}
          onClick={() => onSelect(set.id)}
          className="h-auto min-h-20 w-full justify-start gap-4 rounded-xl px-4 py-4 text-left"
        >
          <Play className="size-5 shrink-0" aria-hidden="true" />
          <span className="min-w-0 flex-1">
            <span className="block text-base font-extrabold">기출 전체 풀기</span>
            <span className="block text-sm text-primary-foreground/90">
              총 {set.count.toLocaleString("ko-KR")}문항
            </span>
          </span>
          <ArrowRight className="size-5 shrink-0" aria-hidden="true" />
        </Button>
      ))}
      {years.length > 0 && (
        <section aria-labelledby="quiz-years-heading" className="space-y-2.5">
          <h2 id="quiz-years-heading" className="text-base font-extrabold">
            연도별 문제집
          </h2>
          {years.map((year) => {
            const sets = chapters.filter((set) => set.exam_year === year);
            const count = sets.reduce((total, set) => total + set.count, 0);
            return (
              <details key={year ?? "undated"} className="group rounded-xl border bg-card">
                <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 rounded-xl px-4 py-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
                  <span className="flex-1 text-base font-extrabold">
                    {year === null ? "기타 문제집" : `${year}년`}
                  </span>
                  <span className="text-sm tabular-nums text-muted-foreground">
                    {count.toLocaleString("ko-KR")}문항
                  </span>
                  <ChevronDown
                    className="size-5 text-muted-foreground group-open:rotate-180 motion-safe:transition-transform"
                    aria-hidden="true"
                  />
                </summary>
                <ul className="divide-y border-t px-4">
                  {sets.map((set) => (
                    <QuizChapterRow key={set.id} set={set} onSelect={onSelect} />
                  ))}
                </ul>
              </details>
            );
          })}
        </section>
      )}
    </div>
  );
}

function QuizChapterRow({
  set,
  onSelect,
}: {
  set: CountedQuizSet;
  onSelect: (id: string) => void;
}) {
  const title = set.title.replace(/^\d{4}(?:년)?\s+/, "").replace(/\s+·\s+\d+문항$/, "");
  return (
    <li>
      <button
        type="button"
        onClick={() => onSelect(set.id)}
        className="flex min-h-12 w-full items-center gap-2 rounded-md py-2.5 text-left text-sm hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <span className="flex-1 font-semibold">{title}</span>
        <span className="shrink-0 tabular-nums text-muted-foreground">{set.count}문항</span>
        <ArrowRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      </button>
    </li>
  );
}
