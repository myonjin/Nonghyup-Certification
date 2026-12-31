import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRouteWithContext,
  createRouter,
  Outlet,
  RouterProvider,
} from "@tanstack/react-router";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Route as CalendarRoute } from "@/routes/calendar";

const row = (cert_id: string, round_label: string, dates: Record<string, string>) => ({
  id: `${cert_id}:${round_label}`,
  cert_id,
  year: 2027,
  round_key: round_label,
  round_label,
  reg_start: null,
  reg_end: null,
  exam_start: null,
  exam_end: null,
  result_date: null,
  source_url: "https://www.example.com",
  source_checked_at: "2026-12-30T06:35:00Z",
  ...dates,
});
const ROWS = [
  row("fund-adviser", "제36회", {
    reg_start: "2027-01-04",
    reg_end: "2027-01-08",
    exam_start: "2027-02-14",
  }),
  row("computer-2", "상시시험 접수 개시", { reg_start: "2027-01-04" }),
  row("linux-2", "제2701회 1차", {
    reg_start: "2026-12-28",
    reg_end: "2027-01-07",
    exam_start: "2027-01-30",
  }),
  row("credit-analyst-kbi", "제67회", {
    reg_start: "2027-01-12",
    reg_end: "2027-01-19",
    exam_start: "2027-02-20",
  }),
];

vi.mock("@/lib/supabase", () => ({
  getSupabase: () => {
    const request: Record<string, unknown> = {
      then: (resolve: (result: unknown) => void) => resolve({ data: ROWS, error: null }),
    };
    for (const name of ["from", "select", "eq", "in", "gte", "lte", "order", "limit"])
      request[name] = () => request;
    return request;
  },
}));

function open(search: string) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const root = createRootRouteWithContext<{ queryClient: QueryClient }>()({ component: Outlet });
  const calendar = CalendarRoute.update({
    id: "/calendar",
    path: "/calendar",
    getParentRoute: () => root,
  } as never);
  const router = createRouter({
    routeTree: root.addChildren([calendar]),
    history: createMemoryHistory({ initialEntries: [`/calendar${search}`] }),
    context: { queryClient },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router as never} />
    </QueryClientProvider>,
  );
  return router;
}

const cards = async () =>
  within(await screen.findByRole("list", { name: "2027년 연간 일정" }))
    .getAllByRole("listitem")
    .map((item) => item.querySelector("p")?.textContent);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-31T12:00:00+09:00"));
});
afterEach(() => vi.useRealTimers());

describe("연간 목록", () => {
  it("마감이 가까운 것부터 보여 주고, 지금 접수할 수 있는지 알린다", async () => {
    open("?y=2027&m=13");
    expect(await cards()).toEqual([
      "리눅스마스터(2급)",
      "펀드투자권유자문인력",
      "신용분석사(금융연수원)",
      "컴퓨터활용능력(2급)",
    ]);
    expect(screen.getByText("접수 중 · D-7")).toBeVisible();
    expect(screen.getAllByText("4일 뒤 접수")).toHaveLength(2);
  });

  it("정렬을 바꾸면 순서가 바뀌고 주소에 남는다", async () => {
    const router = open("?y=2027&m=13");
    fireEvent.change(await screen.findByRole("combobox", { name: /정렬/ }), {
      target: { value: "points" },
    });
    await vi.waitFor(async () =>
      expect(await cards()).toEqual([
        "신용분석사(금융연수원)",
        "펀드투자권유자문인력",
        "리눅스마스터(2급)",
        "컴퓨터활용능력(2급)",
      ]),
    );
    expect(router.state.location.search).toMatchObject({ sort: "points" });
  });

  it("이름과 줄임말로 찾고, 없으면 없다고 알린다", async () => {
    open("?y=2027&m=13");
    const search = await screen.findByRole("searchbox", { name: "자격 이름 검색" });
    fireEvent.change(search, { target: { value: "컴활" } });
    await vi.waitFor(async () => expect(await cards()).toEqual(["컴퓨터활용능력(2급)"]));
    fireEvent.change(search, { target: { value: "없는 자격" } });
    expect(await screen.findByText(/찾는 자격의 일정이 없어요/)).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "검색어 지우기" }));
    await vi.waitFor(async () => expect(await cards()).toHaveLength(4));
  });

  it("자격 고르기와 검색은 나중에 한 것만 남긴다", async () => {
    open("?y=2027&m=13&cert=linux-2");
    expect(await cards()).toEqual(["리눅스마스터(2급)"]);
    const search = screen.getByRole("searchbox", { name: "자격 이름 검색" });
    fireEvent.change(search, { target: { value: "컴활" } });
    await vi.waitFor(async () => expect(await cards()).toEqual(["컴퓨터활용능력(2급)"]));
    const picker = screen.getByRole("combobox", { name: "자격" });
    expect(picker).toHaveValue("");
    fireEvent.change(picker, { target: { value: "fund-adviser" } });
    await vi.waitFor(async () => expect(await cards()).toEqual(["펀드투자권유자문인력"]));
    expect(search).toHaveValue("");
  });

  it("월간 달력에는 검색과 정렬이 없고, 가까운 마감 안내가 그대로 있다", async () => {
    open("?y=2027&m=1");
    expect(await screen.findByText(/가장 가까운 접수 마감/)).toBeVisible();
    expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: /정렬/ })).not.toBeInTheDocument();
  });
});
