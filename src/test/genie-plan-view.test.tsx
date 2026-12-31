import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GeniePlan } from "@/components/GeniePlan";
import { useUserMutations } from "@/lib/user-data";

type Call = { table: string; rows: unknown; options: unknown };
const { calls, result } = vi.hoisted(() => ({
  calls: [] as Call[],
  result: { error: null as { message: string } | null },
}));
vi.mock("@/lib/auth", () => ({ useAuth: () => ({ user: { id: "me" }, ready: true }) }));
vi.mock("@/lib/supabase", () => ({
  getSupabase: () => ({
    from: (table: string) => ({
      upsert: (rows: unknown, options: unknown) => {
        calls.push({ table, rows, options });
        return Promise.resolve(result);
      },
    }),
  }),
}));

const MINE = ["information-engineer", "sqld", "adsp"];

function show(props: Partial<Parameters<typeof GeniePlan>[0]> = {}) {
  const onAdd = vi.fn();
  const onRetry = vi.fn();
  render(
    <GeniePlan
      ownedIds={MINE}
      wishlistIds={[]}
      loading={false}
      error={false}
      onRetry={onRetry}
      onAdd={onAdd}
      {...props}
    />,
  );
  return { onAdd, onRetry };
}
const banner = () => screen.getByRole("button", { name: /지니's plan/ });
const camps = () =>
  within(screen.getByRole("list", { name: "남은 캠프" }))
    .getAllByRole("heading")
    .map((heading) => heading.textContent);

beforeEach(() => {
  calls.length = 0;
  result.error = null;
});

describe("지니's plan 버튼", () => {
  it("처음에는 접혀 있고, 누르면 그 자리에서 펼쳐지고 다시 누르면 접힌다", () => {
    show();
    expect(banner()).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText("등산완료")).not.toBeInTheDocument();
    fireEvent.click(banner());
    expect(banner()).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("등산완료")).toBeVisible();
    fireEvent.click(banner());
    expect(screen.queryByText("등산완료")).not.toBeInTheDocument();
  });

  it("정상이 맨 위, 지금 오를 1캠프가 맨 아래에 있다", () => {
    show();
    fireEvent.click(banner());
    expect(camps()).toEqual(["정상", "3캠프", "2캠프", "1캠프"]);
    expect(screen.getByText("지금 2점")).toBeVisible();
    expect(screen.getByText("여기까지 3.5점")).toBeVisible();
    expect(screen.getByText("여기까지 10점")).toBeVisible();
  });

  it("딴 자격은 등산로에서 빠지고 등산완료에 모인다", () => {
    show();
    fireEvent.click(banner());
    const trail = screen.getByRole("list", { name: "남은 캠프" });
    const done = screen.getByRole("list", { name: "딴 자격" });
    expect(within(trail).queryByText("정보처리기사")).not.toBeInTheDocument();
    expect(
      within(done)
        .getAllByRole("listitem")
        .map((item) => item.textContent),
    ).toEqual(["정보처리기사1점", "SQLD0.5점", "ADsP0.5점"]);
    expect(screen.getByText("3개, 2점")).toBeVisible();
  });

  it("아직 딴 게 없으면 여기서 출발하고 등산완료는 보이지 않는다", () => {
    show({ ownedIds: [] });
    fireEvent.click(banner());
    expect(screen.getByText("여기서 출발")).toBeVisible();
    expect(screen.queryByText("등산완료")).not.toBeInTheDocument();
    expect(screen.getByText("정보처리기사")).toBeVisible();
  });
});

describe("지금 오를 캠프를 퀘스트에 담기", () => {
  it("아직 안 담은 것만 한 번에 담는다", () => {
    const { onAdd } = show({ wishlistIds: ["computer-2", "cra"] });
    fireEvent.click(banner());
    const row = screen.getByText("컴활 2급").closest("li")!;
    expect(row).toHaveTextContent("퀘스트에 담음");
    fireEvent.click(screen.getByRole("button", { name: "이 캠프 2개 담기" }));
    expect(onAdd).toHaveBeenCalledWith(["arps", "linux-2"]);
  });

  it("다 담았으면 버튼 대신 다 담았다고 알린다", () => {
    show({ wishlistIds: ["arps", "computer-2", "linux-2"] });
    fireEvent.click(banner());
    expect(screen.queryByRole("button", { name: /담기/ })).not.toBeInTheDocument();
    expect(screen.getByText("이 캠프는 퀘스트에 다 담았어요")).toBeVisible();
  });
});

describe("점수를 모를 때와 다 채웠을 때", () => {
  it("보유 자격을 받는 동안에는 빈 등산로를 지어내지 않는다", () => {
    show({ ownedIds: [], loading: true });
    fireEvent.click(banner());
    expect(screen.getByRole("status")).toHaveTextContent("불러오는 중");
    expect(screen.queryByText("1캠프")).not.toBeInTheDocument();
  });

  it("보유 자격을 못 받았으면 다시 시도하게 한다", () => {
    const { onRetry } = show({ ownedIds: [], error: true });
    fireEvent.click(banner());
    expect(screen.queryByText("1캠프")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "다시 시도" }));
    expect(onRetry).toHaveBeenCalled();
  });

  it("10점을 채운 사람에게는 정상에 도착했다고 알린다", () => {
    show({ ownedIds: ["phd", "lawyer", "kicpa", "tax-accountant"] });
    fireEvent.click(banner());
    expect(screen.getByText(/정상에 도착했어요/)).toBeVisible();
    expect(screen.queryByRole("list", { name: "남은 캠프" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /담기/ })).not.toBeInTheDocument();
    expect(screen.getByText("4개, 10점")).toBeVisible();
  });
});

describe("여러 자격을 한 번에 퀘스트로 저장", () => {
  function open() {
    const queryClient = new QueryClient();
    queryClient.setQueryData(["me", "me", "wishlist"], ["cra", "arps"]);
    const { result: hook } = renderHook(() => useUserMutations(), {
      wrapper: ({ children }) => (
        <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
      ),
    });
    return { hook, wishes: () => queryClient.getQueryData(["me", "me", "wishlist"]) };
  }

  it("요청 하나로 저장하고, 이미 담은 것은 자리를 지킨다", async () => {
    const { hook, wishes } = open();
    act(() => hook.current.addWishes.mutate(["arps", "linux-2"]));
    await waitFor(() => expect(hook.current.addWishes.isSuccess).toBe(true));
    expect(wishes()).toEqual(["cra", "arps", "linux-2"]);
    expect(calls).toEqual([
      {
        table: "user_wishlist",
        rows: [
          { user_id: "me", cert_id: "arps" },
          { user_id: "me", cert_id: "linux-2" },
        ],
        options: { onConflict: "user_id,cert_id", ignoreDuplicates: true },
      },
    ]);
  });

  it("실패하면 이번에 담은 것만 되돌린다", async () => {
    result.error = { message: "offline" };
    const { hook, wishes } = open();
    act(() => hook.current.addWishes.mutate(["arps", "linux-2"]));
    await waitFor(() => expect(hook.current.addWishes.isError).toBe(true));
    expect(wishes()).toEqual(["cra", "arps"]);
  });
});
