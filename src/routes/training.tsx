import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CircleCheck,
  Layers,
  ListChecks,
  Search,
  Sparkles,
} from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { QuizSession } from "@/components/QuizSession";
import { Button } from "@/components/ui/button";
import { loadTrainingSets, type QuizSet } from "@/lib/quiz";
import { pageHead } from "@/lib/seo";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/training")({
  head: () => pageHead("통신연수", "OX와 객관식으로 차근차근 공부하는 나의 연수 학습실"),
  component: TrainingPage,
});
type Mode = "all" | "ox" | "multiple_choice";
function TrainingPage() {
  const [mode, setMode] = useState<Mode>("all");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<QuizSet | null>(null);
  const query = useQuery({ queryKey: ["training-sets"], queryFn: loadTrainingSets });
  const matches = (query.data ?? []).filter((item) =>
    `${item.title} ${item.source_label}`
      .toLocaleLowerCase()
      .includes(search.trim().toLocaleLowerCase()),
  );
  return (
    <main>
      <PageHeader title="통신연수" description="조금씩 배우고, 확실하게 기억해요" />
      <div className="space-y-6 px-4 pb-8 sm:px-5">
        {selected ? (
          <>
            <Button
              variant="ghost"
              className="min-h-11 px-0 text-primary"
              onClick={() => setSelected(null)}
            >
              <ArrowLeft aria-hidden="true" />
              연수 목록으로
            </Button>
            <div className="rounded-2xl bg-secondary px-4 py-3 text-sm font-bold text-brand-blue">
              {mode === "ox"
                ? "OX 퀴즈"
                : mode === "multiple_choice"
                  ? "객관식 퀴즈"
                  : "전체 유형 학습"}
            </div>
            <QuizSession
              key={`${selected.id}-${mode}`}
              set={selected}
              mode={mode}
              onExit={() => setSelected(null)}
            />
          </>
        ) : (
          <>
            <section className="relative isolate overflow-hidden rounded-[1.75rem] bg-[#087548] p-5 text-white sm:p-6">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-12 -top-10 -z-10 size-48 rounded-full border-[26px] border-white/10"
              />
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold">
                <Sparkles className="size-3.5" aria-hidden="true" />
                나의 연수 학습실
              </span>
              <h2 className="mt-4 text-[1.65rem] font-extrabold leading-tight tracking-tight">
                오늘도 한 문제,
                <br />한 걸음 더.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-white/85">
                OX로 개념을 확인하고
                <br />
                객관식으로 이해를 다져보세요.
              </p>
              <a
                href="#training-library"
                className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#FFC10E] px-4 text-sm font-extrabold text-[#3f3500] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
              >
                연수 자료 둘러보기
                <ArrowRight className="size-4" aria-hidden="true" />
              </a>
            </section>
            <Link
              to="/quiz"
              search={{ cert: "linux-2" }}
              className="block rounded-2xl border border-primary/20 bg-accent p-5 focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="text-xs font-bold text-brand-green-ink">자격증 학습 바로가기</span>
              <span className="mt-2 block text-lg font-extrabold">리눅스마스터 2급 1차</span>
              <span className="mt-2 block text-sm text-muted-foreground">
                주제별 개념 · OX · 복원 문제를 한곳에서
              </span>
              <span className="mt-3 block text-sm font-bold text-primary">리눅스 학습실 열기</span>
            </Link>
            <section aria-labelledby="mode-heading">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 id="mode-heading" className="text-lg font-extrabold">
                  어떻게 공부할까요?
                </h2>
                <button
                  type="button"
                  onClick={() => setMode("all")}
                  aria-pressed={mode === "all"}
                  className="min-h-11 rounded-lg px-2 text-xs font-bold text-primary focus-visible:ring-2 focus-visible:ring-ring"
                >
                  전체 유형
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3" role="group" aria-label="학습 유형">
                {(
                  [
                    {
                      id: "ox",
                      title: "OX 퀴즈",
                      sub: "맞다, 아니다",
                      desc: "핵심 개념을 가볍게",
                      Icon: CircleCheck,
                    },
                    {
                      id: "multiple_choice",
                      title: "객관식",
                      sub: "보기 중 정답 찾기",
                      desc: "차근차근 실력 확인",
                      Icon: ListChecks,
                    },
                  ] as const
                ).map(({ id, title, sub, desc, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={mode === id}
                    onClick={() => setMode(id)}
                    className={cn(
                      "relative rounded-2xl border-2 p-4 text-left transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                      mode === id
                        ? "border-brand-green bg-accent"
                        : "border-transparent bg-card ring-1 ring-border",
                    )}
                  >
                    <span
                      className={cn(
                        "mb-4 grid size-10 place-items-center rounded-xl",
                        id === "ox"
                          ? "bg-accent text-brand-green-ink"
                          : "bg-secondary text-brand-blue",
                      )}
                    >
                      <Icon className="size-6" aria-hidden="true" />
                    </span>
                    {mode === id ? (
                      <Check
                        className="absolute right-3 top-3 size-4 text-brand-green-ink"
                        aria-hidden="true"
                      />
                    ) : null}
                    <span className="block text-xs text-muted-foreground">{sub}</span>
                    <span className="mt-1 block text-lg font-extrabold">{title}</span>
                    <span className="mt-2 block text-xs text-muted-foreground">{desc}</span>
                  </button>
                ))}
              </div>
              <p className="mt-3 text-xs text-muted-foreground" aria-live="polite">
                {mode === "all"
                  ? "OX와 객관식을 함께 풀어요."
                  : mode === "ox"
                    ? "선택한 자료에서 OX 문제만 풀어요."
                    : "선택한 자료에서 객관식 문제만 풀어요."}
              </p>
            </section>
            <section
              id="training-library"
              aria-labelledby="library-heading"
              className="scroll-mt-5"
            >
              <div className="mb-3 flex items-center justify-between">
                <h2 id="library-heading" className="flex items-center gap-2 text-lg font-extrabold">
                  <Layers className="size-5 text-brand-blue" aria-hidden="true" />
                  연수 자료실
                </h2>
                {query.isSuccess ? (
                  <span className="text-xs font-semibold text-muted-foreground">
                    {query.data.length}개 자료
                  </span>
                ) : null}
              </div>
              <label className="relative mb-4 block">
                <span className="sr-only">연수 자료 검색</span>
                <Search
                  className="pointer-events-none absolute left-3 top-3.5 size-5 text-muted-foreground"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="과정명이나 자료 이름 검색"
                  className="h-12 w-full rounded-xl border bg-card pl-10 pr-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </label>
              {query.isPending ? (
                <p role="status" className="rounded-2xl border bg-card p-6 text-sm">
                  연수 자료를 불러오는 중…
                </p>
              ) : query.isError ? (
                <div role="status" className="rounded-2xl border bg-card p-5">
                  <p className="text-sm">자료를 불러오지 못했어요.</p>
                  <Button className="mt-3" variant="outline" onClick={() => void query.refetch()}>
                    다시 불러오기
                  </Button>
                </div>
              ) : matches.length ? (
                <ul className="space-y-3">
                  {matches.map((set) => (
                    <li key={set.id}>
                      <button
                        type="button"
                        onClick={() => setSelected(set)}
                        className="flex w-full items-center gap-3 rounded-2xl border bg-card p-4 text-left focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-secondary text-brand-blue">
                          <BookOpen className="size-5" aria-hidden="true" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block font-bold break-words">{set.title}</span>
                          <span className="mt-1 block text-xs text-muted-foreground">
                            {set.source_label}
                          </span>
                          <span className="mt-3 block text-sm font-bold text-brand-green-ink">
                            학습 시작
                          </span>
                        </span>
                        <ArrowRight
                          className="size-4 shrink-0 text-muted-foreground"
                          aria-hidden="true"
                        />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="rounded-2xl border border-dashed bg-card px-5 py-8 text-center">
                  <BookOpen
                    className="mx-auto mb-3 size-8 text-brand-green-ink"
                    aria-hidden="true"
                  />
                  <h3 className="font-bold">
                    {search.trim() ? "검색 결과가 없어요" : "첫 연수 자료를 준비하고 있어요"}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {search.trim()
                      ? "다른 과정명으로 찾아보세요."
                      : "자료가 등록되면 여기서 선택하고\nOX·객관식으로 바로 공부할 수 있어요."}
                  </p>
                  {search.trim() ? (
                    <Button variant="ghost" className="mt-3" onClick={() => setSearch("")}>
                      검색 초기화
                    </Button>
                  ) : (
                    <span className="mt-4 inline-block rounded-full bg-muted px-3 py-1 text-xs font-semibold text-muted-foreground">
                      자료 준비 중
                    </span>
                  )}
                </div>
              )}
            </section>
            <section className="rounded-2xl bg-secondary/60 p-4" aria-label="학습 방법">
              <h2 className="text-sm font-bold text-brand-blue">이렇게 공부해 보세요</h2>
              <ol className="mt-3 space-y-3">
                {[
                  "OX로 개념 확인하기",
                  "객관식으로 정답 골라보기",
                  "해설을 읽고 틀린 문제 다시 풀기",
                ].map((label, i) => (
                  <li key={label} className="flex items-center gap-2.5 text-sm">
                    <span className="grid size-6 shrink-0 place-items-center rounded-full bg-card text-xs font-bold text-brand-blue">
                      {i + 1}
                    </span>
                    {label}
                  </li>
                ))}
              </ol>
            </section>
          </>
        )}
      </div>
    </main>
  );
}
