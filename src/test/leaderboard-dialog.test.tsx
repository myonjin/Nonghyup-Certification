import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { LeaderboardDialog } from "@/components/LeaderboardDialog";

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/lib/auth", () => ({ useAuth: () => ({ user: { id: "test-only" }, ready: true }) }));
vi.mock("@/lib/supabase", () => ({ getSupabase: () => ({ rpc }) }));

describe("leaderboard dialog", () => {
  it("shows duplicate masked names as separate rows, anonymous aliases, and the current user", async () => {
    const rows = [
      { rank: 1, alias: "퀘스터 000001", masked_name: "김*준", points: 3, is_me: false },
      { rank: 2, alias: "퀘스터 000002", masked_name: "김*준", points: 2, is_me: true },
      { rank: 3, alias: "퀘스터 000003", masked_name: null, points: 1, is_me: false },
      { rank: 3, alias: "퀘스터 000004", masked_name: "김하준", points: 1, is_me: false },
    ];
    rpc.mockResolvedValue({ data: { entries: rows, mine: rows[1], total: 4 }, error: null });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={queryClient}>
        <LeaderboardDialog />
      </QueryClientProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "전체 순위 보기" }));
    const list = await screen.findByRole("list", { name: "점수순 전체 순위" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(4);
    expect(within(list).getByText("김*준")).toBeInTheDocument();
    expect(within(list).getByText("김*준 · 나")).toBeInTheDocument();
    expect(within(list).getByText("퀘스터 000003")).toBeInTheDocument();
    expect(within(list).getByText("퀘스터 000004")).toBeInTheDocument();
    expect(within(list).queryByText("김하준")).not.toBeInTheDocument();
    expect(rpc).toHaveBeenCalledWith("get_leaderboard", { page_number: 0 });
  });
});
