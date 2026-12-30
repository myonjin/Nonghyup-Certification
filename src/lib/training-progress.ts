import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "./auth";
import { getSupabase } from "./supabase";

export const TRAINING_TARGET = 5;
export type TrainingCourse = { id: string; course_name: string; passed: boolean };
type TrainingAction =
  | { kind: "add"; name: string }
  | { kind: "toggle"; id: string; passed: boolean }
  | { kind: "delete"; id: string };
export function trainingStanding(courses: readonly TrainingCourse[]) {
  const passed = courses.filter((c) => c.passed).length;
  return {
    passed,
    remaining: Math.max(0, TRAINING_TARGET - passed),
    progress: Math.min(100, (passed / TRAINING_TARGET) * 100),
  };
}
function client() {
  const value = getSupabase();
  if (!value) throw new Error("서버에 연결할 수 없어요.");
  return value;
}
export function useTrainingCourses() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["me", user?.id ?? null, "training"],
    enabled: !!user,
    queryFn: async (): Promise<TrainingCourse[]> => {
      const { data, error } = await client()
        .from("user_training_courses")
        .select("id,course_name,passed")
        .eq("user_id", user!.id)
        .order("created_at");
      if (error) throw error;
      return data ?? [];
    },
  });
}
export function useTrainingMutation() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const queryKey = ["me", user?.id ?? null, "training"];
  const mutationKey = [...queryKey, "change"];
  return useMutation({
    mutationKey,
    mutationFn: async (action: TrainingAction) => {
      if (!user) throw new Error("로그인이 필요해요.");
      const table = client().from("user_training_courses");
      const name = action.kind === "add" ? action.name.trim().replace(/\s+/g, " ") : "";
      if (action.kind === "add" && (!name || name.length > 100))
        throw new Error("과목명을 1~100자로 입력해 주세요.");
      const result =
        action.kind === "add"
          ? await table.insert({ user_id: user.id, course_name: name })
          : action.kind === "toggle"
            ? await table
                .update({ passed: action.passed })
                .eq("id", action.id)
                .eq("user_id", user.id)
            : await table.delete().eq("id", action.id).eq("user_id", user.id);
      if (result.error)
        throw new Error(
          result.error.code === "23505"
            ? "이미 등록한 과목이에요."
            : "저장하지 못했어요. 다시 시도해 주세요.",
        );
    },
    // 체크와 삭제는 화면을 먼저 바꾸고, 실패하면 되돌린다.
    onMutate: async (action) => {
      if (action.kind === "add") return undefined;
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<TrainingCourse[]>(queryKey);
      queryClient.setQueryData<TrainingCourse[]>(queryKey, (courses) =>
        action.kind === "delete"
          ? courses?.filter((course) => course.id !== action.id)
          : courses?.map((course) =>
              course.id === action.id ? { ...course, passed: action.passed } : course,
            ),
      );
      return { previous };
    },
    onError: (_error, _action, context) => {
      if (context?.previous) queryClient.setQueryData(queryKey, context.previous);
    },
    // 연달아 체크하는 중이면 마지막 것이 끝난 뒤에만 새로 받는다 (중간에 받으면 체크가 깜빡인다)
    onSettled: () =>
      queryClient.isMutating({ mutationKey }) === 1
        ? queryClient.invalidateQueries({ queryKey })
        : undefined,
  });
}
