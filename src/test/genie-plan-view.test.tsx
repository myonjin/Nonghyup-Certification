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

const MINE = ["information-engineer", "sqld", "adsp"];

function show(props: Partial<Parameters<typeof GeniePlan>[0]> = {}) {
  const onWish = vi.fn();
  const onRetry = vi.fn();
  render(
    <GeniePlan
      ownedIds={MINE}
      wishlistIds={[]}
      loading={false}
      error={false}
      onRetry={onRetry}
      onWish={onWish}
      {...props}
    />,
  );
  return { onWish, onRetry };
}
const banner = () => screen.getByRole("button", { name: /지니's plan/ });
const camps = () =>
  within(screen.getByRole("list", { name: "남은 캠프" }))
    .getAllByRole("heading")
    .map((heading) => heading.textContent);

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

  it("등산로 아래에서 접으면 상단 펼치기 버튼으로 초점이 돌아간다", () => {
    show();
    const toggle = banner();
    toggle.scrollIntoView = vi.fn();
    fireEvent.click(toggle);
    fireEvent.click(screen.getByRole("button", { name: "등산로 접기" }));
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(toggle).toHaveFocus();
    expect(toggle.scrollIntoView).toHaveBeenCalledWith({ block: "start" });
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

describe("자격마다 별을 눌러 퀘스트에 담기", () => {
  const star = (label: string) => screen.getByRole("button", { name: `${label} 퀘스트에 담기` });

  it("누른 자격 하나만 담는다. 지금 오를 캠프가 아니어도 담을 수 있다", () => {
    const { onWish } = show();
    fireEvent.click(banner());
    expect(star("은퇴설계전문가 0.5점")).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(star("은퇴설계전문가 0.5점"));
    expect(onWish.mock.calls).toEqual([["arps", true]]);
    fireEvent.click(star("펀드투자권유 1점"));
    expect(onWish).toHaveBeenLastCalledWith("fund-adviser", true);
  });

  it("이미 담은 자격은 별이 채워져 있고, 다시 누르면 뺀다", () => {
    const { onWish } = show({ wishlistIds: ["computer-2", "cra"] });
    fireEvent.click(banner());
    expect(star("컴활 2급 0.5점")).toHaveAttribute("aria-pressed", "true");
    expect(star("리눅스마스터 2급 0.5점")).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(star("컴활 2급 0.5점"));
    expect(onWish.mock.calls).toEqual([["computer-2", false]]);
  });

  it("한꺼번에 담는 버튼은 없고, 별이 무엇인지 알려 준다", () => {
    show();
    fireEvent.click(banner());
    expect(screen.queryByRole("button", { name: /개 담기/ })).not.toBeInTheDocument();
    expect(screen.getByText("별을 누르면 내 퀘스트에 담겨요")).toBeVisible();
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
