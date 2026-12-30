import { useRouter } from "@tanstack/react-router";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth";

// Saving anything needs an account. Returns true when the visitor is signed in; otherwise
// explains why and offers the way to sign in. After signing in they return to this screen.
export function useSignInGate() {
  const { user, configured } = useAuth();
  const router = useRouter();
  return (): boolean => {
    if (user) return true;
    if (!configured) {
      toast.info("아직 계정 서버가 연결되지 않아 저장할 수 없어요.");
      return false;
    }
    toast.info("로그인하면 내 자격과 퀘스트를 저장할 수 있어요.", {
      action: {
        label: "로그인",
        onClick: () =>
          void router.navigate({ to: "/auth", search: { next: router.state.location.href } }),
      },
    });
    return false;
  };
}
