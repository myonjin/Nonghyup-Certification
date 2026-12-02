import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth";

// Saving anything needs an account. Returns true when the visitor is signed in; otherwise
// explains why and offers the way to sign in.
export function useSignInGate() {
  const { user, configured } = useAuth();
  const navigate = useNavigate();
  return (): boolean => {
    if (user) return true;
    if (!configured) {
      toast.info("아직 계정 서버가 연결되지 않아 저장할 수 없습니다.");
      return false;
    }
    toast.info("로그인하면 내 자격과 퀘스트를 저장할 수 있어요.", {
      action: { label: "로그인", onClick: () => void navigate({ to: "/auth" }) },
    });
    return false;
  };
}
