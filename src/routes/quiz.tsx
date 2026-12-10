import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { BookOpen, ChevronLeft } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { LinuxStudyLibrary } from "@/components/LinuxStudyLibrary";
import { PrivateCreditStudy } from "@/components/PrivateCreditStudy";
import { QuizSession } from "@/components/QuizSession";
import { Button } from "@/components/ui/button";
import { getCert } from "@/lib/catalog";
import { loadQuizSets } from "@/lib/quiz";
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
        {cert?.id === "credit-manager" && (
          <details className="rounded-2xl border bg-card p-4 text-sm">
            <summary className="cursor-pointer font-bold">신용관리사 기출 학습 안내</summary>
            <div className="mt-3 space-y-3 leading-relaxed text-muted-foreground">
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
        {cert?.id === "linux-2" ? (
          <LinuxStudyLibrary selectedId={selectedId} onSelect={selectSet} />
        ) : cert?.id === "credit-manager" && !selectedId ? (
          <PrivateCreditStudy />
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
  return (
    <>
      <p className="text-sm text-muted-foreground">
        공부할 문제집을 선택하세요. 한 번에 최대 100문제를 풀어요.
      </p>
      <ul className="space-y-3">
        {query.data.map((set) => (
          <li key={set.id}>
            <button
              type="button"
              className="w-full rounded-2xl border bg-card p-4 text-left focus-visible:ring-2 focus-visible:ring-ring"
              onClick={() => onSelect(set.id)}
            >
              <span className="block font-bold">{set.title}</span>
              <span className="mt-1 block text-xs text-muted-foreground">
                {set.exam_year ? `${set.exam_year}년 · ` : ""}
                {set.source_label}
              </span>
              <span className="mt-3 block text-sm font-bold text-primary">학습 관리</span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
