import { FunctionsHttpError } from "@supabase/supabase-js";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Eye, EyeOff, MailCheck } from "lucide-react";
import { useState } from "react";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { pageHead } from "@/lib/seo";
import { getSupabase } from "@/lib/supabase";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/auth")({
  head: () => pageHead("로그인", "아이디로 로그인하고 내 자격과 퀘스트를 저장하세요."),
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
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [visiblePassword, setVisiblePassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  if (!configured) {
    return (
      <main>
        <PageHeader title="로그인" />
        <section className="mx-5 rounded-2xl border bg-card p-4">
          <p className="text-sm text-muted-foreground">계정 서버 연결을 확인하고 있어요. 레벨표와 일정은 바로 볼 수 있어요.</p>
          <Button asChild size="touch" variant="outline" className="mt-3 w-full">
            <Link to="/levels">레벨표 보기</Link>
          </Button>
        </section>
      </main>
    );
  }

  if (ready && user) {
    return (
      <main>
        <PageHeader title="로그인" description={typeof user.app_metadata["username"] === "string" ? user.app_metadata["username"] : user.email ?? ""} />
        <div className="mx-5 rounded-2xl border bg-card p-5">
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
    const address = identifier.trim();
    try {
      if (mode === "signin" && address.includes("@")) {
        const { error: failure } = await supabase.auth.signInWithPassword({ email: address, password });
        if (failure) setError(koreanAuthError(failure.message));
        else void navigate({ to: "/", replace: true });
      } else if (mode !== "forgot") {
        const username = address.toLowerCase();
        if (!/^[a-z0-9_]{4,24}$/.test(username)) {
          setError("아이디는 영문, 숫자, 밑줄로 4~24자 입력해 주세요.");
          return;
        }
        const { data, error: failure } = await supabase.functions.invoke("username-auth", {
          body: { action: mode, username, password },
        });
        if (failure || !data?.access_token || !data?.refresh_token) {
          const response = failure instanceof FunctionsHttpError ? await failure.context.json().catch(() => null) : null;
          const messages: Record<string, string> = {
            username_exists: "이미 사용 중인 아이디예요.",
            invalid_credentials: "아이디 또는 비밀번호가 올바르지 않아요.",
            rate_limited: "요청이 많아요. 잠시 후 다시 시도해 주세요.",
            invalid_input: "아이디와 비밀번호 형식을 확인해 주세요.",
            account_created: "가입됐어요. 로그인 화면에서 다시 로그인해 주세요.",
          };
          setError(messages[response?.code] ?? "계정 요청을 처리하지 못했어요. 잠시 후 다시 시도해 주세요.");
          return;
        }
        const { error: sessionError } = await supabase.auth.setSession(data);
        if (sessionError) setError("로그인 세션을 시작하지 못했어요. 다시 로그인해 주세요.");
        else void navigate({ to: "/", replace: true });
      } else {
        const { error: failure } = await supabase.auth.resetPasswordForEmail(address, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (failure) setError(koreanAuthError(failure.message));
        else setNotice(`${address}의 메일함에서 비밀번호 재설정 링크를 확인해 주세요.`);
      }
    } catch {
      setError("계정 서버에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  };

  const selectMode = (value: Mode) => {
    if (busy || mode === value) return;
    setMode(value);
    if (value === "signup" && identifier.includes("@")) setIdentifier("");
    setVisiblePassword(false);
    setError("");
    setNotice("");
  };

  const modeButton = (value: Mode, label: string) => (
    <button
      type="button"
      aria-pressed={mode === value}
      disabled={busy}
      onClick={() => selectMode(value)}
      className={cn(
        "h-11 rounded-xl text-sm font-semibold outline-hidden transition-colors focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60",
        mode === value ? "bg-card text-primary shadow-sm" : "text-muted-foreground hover:text-foreground",
      )}
    >
      {label}
    </button>
  );

  return (
    <main>
      <PageHeader
        title={mode === "forgot" ? "비밀번호 찾기" : mode === "signup" ? "회원가입" : "로그인"}
        description={mode === "forgot"
          ? "이메일로 가입한 계정의 재설정 링크를 받아요."
          : mode === "signup" ? "아이디와 비밀번호로 가입하세요." : "내 자격과 퀘스트를 이어서 관리하세요."}
      />
      <div className="mx-5 mb-8 rounded-3xl border bg-card p-4">
        {mode !== "forgot" ? (
          <div role="group" aria-label="계정 이용 방식" className="grid grid-cols-2 gap-1 rounded-2xl bg-brand-blue/8 p-1">
            {modeButton("signin", "로그인")}
            {modeButton("signup", "회원가입")}
          </div>
        ) : null}

        <form onSubmit={(e) => void submit(e)} aria-busy={busy} className={cn("grid gap-4", mode !== "forgot" && "mt-4")}>
          <label className="grid gap-1.5 text-base font-semibold">
            {mode === "forgot" ? "이메일" : mode === "signup" ? "아이디" : "아이디 또는 이메일"}
            <input
              type={mode === "forgot" ? "email" : "text"}
              autoComplete={mode === "forgot" ? "email" : "username"}
              autoCapitalize="none"
              spellCheck={false}
              inputMode={mode === "forgot" ? "email" : "text"}
              required
              readOnly={busy}
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              className={fieldClass}
            />
            {mode === "signup" ? <span className="text-sm text-muted-foreground">영문, 숫자, 밑줄 4~24자</span> : null}
          </label>
          {mode !== "forgot" ? (
            <div className="grid gap-1.5">
              <label htmlFor="auth-password" className="text-base font-semibold">비밀번호</label>
              <div className="relative">
                <input
                  id="auth-password"
                  type={visiblePassword ? "text" : "password"}
                  autoComplete={mode === "signup" ? "new-password" : "current-password"}
                  required
                  readOnly={busy}
                  minLength={mode === "signup" ? 8 : undefined}
                  aria-describedby={mode === "signup" ? "auth-password-hint" : undefined}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={cn(fieldClass, "pr-14")}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="touch-icon"
                  className="absolute inset-y-0 right-0 m-auto mr-0.5 text-muted-foreground"
                  onClick={() => setVisiblePassword(!visiblePassword)}
                  aria-label="비밀번호 표시"
                  aria-pressed={visiblePassword}
                >
                  {visiblePassword ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
                </Button>
              </div>
              {mode === "signup" ? <p id="auth-password-hint" className="text-sm text-muted-foreground">8자 이상</p> : null}
            </div>
          ) : null}

          {error ? (
            <p role="alert" className="rounded-xl bg-muted p-3 text-base font-medium text-destructive">
              {error}
            </p>
          ) : null}
          {notice ? (
            <p role="status" className="flex items-start gap-2 rounded-xl bg-accent p-3 text-sm font-medium text-accent-foreground [overflow-wrap:anywhere]">
              <MailCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>{notice}</span>
            </p>
          ) : null}

          <Button type="submit" size="touch" disabled={busy}>
            {busy ? "처리 중…" : mode === "signin" ? "로그인" : mode === "signup" ? "가입하기" : "재설정 메일 받기"}
          </Button>
        </form>

        {mode !== "signup" ? <Button
          type="button"
          variant="ghost"
          size="touch"
          disabled={busy}
          onClick={() => selectMode(mode === "forgot" ? "signin" : "forgot")}
          className="mt-2 w-full text-primary"
        >
          {mode === "forgot" ? <ArrowLeft aria-hidden="true" /> : null}
          {mode === "forgot" ? "로그인으로 돌아가기" : "비밀번호를 잊으셨나요?"}
        </Button> : null}
      </div>
    </main>
  );
}
