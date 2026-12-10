import { useEffect, useState } from "react";
import { z } from "zod";
import { quizQuestionSchema } from "@/lib/quiz";
import { QuizPlayer } from "./QuizPlayer";
import { Button } from "./ui/button";
import { useAuth } from "@/lib/auth";

const exams = {
  "2025-regular": "2025 정기 A형",
  "2025-extra": "2025 추가 A형",
  "2024-head": "2024 A형",
};
const pack = z
  .array(
    z.object({
      exam: z.enum(["2025-regular", "2025-extra", "2024-head"]),
      topic: z.string().trim().min(1).max(100),
      questions: z.array(quizQuestionSchema).min(1).max(100),
    }),
  )
  .min(1)
  .max(20)
  .refine((sets) => {
    const ids = sets.flatMap((s) => s.questions.map((q) => q.id));
    return new Set(ids).size === ids.length;
  });
type Sets = z.infer<typeof pack>;

export function PrivateCreditStudy() {
  const { user, ready } = useAuth();
  return ready ? (
    <LocalLibrary key={user?.id ?? "guest"} scope={user?.id ?? "guest"} />
  ) : (
    <p>불러오는 중…</p>
  );
}
function LocalLibrary({ scope }: { scope: string }) {
  const key = "pq-private-credit:" + scope;
  const [sets, setSets] = useState<Sets>([]);
  const [selected, select] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    try {
      const saved = localStorage.getItem(key);
      if (saved) setSets(pack.parse(JSON.parse(saved)));
    } catch {
      setError("저장된 문제집을 읽지 못했어요. 파일을 다시 열어 주세요.");
    }
  }, [key]);
  const active = sets.find((s) => s.questions[0]?.id === selected);
  if (active)
    return (
      <section className="space-y-3">
        <h2 className="font-bold">
          {exams[active.exam]} · {active.topic}
        </h2>
        <QuizPlayer
          key={selected}
          storageKey={key + ":" + selected}
          questions={active.questions}
          onExit={() => select("")}
        />
      </section>
    );
  return (
    <section className="space-y-4 rounded-2xl border bg-card p-4">
      <h2 className="text-lg font-bold">내 신용관리사 문제집</h2>
      <p className="text-sm text-muted-foreground">
        개인 문제집 파일을 열면 이 브라우저에서 풀 수 있어요. 문제와 풀이 기록은 이 기기에 저장돼요.
      </p>
      <label className="block text-sm font-bold">
        문제집 파일 열기
        <input
          type="file"
          accept=".json,application/json"
          className="mt-2 block w-full text-sm"
          onChange={async (e) => {
            const file = e.currentTarget.files?.[0];
            e.currentTarget.value = "";
            if (!file) return;
            try {
              if (file.size > 2_000_000) throw Error();
              const next = pack.parse(JSON.parse(await file.text()));
              setSets(next);
              setError("");
              try {
                localStorage.setItem(key, JSON.stringify(next));
              } catch {
                setError("브라우저 저장 공간이 부족해요. 이번 화면에서는 풀 수 있어요.");
              }
            } catch {
              setError("신용관리사 문제집 JSON 파일을 확인해 주세요.");
            }
          }}
        />
      </label>
      {error && <p role="alert">{error}</p>}
      {sets.map((s) => (
        <Button
          className="w-full justify-start whitespace-normal"
          variant="outline"
          key={s.questions[0]!.id}
          onClick={() => select(s.questions[0]!.id)}
        >
          {exams[s.exam]} · {s.topic} · {s.questions.length}문항
        </Button>
      ))}
    </section>
  );
}
