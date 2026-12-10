import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, CheckCircle2, Search } from "lucide-react";
import { QuizSession } from "./QuizSession";
import { Button } from "./ui/button";
import { isQuizCollection, loadQuizSets } from "@/lib/quiz";
import manifest from "@/lib/linux-study-sets.json";

export function LinuxStudyLibrary({
  selectedId,
  onSelect,
}: {
  selectedId: string;
  onSelect: (id: string) => void;
}) {
  const [mode, setMode] = useState("all");
  const [search, setSearch] = useState("");
  const query = useQuery({
    queryKey: ["quiz-sets", "linux-2"],
    queryFn: () => loadQuizSets("linux-2"),
  });
  const sets = [...(query.data ?? [])].sort((a, b) => {
    const index = (id: string) => {
      if (isQuizCollection(id)) return -1;
      const i = manifest.findIndex((m) => m.id === id);
      return i < 0 ? manifest.length : i;
    };
    return index(a.id) - index(b.id);
  });
  const filtered = sets.filter((s) => {
    const kind = isQuizCollection(s.id)
      ? "multiple_choice"
      : manifest.find((m) => m.id === s.id)?.kind;
    return (
      (mode === "all" || kind === mode) &&
      s.title.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase())
    );
  });
  const selected = sets.find((set) => set.id === selectedId);
  if (selected)
    return (
      <div className="space-y-4">
        <Button variant="ghost" onClick={() => onSelect("")}>
          학습실로 돌아가기
        </Button>
        <QuizSession key={selected.id} set={selected} onExit={() => onSelect("")} />
      </div>
    );
  return (
    <div className="space-y-6">
      <section className="rounded-3xl bg-[#087548] p-5 text-white">
        <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-bold">
          리눅스마스터 2급 · 1차 학습실
        </span>
        <h2 className="mt-4 text-2xl font-extrabold">
          명령어부터 차근차근,
          <br />
          문제로 익히는 리눅스
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-white/90">
          개념을 먼저 익히고, OX로 확인한 뒤<br />
          복원 문제에 도전해 보세요.
        </p>
        <div className="mt-5 flex flex-wrap gap-2 text-xs font-bold">
          <span className="rounded-lg bg-white/15 px-3 py-2">주제별 개념</span>
          <span className="rounded-lg bg-white/15 px-3 py-2">OX 확인</span>
          <span className="rounded-lg bg-white/15 px-3 py-2">복원 A·B·C</span>
        </div>
      </section>
      <section className="rounded-2xl bg-secondary p-4 text-sm leading-relaxed">
        <h2 className="flex items-center gap-2 font-bold text-brand-blue">
          <CheckCircle2 className="size-4" />이 순서로 공부해 보세요
        </h2>
        <p className="mt-2">
          처음이라면 개념 1~6을 하루 한 주제씩 풀어보세요. OX로 헷갈리는 개념을 확인하고, 복원
          세트의 해설과 확인사항까지 읽으면 좋아요.
        </p>
      </section>
      <section aria-labelledby="linux-library-heading" className="space-y-3">
        <h2 id="linux-library-heading" className="text-lg font-extrabold">
          내가 고르는 문제집
        </h2>
        <div className="flex gap-2" role="group" aria-label="문제 유형">
          {[
            ["all", "전체"],
            ["multiple_choice", "객관식"],
            ["ox", "OX"],
          ].map(([value, label]) => (
            <Button
              key={value}
              variant={mode === value ? "default" : "outline"}
              aria-pressed={mode === value}
              onClick={() => setMode(value!)}
            >
              {label}
            </Button>
          ))}
        </div>
        <label className="relative block">
          <span className="sr-only">리눅스 문제집 검색</span>
          <Search
            className="absolute left-3 top-3.5 size-5 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="셸, 파일, 복원 A 등 검색"
            className="h-12 w-full rounded-xl border bg-card pl-10 pr-3 text-base focus-visible:outline-2 focus-visible:outline-ring"
          />
        </label>
        {query.isPending ? (
          <p role="status">문제집을 불러오는 중…</p>
        ) : query.isError ? (
          <div role="status">
            <p>문제집을 불러오지 못했어요.</p>
            <Button variant="outline" onClick={() => void query.refetch()}>
              다시 시도
            </Button>
          </div>
        ) : filtered.length ? (
          <ul className="space-y-3">
            {filtered.map((set) => (
              <li key={set.id}>
                <button
                  type="button"
                  onClick={() => {
                    onSelect(set.id);
                    window.scrollTo({ top: 0, behavior: "instant" });
                  }}
                  className="flex w-full items-start gap-3 rounded-2xl border bg-card p-4 text-left focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <BookOpen
                    className="mt-1 size-5 shrink-0 text-brand-green-ink"
                    aria-hidden="true"
                  />
                  <span className="min-w-0">
                    <span className="block font-bold">{set.title}</span>
                    <span className="mt-2 block text-xs leading-relaxed text-muted-foreground">
                      {set.source_label}
                    </span>
                    <span className="mt-3 block text-sm font-bold text-primary">학습 관리</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p role="status" className="rounded-2xl border p-5">
            {sets.length
              ? "조건에 맞는 문제집이 없어요. 검색어나 유형을 바꿔보세요."
              : "학습 자료를 준비하고 있어요."}
          </p>
        )}
      </section>
      <aside className="rounded-2xl border bg-card p-4 text-xs leading-relaxed text-muted-foreground">
        <p className="font-bold text-foreground">자료와 채점 기준</p>
        <p className="mt-2">
          기존 리눅스 스터디의 복원 127문항·창작 개념 60문항을 옮겼고, OX 20문항을 새로 작성했어요.
          복원 문제는 제공 PDF 정답표로 채점하며 구형 환경·보기 오류에 관한 확인사항을 해설에
          보존했습니다. 공식 최신 기출이나 합격 판정을 제공하는 모의시험은 아니에요.
        </p>
        <p className="mt-2">
          로그인하면 진도·오답·북마크가 계정에 저장돼 휴대폰과 PC에서 이어서 공부할 수 있어요.
          비회원 기록은 현재 브라우저에만 남아요. 다른 기기로 이동하기 전 ‘계정에 저장됨’을 확인해
          주세요.
        </p>
      </aside>
    </div>
  );
}
