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
import { subjectBundles } from "@/lib/training-study";
import { Route as TrainingRoute } from "@/routes/training";
import { copyOf, fxQuestion, server, trainingSet } from "./fake-study-server";

vi.mock("@/lib/supabase", () => import("./fake-study-server"));
vi.mock("@/lib/auth", () => ({ useAuth: () => ({ user: null, ready: true }) }));

function open(search: string) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const root = createRootRouteWithContext<{ queryClient: QueryClient }>()({ component: Outlet });
  const home = createRoute({ getParentRoute: () => root, path: "/" });
  const training = TrainingRoute.update({
    id: "/training",
    path: "/training",
    getParentRoute: () => root,
  } as never);
  const router = createRouter({
    routeTree: root.addChildren([home, training]),
    history: createMemoryHistory({ initialEntries: [`/training${search}`] }),
    context: { queryClient },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router as never} />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  localStorage.clear();
  server.sets = [
    trainingSet(1, "외환 1권 · 연습 1장", "fx", 1),
    trainingSet(2, "외환 1권 · 평가 모음 A", "fx", 3),
    trainingSet(3, "여신 총문제", "loan", 0),
  ];
  server.questions = [
    fxQuestion(1, "외환 1권 · 연습 1장", 1, "practice"),
    fxQuestion(2, "외환 1권 · 평가 모음 A", 1, "exam", copyOf(1)),
    fxQuestion(3, "외환 1권 · 평가 모음 A", 2),
    fxQuestion(4, "외환 1권 · 평가 모음 A", 3, "exam", { question_kind: "multiple_choice" }),
  ];
});

describe("training by subject", () => {
  it("opens the first subject with questions and offers only 총문제, 기출 and 연습문제", async () => {
    open("?area=training");
    expect(await screen.findByRole("link", { name: /총문제 풀기.*3문항/ })).toBeVisible();
    expect(screen.getByRole("link", { name: /^기출.*3문항/ })).toBeVisible();
    expect(screen.getByRole("link", { name: /^연습문제.*1문항/ })).toBeVisible();
    expect(screen.getByRole("button", { name: "외환" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByText(/평가 모음|1장/)).not.toBeInTheDocument();
    expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
  });

  it("says a subject without questions is being prepared", async () => {
    open("?area=training");
    fireEvent.click(await screen.findByRole("button", { name: "여신" }));
    expect(await screen.findByText("여신 문제를 준비하고 있어요")).toBeVisible();
    expect(screen.queryByRole("link", { name: /총문제/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "문제 유형" })).not.toBeInTheDocument();
  });

  it("offers only OX and 객관식, and hides a bundle that has none of the chosen type", async () => {
    open("?area=training");
    const types = await screen.findByRole("group", { name: "문제 유형" });
    expect(
      within(types)
        .getAllByRole("button")
        .map((button) => button.textContent),
    ).toEqual(["전체", "OX", "객관식"]);
    fireEvent.click(within(types).getByRole("button", { name: "객관식" }));
    expect(await screen.findByRole("link", { name: /총문제 풀기.*1문항/ })).toBeVisible();
    expect(screen.getByRole("link", { name: /^기출.*1문항/ })).toBeVisible();
    expect(screen.queryByRole("link", { name: /^연습문제/ })).not.toBeInTheDocument();
  });

  it("shows everything when an old link asks for a type that is no longer offered", async () => {
    open("?area=training&mode=short_answer");
    expect(await screen.findByRole("link", { name: /총문제 풀기.*3문항/ })).toBeVisible();
    expect(screen.getByRole("button", { name: "전체" })).toHaveAttribute("aria-pressed", "true");
  });

  it("opens a bundle under its subject", async () => {
    const [, exam] = subjectBundles("fx");
    open(`?area=training&set=${exam!.id}`);
    expect(await screen.findByRole("heading", { level: 1, name: "외환" })).toBeVisible();
    expect(screen.getByText("기출")).toBeVisible();
    expect(await screen.findByRole("button", { name: /전체 새로 풀기.*3문제/ })).toBeEnabled();
  });
});
