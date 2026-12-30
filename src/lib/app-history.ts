import type { AnyRouter, RouterHistory } from "@tanstack/react-router";

/*
 * 휴대폰의 뒤로 가기를 앱 화면 흐름과 맞추는 도우미.
 *
 * 문제: "목록으로", "취소", "저장 후 이동"이 기록을 새로 쌓으면
 *   목록 → 문제집 → [목록으로] → 목록  이 되어, 뒤로 가기를 누르면 방금 나온 문제집이 다시 열린다.
 * 해결: 이미 지나온 화면이면 그 기록까지 되감고, 아니면(주소로 바로 들어왔으면) 지금 기록을 갈아 끼운다.
 *
 * 라우터가 기록마다 붙이는 자리 번호로 지나온 주소를 메모리에 적어 둔다. 새로고침하면 비워지고, 그때는 갈아 끼우기로 처리한다.
 */
const visited = new Map<number, string>();
let current = 0;
// 앱의 버튼으로 돌아가는 중인지. 기기의 뒤로 가기(밀기)는 브라우저가 이미 움직임을 보여 줘서 전환을 또 하지 않는다.
let leaving = false;
let byDevice = false;

type HistoryLocation = { href: string; state: { __TSR_index?: number } };

function note(location: HistoryLocation) {
  current = location.state.__TSR_index ?? 0;
  visited.set(current, location.href);
}

/** 라우터를 만들 때 브라우저에서 한 번 부른다 (src/router.tsx). */
export function trackHistory(router: AnyRouter) {
  const history: RouterHistory = router.history;
  note(history.location as HistoryLocation);
  history.subscribe(({ location, action }) => {
    const moved = action.type === "BACK" || action.type === "FORWARD" || action.type === "GO";
    byDevice = moved && !leaving;
    leaving = false;
    note(location as HistoryLocation);
  });
}

/** 방금 이동이 기기의 뒤로·앞으로 가기였는지 */
export function movedByDevice(): boolean {
  return byDevice;
}

/** 지나온 기록에서 target과 같은 주소를 거꾸로 찾아, 몇 칸 되감으면 되는지 준다(음수). 없으면 null. */
export function stepsBackTo(
  entries: ReadonlyMap<number, string>,
  from: number,
  target: string,
): number | null {
  for (let index = from - 1; index >= 0; index--) {
    const href = entries.get(index);
    if (href === undefined) return null;
    if (href === target) return index - from;
  }
  return null;
}

/** 온 곳으로 한 칸 돌아간다. 앱 안에서 온 게 아니면 아무것도 하지 않고 false를 준다. */
export function goBack(router: AnyRouter): boolean {
  if (!router.history.canGoBack()) return false;
  leaving = true;
  router.history.back();
  return true;
}

/** 정해진 화면(href)으로 돌아간다. 지나온 화면이면 되감고, 아니면 지금 기록을 갈아 끼운다. */
export function leaveTo(router: AnyRouter, href: string) {
  const steps = stepsBackTo(visited, current, href);
  if (steps === null) {
    void router.navigate({ href, replace: true });
    return;
  }
  leaving = true;
  router.history.go(steps);
}
