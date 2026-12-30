/**
 * 첫 화면이 다 뜨고 한가할 때 한 번 실행한다. 취소하는 함수를 돌려준다.
 * 아이폰 사파리에는 requestIdleCallback이 없어서, 없으면 잠깐 기다렸다가 실행한다.
 */
export function whenIdle(run: () => void): () => void {
  let idle: number | undefined;
  let timer: number | undefined;
  const start = () => {
    if (typeof window.requestIdleCallback === "function")
      idle = window.requestIdleCallback(run, { timeout: 2000 });
    else timer = window.setTimeout(run, 300);
  };
  if (document.readyState === "complete") start();
  else window.addEventListener("load", start, { once: true });
  return () => {
    window.removeEventListener("load", start);
    if (idle !== undefined) window.cancelIdleCallback(idle);
    if (timer !== undefined) window.clearTimeout(timer);
  };
}
