import past from "../../content/linux-master/second.json";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRouteWithContext,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from "@tanstack/react-router";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import manifest from "@/lib/linux-study-sets.json";
import collections from "@/lib/quiz-collections.json";
import { Route as QuizRoute } from "@/routes/quiz";
import { server } from "./fake-study-server";

vi.mock("@/lib/supabase", () => import("./fake-study-server"));
vi.mock("@/lib/auth", () => ({ useAuth: () => ({ user: null, ready: true }) }));

const FIRST_ALL = "6f640fdd-0203-5363-a931-097cb5b76f7f";
const SECOND_ALL = "0676704f-5a0f-5f10-aaa1-2ccc11132637";
const rounds = collections.find(({ id }) => id === SECOND_ALL)?.members ?? [];

const row = (id: string, title: string, count: number, source_label = "출처") => ({
  id,
  title,
  exam_year: null,
  source_label,
  cert_id: "linux-2",
  area: "certification",
  subject: null,
  quiz_questions: [{ count }],
});
const firstStage = [
  row(FIRST_ALL, "총문제 풀기 · 207문항", 0, "복원 · 주제별 개념 · OX"),
  ...manifest.map(({ id, title, count }) => row(id, title, count)),
];
const secondStage = [
  ...past.map((s) => row(s.id, s.title, s.questions.length)),
  row(SECOND_ALL, "2차 총문제 풀기 · 1040문항", 0, "기출 9회 · 예상문제 4회"),
  ...rounds.slice(0, 4).map((id, index) => row(id, `2차 예상문제 ${index + 1}회 · 80문제`, 80)),
];

function open() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const root = createRootRouteWithContext<{ queryClient: QueryClient }>()({ component: Outlet });
  const training = createRoute({ getParentRoute: () => root, path: "/training" });
  const quiz = QuizRoute.update({
    id: "/quiz",
    path: "/quiz",
    getParentRoute: () => root,
  } as never);
  const router = createRouter({
    routeTree: root.addChildren([training, quiz]),
    history: createMemoryHistory({ initialEntries: ["/quiz?cert=linux-2"] }),
    context: { queryClient },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router as never} />
    </QueryClientProvider>,
  );
}

beforeEach(() => localStorage.clear());

describe("리눅스마스터 2급 문제집", () => {
  it("1차와 2차를 나눠 보여 주고 문항 수를 섞지 않는다", async () => {
    server.sets = [...secondStage, ...firstStage];
    open();
    const first = within(await screen.findByRole("region", { name: "1차 시험" }));
    expect(first.getByRole("link", { name: /총문제 풀기.*207문항/ })).toBeVisible();
    expect(first.getByText("복원 · 주제별 개념 · OX")).toBeVisible();
    // 목록을 접어 두어야 두 시험의 총문제 버튼이 첫 화면에 같이 보인다.
    expect(first.getByText("개념 1 · 리눅스 이해")).not.toBeVisible();

    const second = within(screen.getByRole("region", { name: "2차 시험" }));
    expect(second.getByRole("link", { name: /총문제 풀기.*1,040문항/ })).toBeVisible();
    expect(second.getByText(/기출 9회/)).toBeVisible();
    expect(screen.queryByText("기출과 해설로 공부해요")).not.toBeInTheDocument();
    fireEvent.click(second.getByText("회차별 문제 풀기"));
    expect(second.getAllByRole("link", { name: /^기출 / })).toHaveLength(9);
    for (const round of [1, 2, 3, 4]) {
      expect(
        second.getByRole("link", { name: new RegExp(`^예상문제 ${round}회.*80문항`) }),
      ).toBeVisible();
    }
    expect(second.queryByText(/개념/)).not.toBeInTheDocument();
  });

  it("1차에서만 가이드북을 열고 명령어와 설명을 검색한다", async () => {
    server.sets = [...secondStage, ...firstStage];
    open();
    const first = within(await screen.findByRole("region", { name: "1차 시험" }));
    fireEvent.click(first.getByText("핵심 개념 읽기"));
    expect(first.getByRole("link", { name: /원본 PDF 열기/ })).toHaveAttribute(
      "href",
      "/quiz/linux-2/first-guide.pdf",
    );
    expect(
      within(screen.getByRole("region", { name: "2차 시험" })).queryByText("핵심 개념 읽기"),
    ).toBeNull();
    const field = first.getByRole("searchbox");
    fireEvent.change(field, { target: { value: "SYSTEMCTL" } });
    expect(first.getByText("systemctl enable 서비스명")).toBeVisible();
    expect(first.queryByText("리눅스의 이해")).toBeNull();
    fireEvent.change(field, { target: { value: "없는검색어" } });
    expect(first.getByText(/검색 결과가 없어요/)).toBeVisible();
    fireEvent.change(field, { target: { value: "" } });
    fireEvent.click(first.getByText("사용자·그룹 및 기본 환경"));
    expect(first.getByText("/etc/passwd")).toBeVisible();
  });

  it("2차 문제가 공개되지 않았으면 2차 칸 없이 1차 목록을 펼쳐 둔다", async () => {
    server.sets = firstStage;
    open();
    expect(await screen.findByText("개념 1 · 리눅스 이해")).toBeVisible();
    expect(screen.queryByRole("region", { name: "2차 시험" })).not.toBeInTheDocument();
  });
});
