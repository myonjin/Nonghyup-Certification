import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { pageHead } from "@/lib/seo";
import { getSupabase } from "@/lib/supabase";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/auth")({
  head: () => pageHead("로그인", "이메일로 로그인하고 내 자격과 퀘스트를 저장하세요."),
  component: AuthPage,
});

type Mode = "signin" | "signup" | "forgot";

const fieldClass =
  "h-12 w-full rounded-xl border border-input bg-background px-3 text-base font-normal outline-hidden focus-visible:ring-2 focus-visible:ring-ring";

function koreanAuthError(message: string): string {
  if (/invalid login credentials/i.test(message)) return "이메일 또는 비밀번호가 올바르지 않습니다.";
  if (/email not confirmed/i.test(message)) return "이메일 인증을 먼저 완료해 주세요. 받은 메일의 링크를 눌러 주세요.";
  if (/already registered/i.test(message)) return "이미 가입된 이메일입니다. 로그인해 주세요.";
  if (/password/i.test(message)) return "비밀번호는 8자 이상으로 입력해 주세요.";
  if (/rate limit|too many/i.test(message)) return "요청이 많습니다. 잠시 후 다시 시도해 주세요.";
  return "요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.";
}

function AuthPage() {
  const { user, ready, configured } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  if (!configured) {
    return (
      <main>
        <PageHeader title="로그인" />
        <p className="mx-5 rounded-2xl border border-dashed border-border p-5 text-base text-muted-foreground">
          계정 서버가 아직 연결되지 않아 로그인할 수 없습니다. 레벨표와 일정 달력은 그대로 이용할 수 있습니다.
        </p>
      </main>
    );
  }

  if (ready && user) {
    return (
      <main>
        <PageHeader title="로그인" description={user.email ?? ""} />
        <div className="mx-5 rounded-2xl border border-border p-5">
          <p className="text-base">이미 로그인되어 있습니다.</p>
          <Button asChild size="touch" className="mt-4 w-full">
            <Link to="/">내 레벨 보기</Link>
          </Button>
        </div>
      </main>
    );
  }

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const supabase = getSupabase();
    if (!supabase || busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if (mode === "signin") {
        const { error: failure } = await supabase.auth.signInWithPassword({ email, password });
        if (failure) setError(koreanAuthError(failure.message));
        else void navigate({ to: "/", replace: true });
      } else if (mode === "signup") {
        const { data, error: failure } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: window.location.origin },
        });
        if (failure) setError(koreanAuthError(failure.message));
        else if (data.session) void navigate({ to: "/", replace: true });
        else setNotice("확인 메일을 보냈습니다. 메일의 링크를 누르면 가입이 완료됩니다.");
      } else {
        const { error: failure } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (failure) setError(koreanAuthError(failure.message));
        else setNotice("비밀번호 재설정 메일을 보냈습니다. 메일함을 확인해 주세요.");
      }
    } finally {
      setBusy(false);
    }
  };

  const tab = (value: Mode, label: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={mode === value}
      onClick={() => {
        setMode(value);
        setError("");
        setNotice("");
      }}
      className={cn(
        "h-11 rounded-lg text-base font-semibold outline-hidden focus-visible:ring-2 focus-visible:ring-ring",
        mode === value ? "bg-background text-foreground shadow-sm" : "text-muted-foreground",
      )}
    >
      {label}
    </button>
  );

  return (
    <main>
      <PageHeader
        title={mode === "forgot" ? "비밀번호 찾기" : mode === "signup" ? "회원가입" : "로그인"}
        description="이메일 계정으로 내 기록을 안전하게 저장합니다"
      />
      <div className="px-5 pb-8">
        {mode !== "forgot" ? (
          <div role="tablist" aria-label="로그인 방식" className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1">
            {tab("signin", "로그인")}
            {tab("signup", "회원가입")}
          </div>
        ) : null}

        <form onSubmit={(e) => void submit(e)} className="mt-5 grid gap-4">
          <label className="grid gap-1.5 text-base font-semibold">
            이메일
            <input
              type="email"
              autoComplete="email"
              inputMode="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={fieldClass}
            />
          </label>
          {mode !== "forgot" ? (
            <label className="grid gap-1.5 text-base font-semibold">
              비밀번호
              <input
                type="password"
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={fieldClass}
              />
              {mode === "signup" ? <span className="text-sm font-normal text-muted-foreground">8자 이상</span> : null}
            </label>
          ) : null}

          {error ? (
            <p role="alert" className="rounded-xl bg-muted p-3 text-base font-medium text-destructive">
              {error}
            </p>
          ) : null}
          {notice ? (
            <p role="status" className="rounded-xl bg-accent p-3 text-base font-medium text-accent-foreground">
              {notice}
            </p>
          ) : null}

          <Button type="submit" size="touch" disabled={busy}>
            {busy ? "처리 중…" : mode === "signin" ? "로그인" : mode === "signup" ? "가입하기" : "재설정 메일 받기"}
          </Button>
        </form>

        <button
          type="button"
          onClick={() => {
            setMode(mode === "forgot" ? "signin" : "forgot");
            setError("");
            setNotice("");
          }}
          className="mt-4 h-11 w-full rounded-xl text-base font-semibold text-primary underline underline-offset-4 outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
        >
          {mode === "forgot" ? "로그인으로 돌아가기" : "비밀번호를 잊으셨나요?"}
        </button>
      </div>
    </main>
  );
}
