import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { z } from "zod";
import { BookOpen, Search } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { StudyCoursesSkeleton } from "@/components/StudySkeletons";
import { QuizSession } from "@/components/QuizSession";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { studyIssuers } from "@/lib/study-issuers";
import { availableStudyQuery } from "@/lib/quiz";
import { getCert } from "@/lib/catalog";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/training")({
  validateSearch: z.object({
    area: z.enum(["certification", "training"]).default("certification").catch("certification"),
    set: z.string().default("").catch(""),
    mode: z.enum(["all", "ox", "multiple_choice"]).default("all").catch("all"),
  }),
  loader: ({ context }) => {
    if (typeof window !== "undefined") void context.queryClient.prefetchQuery(availableStudyQuery);
  },
  head: () => pageHead("학습", "준비된 자격증·통신연수 문제를 한곳에서 공부하세요."),
  component: StudyPage,
});
function StudyPage() {
  const { area, set: selectedId, mode } = Route.useSearch();
  const navigate = Route.useNavigate();
  const query = useQuery(availableStudyQuery);
  const [search, setSearch] = useState("");
  const selectSet = (id: string) => {
    void navigate({ search: (previous) => ({ ...previous, set: id }), resetScroll: true });
  };
  const setMode = (value: "all" | "ox" | "multiple_choice") => {
    void navigate({
      search: (previous) => ({ ...previous, mode: value }),
      replace: true,
      resetScroll: false,
    });
  };
  const sets = query.data ?? [];
  const selected =
    area === "training"
      ? sets.find((set) => set.area === "training" && set.id === selectedId)
      : undefined;
  const certIds = [
    ...new Set(
      sets
        .filter((s) => s.area === "certification" && s.cert_id && getCert(s.cert_id))
        .map((s) => s.cert_id!),
    ),
  ];
  const certs = certIds.filter((id) =>
    getCert(id)!.name.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()),
  );
  const training = sets.filter(
    (s) =>
      s.area === "training" &&
      s.title.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()),
  );
  return (
    <main>
      <PageHeader title="학습" description="지금 공부할 수 있는 문제를 한곳에서" />
      <div className="space-y-5 px-4 pb-8 sm:px-5">
        <section className="rounded-3xl bg-[#087548] p-5 text-white">
          <p className="text-sm font-semibold text-white/85">승진 준비 학습실</p>
          <h2 className="mt-2 text-2xl font-extrabold">
            자격증도, 통신연수도
            <br />
            하나씩 차근차근
          </h2>
          <p className="mt-3 text-sm text-white/90">문제가 등록된 과정만 보여드려요.</p>
        </section>
        <Tabs
          value={area}
          onValueChange={(value) => {
            setSearch("");
            void navigate({
              search: { area: value as "certification" | "training", set: "", mode },
              replace: true,
            });
          }}
        >
          <TabsList className="grid h-12 w-full grid-cols-2">
            <TabsTrigger value="certification">자격증</TabsTrigger>
            <TabsTrigger value="training">통신연수</TabsTrigger>
          </TabsList>
          {selected ? (
            <div className="mt-5 space-y-4">
              <Button variant="ghost" onClick={() => selectSet("")}>
                자료 목록으로
              </Button>
              <QuizSession
                key={selected.id + mode}
                set={selected}
                mode={mode}
                onExit={() => selectSet("")}
              />
            </div>
          ) : (
            <>
              <label className="relative my-4 block">
                <span className="sr-only">학습 자료 검색</span>
                <Search
                  className="absolute left-3 top-3.5 size-5 text-muted-foreground"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={
                    area === "certification" ? "공부할 자격증 검색" : "연수 자료 이름 검색"
                  }
                  className="h-12 w-full rounded-xl border bg-card pl-10 pr-3 text-base focus-visible:outline-2 focus-visible:outline-ring"
                />
              </label>
              {query.isPending ? (
                <StudyCoursesSkeleton />
              ) : query.isError && !query.data ? (
                <div role="status">
                  <p>자료를 불러오지 못했어요.</p>
                  <Button onClick={() => void query.refetch()}>다시 시도</Button>
                </div>
              ) : (
                <>
                  <TabsContent value="certification" className="space-y-3">
                    {certs.length ? (
                      certs.map((id) => {
                        const count = sets
                          .filter((s) => s.area === "certification" && s.cert_id === id)
                          .reduce((sum, s) => sum + (s.quiz_questions[0]?.count ?? 0), 0);
                        return (
                          <Link
                            key={id}
                            to="/quiz"
                            search={{ cert: id }}
                            className="block rounded-2xl border bg-card p-5 focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            <BookOpen className="mb-3 size-6 text-primary" aria-hidden="true" />
                            <h3 className="text-lg font-bold">
                              {getCert(id)!.name}
                              {id === "linux-2" ? " · 1차" : ""}
                            </h3>
                            <p className="mt-2 text-sm text-muted-foreground">
                              {count}문항 · 해설과 오답 재도전
                            </p>
                            <span className="mt-3 block text-sm font-bold text-primary">
                              공부하기
                            </span>
                          </Link>
                        );
                      })
                    ) : (
                      <EmptyStudy search={search} />
                    )}
                  </TabsContent>
                  <TabsContent value="training" className="space-y-3">
                    {training.length ? (
                      <>
                        <div role="group" aria-label="학습 유형" className="flex gap-2">
                          {(
                            [
                              ["all", "전체 유형"],
                              ["ox", "OX"],
                              ["multiple_choice", "객관식"],
                            ] as const
                          ).map(([value, label]) => (
                            <Button
                              key={value}
                              variant={mode === value ? "default" : "outline"}
                              aria-pressed={mode === value}
                              onClick={() => setMode(value)}
                            >
                              {label}
                            </Button>
                          ))}
                        </div>
                        {training.map((set) => (
                          <button
                            key={set.id}
                            type="button"
                            onClick={() => selectSet(set.id)}
                            className="block w-full rounded-2xl border bg-card p-5 text-left focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            <span className="block font-bold">{set.title}</span>
                            <span className="mt-2 block text-sm text-muted-foreground">
                              {set.quiz_questions[0]?.count}문항 · {set.source_label}
                            </span>
                            <span className="mt-3 block text-sm font-bold text-primary">
                              학습 관리
                            </span>
                          </button>
                        ))}
                      </>
                    ) : (
                      <EmptyStudy search={search} />
                    )}
                    <Button asChild variant="outline" className="w-full">
                      <Link to="/" search={{ section: "training" }}>
                        내 통신연수 통과 기록 보기
                      </Link>
                    </Button>
                  </TabsContent>
                </>
              )}
            </>
          )}
          {area === "certification" && (
            <details className="mt-4 rounded-2xl border bg-card px-4">
              <summary className="cursor-pointer py-3 font-semibold">시험기관 공식 안내</summary>
              <ul className="divide-y">
                {studyIssuers.map(({ id, issuer, url, note, syllabus, application }) => (
                  <li key={id} className="py-3">
                    <a
                      href={url}
                      className="block text-sm text-primary underline underline-offset-4"
                    >
                      {getCert(id)!.name} · {issuer}
                    </a>
                    {note && <p className="mt-1 text-xs text-muted-foreground">{note}</p>}
                    {application && (
                      <div className="mt-2">
                        <a
                          href={application.url}
                          className="block text-sm text-primary underline underline-offset-4"
                        >
                          {application.label}
                        </a>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {application.note}
                          {application.links.map((link) => (
                            <span key={link.url}>
                              {" · "}
                              <a href={link.url} className="underline underline-offset-4">
                                {link.label}
                              </a>
                            </span>
                          ))}
                        </p>
                      </div>
                    )}
                    {syllabus && (
                      <div className="mt-2">
                        <a
                          href={syllabus.url}
                          className="block text-sm text-primary underline underline-offset-4"
                        >
                          {syllabus.label}
                        </a>
                        {syllabus.note && (
                          <p className="mt-1 text-xs text-muted-foreground">{syllabus.note}</p>
                        )}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </Tabs>
      </div>
    </main>
  );
}
function EmptyStudy({ search }: { search: string }) {
  return (
    <div className="rounded-2xl border border-dashed p-7 text-center">
      <BookOpen className="mx-auto mb-3 size-8 text-primary" aria-hidden="true" />
      <h3 className="font-bold">
        {search.trim() ? "검색 결과가 없어요" : "공개된 학습 자료가 아직 없어요"}
      </h3>
      <p className="mt-2 text-sm text-muted-foreground">
        {search.trim() ? "다른 이름으로 찾아보세요." : "문제가 등록되면 여기에 표시됩니다."}
      </p>
    </div>
  );
}
