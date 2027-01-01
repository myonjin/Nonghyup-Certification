import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { BackLink } from "@/components/BackLink";
import { PageHeader } from "@/components/PageHeader";
import { Bone, Loading } from "@/components/Skeletons";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { pageHead } from "@/lib/seo";
import { getSupabase } from "@/lib/supabase";

export const Route = createFileRoute("/reset-password")({
  head: () => pageHead("비밀번호 재설정", "새 비밀번호를 설정하세요."),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  // The emailed recovery link signs the visitor in; the form only works with that session.
  const { user, ready } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const supabase = getSupabase();
    if (!supabase || busy) return;
    setBusy(true);
    setError("");
    const { error: failure } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (failure) {
      setError("비밀번호를 바꾸지 못했어요. 8자 이상인지 확인하고 다시 눌러 주세요.");
      return;
    }
    toast.success("비밀번호를 바꿨어요.");
    void navigate({ to: "/", replace: true });
  };

  return (
    <main className="pc:mx-auto pc:max-w-md pc:pt-6">
      <PageHeader
        title="비밀번호 재설정"
        back={<BackLink to="/auth" replace label="로그인 화면으로" />}
      />
      <div className="px-4">
        {!ready ? (
          <Loading label="재설정 링크">
            <Bone className="h-44 w-full rounded-2xl" />
          </Loading>
        ) : !user ? (
          <div className="rounded-2xl bg-card p-5">
            <p className="text-15 text-muted-foreground">
              재설정 링크가 만료됐거나 맞지 않아요. 비밀번호 찾기를 다시 해 주세요.
            </p>
            <Button asChild size="touch" className="mt-4 w-full">
              <Link to="/auth">로그인 화면으로</Link>
            </Button>
          </div>
        ) : (
          <form
            onSubmit={(e) => void submit(e)}
            className="grid gap-4 rounded-2xl bg-card p-5"
            aria-busy={busy}
          >
            {/* 휴대폰의 암호 앱이 어느 계정의 비밀번호인지 알게 한다 (화면에는 안 보인다) */}
            <input type="text" autoComplete="username" value={user.email ?? ""} readOnly hidden />
            <label className="grid gap-1.5 text-sm font-semibold">
              새 비밀번호
              <input
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                readOnly={busy}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="min-h-13 w-full rounded-xl bg-muted px-4 text-base font-normal outline-none focus:ring-2 focus:ring-ring"
              />
              <span className="text-xs font-normal text-muted-foreground">8자 이상</span>
            </label>
            {error ? (
              <p
                role="alert"
                className="pop-in rounded-xl bg-destructive-weak px-4 py-3 text-sm font-medium text-destructive"
              >
                {error}
              </p>
            ) : null}
            <Button type="submit" size="touch" pending={busy}>
              비밀번호 변경
            </Button>
          </form>
        )}
      </div>
    </main>
  );
}
