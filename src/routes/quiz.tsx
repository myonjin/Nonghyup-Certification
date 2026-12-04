import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { z } from "zod";
import { BookOpen, ChevronLeft } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { QuizPlayer } from "@/components/QuizPlayer";
import { Button } from "@/components/ui/button";
import { getCert } from "@/lib/catalog";
import { loadQuizSets, loadQuizQuestions, type QuizSet } from "@/lib/quiz";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/quiz")({
  validateSearch: z.object({ cert: z.string().default("").catch("") }),
  head: () => pageHead("자격증 퀴즈", "자격증별 문제를 풀고 해설을 확인하세요."),
  component: QuizPage,
});
function QuizPage() {
  const { cert: certId } = Route.useSearch();
  const cert = getCert(certId);
  return (
    <main>
      <PageHeader title="자격증 퀴즈" description={cert?.name ?? "공부할 자격증을 선택해 주세요"} />
      <div className="space-y-4 px-4 pb-8 sm:px-5">
        <Link
          to="/levels"
          search={{ q: cert?.name ?? "" }}
          className="inline-flex min-h-11 items-center gap-1 text-sm font-bold text-primary"
        >
          <ChevronLeft className="size-4" />
          레벨표로
        </Link>
        {cert ? (
          <QuizLibrary key={cert.id} certId={cert.id} />
        ) : (
          <p className="rounded-2xl border p-5">레벨표에서 공부할 자격증을 선택해 주세요.</p>
        )}
      </div>
    </main>
  );
}
function QuizLibrary({ certId }: { certId: string }) {
  const [selected, setSelected] = useState<QuizSet | null>(null);
  const query = useQuery({ queryKey: ["quiz-sets", certId], queryFn: () => loadQuizSets(certId) });
  if (selected) return <QuizSession set={selected} onExit={() => setSelected(null)} />;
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
              onClick={() => setSelected(set)}
            >
              <span className="block font-bold">{set.title}</span>
              <span className="mt-1 block text-xs text-muted-foreground">
                {set.exam_year ? `${set.exam_year}년 · ` : ""}
                {set.source_label}
              </span>
              <span className="mt-3 block text-sm font-bold text-primary">문제 풀기 →</span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
function QuizSession({ set, onExit }: { set: QuizSet; onExit: () => void }) {
  const query = useQuery({
    queryKey: ["quiz-questions", set.id],
    queryFn: () => loadQuizQuestions(set.id),
  });
  return (
    <>
      <p className="text-sm font-semibold">{set.title}</p>
      <p className="text-xs text-muted-foreground">출처: {set.source_label}</p>
      {query.isPending ? (
        <p role="status">문제를 불러오는 중…</p>
      ) : query.isError ? (
        <div role="status">
          <p>문제를 불러오지 못했어요.</p>
          <Button onClick={() => void query.refetch()}>다시 시도</Button>
          <Button variant="ghost" onClick={onExit}>
            목록으로
          </Button>
        </div>
      ) : !query.data.length ? (
        <div>
          <p>문제를 준비하고 있어요.</p>
          <Button variant="ghost" onClick={onExit}>
            목록으로
          </Button>
        </div>
      ) : (
        <QuizPlayer key={set.id} questions={query.data} onExit={onExit} />
      )}
    </>
  );
}
