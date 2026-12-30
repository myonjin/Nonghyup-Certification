import { describe, expect, it } from "vitest";
import { stepsBackTo } from "@/lib/app-history";
import { transitionTypes, type Place } from "@/lib/nav-transition";
import { safeNext } from "@/lib/safe-next";

const at = (pathname: string, search: Place["search"] = {}): Place => ({ pathname, search });

describe("화면이 바뀌는 방향", () => {
  const library = at("/training");
  const set = at("/training", { set: "linux-1" });
  const playing = at("/training", { set: "linux-1", play: true });

  it("안으로 들어가면 앞으로, 돌아가면 뒤로 움직인다", () => {
    expect(transitionTypes(library, set)).toEqual(["nav-forward"]);
    expect(transitionTypes(set, playing)).toEqual(["nav-forward"]);
    expect(transitionTypes(playing, set)).toEqual(["nav-back"]);
    expect(transitionTypes(at("/me"), at("/auth"))).toEqual(["nav-forward"]);
    expect(transitionTypes(at("/auth"), at("/"))).toEqual(["nav-back"]);
  });

  it("하단 탭끼리, 첫 화면, 같은 화면의 검색·필터는 움직이지 않는다", () => {
    expect(transitionTypes(at("/"), at("/levels"))).toBe(false);
    expect(transitionTypes(at("/levels"), at("/calendar", { y: 2027, m: 1 }))).toBe(false);
    expect(transitionTypes(undefined, at("/"))).toBe(false);
    expect(transitionTypes(at("/levels", { q: "컴" }), at("/levels", { q: "컴퓨터" }))).toBe(false);
  });

  it("달력은 달을 넘긴 쪽으로만 움직이고, 연간 목록(m=13)을 오갈 때는 움직이지 않는다", () => {
    const month = (y: number, m: number) => at("/calendar", { y, m });
    expect(transitionTypes(month(2026, 12), month(2027, 1))).toEqual(["month-next"]);
    expect(transitionTypes(month(2027, 1), month(2026, 12))).toEqual(["month-prev"]);
    expect(transitionTypes(month(2027, 1), month(2027, 13))).toBe(false);
    expect(
      transitionTypes(
        at("/calendar", { y: 2027, m: 1 }),
        at("/calendar", { y: 2027, m: 1, saved: true }),
      ),
    ).toBe(false);
  });
});

describe("지나온 화면으로 되감기", () => {
  const visited = new Map([
    [0, "/"],
    [1, "/training"],
    [2, "/training?set=a"],
    [3, "/training?set=a&play=true"],
  ]);

  it("가장 가까운 같은 주소까지 몇 칸인지 준다", () => {
    expect(stepsBackTo(visited, 3, "/training?set=a")).toBe(-1);
    expect(stepsBackTo(visited, 3, "/training")).toBe(-2);
  });

  it("지나온 적이 없거나, 새로고침으로 기록이 끊겼으면 되감지 않는다", () => {
    expect(stepsBackTo(visited, 3, "/me")).toBeNull();
    expect(stepsBackTo(new Map([[5, "/training?set=a"]]), 5, "/training")).toBeNull();
  });
});

describe("로그인한 뒤 돌아갈 주소", () => {
  it("앱 안의 화면은 검색어까지 그대로 돌아간다", () => {
    expect(safeNext("/training?set=linux-1&play=true")).toBe("/training?set=linux-1&play=true");
  });

  it.each([
    "https://evil.example",
    "//evil.example",
    "/\\evil.example",
    "/\t/evil.example",
    "javascript:alert(1)",
    "",
    "/auth?next=/me",
    "/reset-password",
  ])("다른 사이트나 로그인 화면(%j)으로는 보내지 않는다", (next) => {
    expect(safeNext(next)).toBe("/");
  });
});
