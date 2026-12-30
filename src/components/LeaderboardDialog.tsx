import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Trophy } from "lucide-react";
import { HEADER_ACTION } from "./PageHeader";
import { Sheet } from "./Sheet";
import { Loading, RowBones } from "./Skeletons";
import { Button } from "./ui/button";
import { useAuth } from "@/lib/auth";
import { getSupabase } from "@/lib/supabase";
import { leaderboardLabel } from "@/lib/leaderboard-name";
import { formatPoints } from "@/lib/level";
import { cn } from "@/lib/utils";

type Entry = {
  rank: number;
  alias: string;
  masked_name?: string | null;
  points: number;
  is_me: boolean;
};
type Board = { entries: Entry[]; total: number; mine: Entry | null };
const PAGE_SIZE = 50;

export function LeaderboardDialog() {
  const { user, ready } = useAuth();
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(0);
  const query = useQuery({
    queryKey: ["me", user?.id, "leaderboard", page],
    enabled: open && !!user,
    staleTime: 0,
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<Board> => {
      const client = getSupabase();
      if (!client) throw new Error("연결 실패");
      const { data, error } = await client.rpc("get_leaderboard", { page_number: page });
      if (error) throw error;
      return data as Board;
    },
  });
  const pages = query.data ? Math.max(1, Math.ceil(query.data.total / PAGE_SIZE)) : 1;
  return (
    <>
      <button
        type="button"
        className={HEADER_ACTION}
        disabled={!ready}
        aria-label="전체 순위 보기"
        onClick={() => {
          setPage(0);
          setOpen(true);
        }}
      >
        <Trophy className="size-4" aria-hidden="true" />
        순위
      </button>
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title="전체 순위"
        description="재미로 보는 순위예요. 직접 등록한 인정 점수로 세고, 동점은 공동 순위예요."
        tall={!!user}
      >
        <div className="mt-4 flex-1">
          {!user ? (
            <p className="px-1 pb-4 text-15">로그인하면 전체 순위를 볼 수 있어요.</p>
          ) : query.isPending ? (
            <Loading label="순위">
              <RowBones rows={5} />
            </Loading>
          ) : query.isError ? (
            <div role="status" className="px-1">
              <p className="text-15">순위를 불러오지 못했어요.</p>
              <Button variant="outline" className="mt-3" onClick={() => void query.refetch()}>
                다시 시도
              </Button>
            </div>
          ) : (
            <>
              {query.data.mine ? (
                <p className="rounded-2xl bg-accent px-4 py-3.5 font-bold text-accent-foreground">
                  내 순위 {query.data.mine.rank}위 · {formatPoints(query.data.mine.points)}점 / 10점
                </p>
              ) : null}
              {query.data.entries.length ? (
                <ol className="mt-2 divide-y" aria-label="점수순 전체 순위">
                  {query.data.entries.map((entry) => (
                    <li
                      key={entry.alias}
                      className={cn(
                        "flex min-h-13 items-center gap-3 px-3 py-2.5",
                        entry.is_me && "rounded-xl bg-accent/60",
                      )}
                    >
                      <span className="min-w-10 shrink-0 text-sm font-bold tabular-nums">
                        {entry.rank}위
                      </span>
                      <span className="min-w-0 flex-1 text-15 break-all">
                        {leaderboardLabel(entry)}
                        {entry.is_me ? " · 나" : ""}
                      </span>
                      <span className="shrink-0 text-15 font-bold text-brand-green-ink tabular-nums">
                        {formatPoints(entry.points)}점
                      </span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="px-1 py-4 text-15">아직 순위가 없어요.</p>
              )}
              {pages > 1 ? (
                <div className="mt-2 flex items-center justify-between">
                  <Button
                    variant="ghost"
                    className="text-primary"
                    disabled={page === 0}
                    onClick={() => setPage((p) => p - 1)}
                  >
                    이전
                  </Button>
                  <span className="text-sm text-muted-foreground tabular-nums">
                    {page + 1} / {pages}
                  </span>
                  <Button
                    variant="ghost"
                    className="text-primary"
                    disabled={page + 1 >= pages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    다음
                  </Button>
                </div>
              ) : null}
              <p className="mt-4 px-1 text-xs leading-relaxed text-muted-foreground">
                전체 {query.data.total}명 · 이름 공개를 고른 회원만 가린 이름으로, 나머지는 익명
                별명으로 보여요. 내 정보의 프로필에서 바꿀 수 있어요. 같은 계열은 최고 등급만, 최대
                10점까지 반영하고 실제 인사평가 순위가 아니에요.
              </p>
            </>
          )}
        </div>
      </Sheet>
    </>
  );
}
