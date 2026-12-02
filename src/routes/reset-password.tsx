import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/PageHeader";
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
      setError("비밀번호를 바꾸지 못했습니다. 8자 이상인지 확인하고 다시 시도해 주세요.");
      return;
    }
    toast.success("비밀번호를 변경했습니다.");
    void navigate({ to: "/", replace: true });
  };

  return (
    <main>
      <PageHeader title="비밀번호 재설정" />
      <div className="px-5 pb-8">
        {!ready ? (
          <p className="text-base text-muted-foreground">확인하는 중…</p>
        ) : !user ? (
          <div className="rounded-2xl border border-dashed border-border p-5">
            <p className="text-base text-muted-foreground">
              재설정 링크가 만료되었거나 올바르지 않습니다. 비밀번호 찾기를 다시 요청해 주세요.
            </p>
            <Button asChild size="touch" className="mt-4 w-full">
              <Link to="/auth">로그인 화면으로</Link>
            </Button>
          </div>
        ) : (
          <form onSubmit={(e) => void submit(e)} className="grid gap-4">
            <label className="grid gap-1.5 text-base font-semibold">
              새 비밀번호
              <input
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-12 w-full rounded-xl border border-input bg-background px-3 text-base font-normal outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
              />
              <span className="text-sm font-normal text-muted-foreground">8자 이상</span>
            </label>
            {error ? (
              <p role="alert" className="rounded-xl bg-muted p-3 text-base font-medium text-destructive">
                {error}
              </p>
            ) : null}
            <Button type="submit" size="touch" disabled={busy}>
              {busy ? "변경 중…" : "비밀번호 변경"}
            </Button>
          </form>
        )}
      </div>
    </main>
  );
}
