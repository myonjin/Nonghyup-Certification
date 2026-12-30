import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

/** 이만큼 넘게 다른 앱에 있다가 돌아오면 화면 데이터를 새로 받는다 */
const AWAY_MS = 60_000;

/**
 * 화면 데이터는 브라우저 메모리에 3분 동안 두고 다시 쓴다(src/router.tsx의 staleTime).
 * 그동안 다른 기기에서 바꿨을 수 있으니, 앱을 1분 넘게 떠났다 돌아오거나 인터넷이 다시 연결되면 새로 받는다.
 * 문제 내용(quiz-questions)은 거의 안 바뀌고 커서 뺀다.
 */
export function RefreshOnReturn() {
  const queryClient = useQueryClient();
  useEffect(() => {
    const refresh = () =>
      void queryClient.invalidateQueries({
        predicate: ({ queryKey }) => queryKey[0] !== "quiz-questions",
      });
    let hiddenAt = document.visibilityState === "hidden" ? Date.now() : null;
    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        hiddenAt = Date.now();
        return;
      }
      if (hiddenAt !== null && Date.now() - hiddenAt > AWAY_MS) refresh();
      hiddenAt = null;
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("online", refresh);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("online", refresh);
    };
  }, [queryClient]);
  return null;
}
