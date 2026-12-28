import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Trophy } from "lucide-react";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "./ui/dialog";
import { useAuth } from "@/lib/auth";
import { getSupabase } from "@/lib/supabase";
import { leaderboardLabel } from "@/lib/leaderboard-name";
import { formatPoints } from "@/lib/level";

type Entry = {
  rank: number;
  alias: string;
  masked_name?: string | null;
  points: number;
  is_me: boolean;
};
type Board = { entries: Entry[]; total: number; mine: Entry | null };
export function LeaderboardDialog() {
  const { user, ready } = useAuth();
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(0);
  const query = useQuery({
    queryKey: ["me", user?.id, "leaderboard", page],
    enabled: open && !!user,
    staleTime: 0,
    queryFn: async (): Promise<Board> => {
      const client = getSupabase();
      if (!client) throw new Error("연결 실패");
      const { data, error } = await client.rpc("get_leaderboard", { page_number: page });
      if (error) throw error;
      return data as Board;
    },
  });
  return (
    <>
      <Button
        variant="ghost"
        size="touch-icon"
        className="text-brand-gold-ink"
        disabled={!ready}
        aria-label="전체 순위 보기"
        title="재미로 보는 전체 순위"
        onClick={() => {
          setPage(0);
          setOpen(true);
        }}
      >
        <Trophy aria-hidden="true" />
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[85dvh] max-w-[calc(100vw-2rem)] overflow-y-auto rounded-3xl sm:max-w-md">
          <DialogHeader className="text-left">
            <DialogTitle className="flex items-center gap-2">
              <Trophy className="size-5 text-brand-gold-ink" />
              전체 순위
            </DialogTitle>
            <DialogDescription>
              재미로 보는 승진 퀘스트 🏆
              <br />
              직접 등록한 인정 점수 기준 · 동점은 공동 순위
            </DialogDescription>
          </DialogHeader>
          {!user ? (
            <p className="text-sm text-muted-foreground">로그인하면 전체 순위를 볼 수 있어요.</p>
          ) : query.isPending ? (
            <p role="status">순위를 불러오는 중…</p>
          ) : query.isError ? (
            <div role="status">
              <p>순위를 불러오지 못했어요.</p>
              <Button variant="outline" onClick={() => void query.refetch()}>
                다시 시도
              </Button>
            </div>
          ) : query.data ? (
            <>
              {query.data.mine ? (
                <p className="rounded-2xl bg-accent p-3 text-sm font-bold text-accent-foreground">
                  내 순위 {query.data.mine.rank}위 · {formatPoints(query.data.mine.points)}점 / 10점
                </p>
              ) : null}
              <p className="text-xs text-muted-foreground">
                전체 {query.data.total}명 · 공개를 선택한 회원은 마스킹된 이름, 그 외에는 익명
                별명으로 표시돼요. 내정보의 프로필에서 설정할 수 있어요.
              </p>
              {query.data.entries.length ? (
                <ol className="divide-y" aria-label="점수순 전체 순위">
                  {query.data.entries.map((entry) => (
                    <li
                      key={entry.alias}
                      className={`flex items-center gap-3 rounded-xl px-2 py-3 ${entry.is_me ? "bg-accent/60" : ""}`}
                    >
                      <span className="w-10 shrink-0 text-sm font-bold tabular-nums">
                        {entry.rank}위
                      </span>
                      <span className="min-w-0 flex-1 break-all text-sm">
                        {leaderboardLabel(entry)}
                        {entry.is_me ? " · 나" : ""}
                      </span>
                      <span className="shrink-0 text-sm font-bold text-brand-green-ink">
                        {formatPoints(entry.points)}점
                      </span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-sm">아직 순위가 없어요.</p>
              )}
              <div className="flex items-center justify-between">
                <Button variant="ghost" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
                  이전
                </Button>
                <span className="text-xs">
                  {page + 1} / {Math.max(1, Math.ceil(query.data.total / 50))}
                </span>
                <Button
                  variant="ghost"
                  disabled={(page + 1) * 50 >= query.data.total}
                  onClick={() => setPage((p) => p + 1)}
                >
                  다음
                </Button>
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground">
                같은 계열은 최고 등급만, 최대 10점까지 반영해요. 실제 인사평가 순위가 아니에요.
              </p>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
