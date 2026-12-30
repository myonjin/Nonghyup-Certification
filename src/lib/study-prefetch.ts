import type { QueryClient } from "@tanstack/react-query";
import { quizQuestionsQuery } from "./quiz";
import { primeStudyProgress, type StudyCloudScope } from "./study-cloud";
import { getSupabase } from "./supabase";

/**
 * 문제집을 누르는 순간 문제와 내 학습 기록을 동시에 받기 시작한다.
 * 화면의 loader가 부른다. 손가락이 닿으면(미리 받기) 한 번, 들어갈 때 한 번 불려도 실제로는 한 번만 받는다.
 */
export function prefetchStudySession(
  queryClient: QueryClient,
  setId: string,
  mode: StudyCloudScope["mode"],
) {
  void queryClient.prefetchQuery(quizQuestionsQuery(setId, mode));
  void getSupabase()
    ?.auth.getSession()
    .then(({ data }) => {
      const userId = data.session?.user.id;
      if (userId) primeStudyProgress({ userId, setId, mode });
    })
    .catch(() => {});
}
