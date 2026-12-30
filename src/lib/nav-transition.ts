import { resolveMonth } from "./kst";

/*
 * 화면이 바뀔 때 어느 쪽으로 움직일지 정한다. 모양은 styles.css의 ::view-transition-* 규칙에 있다.
 * - 안으로 들어가면(목록 → 문제집 → 문제) 새 화면이 오른쪽에서, 돌아가면 왼쪽에서 들어온다.
 * - 하단 탭처럼 나란한 화면끼리는 움직임 없이 바로 바뀐다 (아이폰 탭 바와 같다). 전환은 지금 화면을 사진으로
 *   찍고 시작하므로, 느린 휴대폰에서는 탭을 누를 때마다 0.05초쯤 늦어진다.
 * - 검색·필터처럼 같은 화면 안에서 바뀌는 것도 움직이지 않는다. 달력의 달만 옆으로 넘어간다.
 */
export type Place = { pathname: string; search: Record<string, unknown> };
export type TransitionType = "nav-forward" | "nav-back" | "month-next" | "month-prev";

const TAB_PATHS = ["/", "/calendar", "/levels", "/training", "/me"];

/** 화면의 깊이. 탭의 첫 화면이 0이고, 안으로 들어갈수록 커진다. */
export function screenDepth({ pathname, search }: Place): number {
  const inSet = search["set"] ? 1 + Number(!!search["play"]) : 0;
  if (pathname === "/quiz") return 1 + inSet;
  if (pathname === "/training") return inSet;
  return TAB_PATHS.includes(pathname) ? 0 : 1;
}

function monthIndex({ search }: Place): number | null {
  const y = Number(search["y"] ?? 0);
  const m = Number(search["m"] ?? 0);
  if (m === 13) return null; // 연간 목록
  const { year, month } = resolveMonth(y, m);
  return year * 12 + month;
}

export function transitionTypes(from: Place | undefined, to: Place): [TransitionType] | false {
  if (!from) return false;
  const depth = screenDepth(to) - screenDepth(from);
  if (depth > 0) return ["nav-forward"];
  if (depth < 0) return ["nav-back"];
  if (from.pathname !== "/calendar" || to.pathname !== "/calendar") return false;
  const a = monthIndex(from);
  const b = monthIndex(to);
  if (a === null || b === null || a === b) return false;
  return [b > a ? "month-next" : "month-prev"];
}
