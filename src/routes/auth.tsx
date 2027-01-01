import { FunctionsFetchError, FunctionsHttpError } from "@supabase/supabase-js";
import { createFileRoute, Link, stripSearchParams, useRouter } from "@tanstack/react-router";
import { ArrowLeft, Eye, EyeOff, MailCheck } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { BackLink } from "@/components/BackLink";
import { PageHeader } from "@/components/PageHeader";
import { Segmented } from "@/components/Segmented";
import { SocialSignIn } from "@/components/SocialSignIn";
import { Button } from "@/components/ui/button";
import { leaveTo } from "@/lib/app-history";
import { useAuth } from "@/lib/auth";
import { OFFLINE } from "@/lib/friendly-error";
import { oauthErrorMessage, takeOAuthReturn } from "@/lib/oauth";
import { safeNext } from "@/lib/safe-next";
import { pageHead } from "@/lib/seo";
import { sharedHtml } from "@/lib/shared-html";
import { getSupabase } from "@/lib/supabase";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/auth")({
  // 로그인한 뒤 돌아갈 화면
  validateSearch: z.object({ next: z.string().default("").catch("") }),
  search: { middlewares: [stripSearchParams({ next: "" })] },
  headers: sharedHtml,
  head: () => pageHead("로그인", "아이디로 로그인하고 내 자격과 퀘스트를 저장하세요."),
  component: AuthPage,
});

type Mode = "signin" | "signup" | "forgot";

const MODES = [
  ["signin", "로그인"],
  ["signup", "회원가입"],
] as const;

const fieldClass =
  "min-h-13 w-full rounded-xl bg-muted px-4 text-base font-normal outline-none focus:ring-2 focus:ring-ring";

function koreanAuthError(message: string): string {
  if (/invalid login credentials/i.test(message)) return "이메일 또는 비밀번호가 맞지 않아요.";
  if (/email not confirmed/i.test(message))
    return "이메일 인증을 먼저 해 주세요. 받은 메일의 링크를 누르면 돼요.";
  if (/already registered/i.test(message)) return "이미 가입된 이메일이에요. 로그인해 주세요.";
  if (/password/i.test(message)) return "비밀번호는 8자 이상으로 적어 주세요.";
  if (/rate limit|too many/i.test(message)) return "요청이 많아요. 잠시 후 다시 시도해 주세요.";
  return "요청을 처리하지 못했어요. 잠시 후 다시 시도해 주세요.";
}

function AuthPage() {
  const { next } = Route.useSearch();
  const router = useRouter();
  const { user, ready, configured } = useAuth();
  const [mode, setMode] = useState<Mode>("signin");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [visiblePassword, setVisiblePassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // 로그인이 끝났거나 이미 로그인한 사람이면 온 화면으로 돌아간다. 뒤로 가기를 눌러도 로그인 화면이 다시 열리지 않는다.
  const signedIn = ready && !!user;
  const left = useRef(false);
  useEffect(() => {
    if (!signedIn || left.current) return;
    left.current = true;
    leaveTo(router, safeNext(next));
  }, [signedIn, next, router]);

  // 카카오·구글에서 돌아온 직후. 성공이면 세션을 저장하는 동안 입력칸을 잠그고, 실패면 이유를 보이고 주소를 정리한다.
  const [returning, setReturning] = useState(false);
  useEffect(() => {
    const result = takeOAuthReturn("/auth");
    if (!result) return;
    if (result.ok) {
      setReturning(true);
      return;
    }
    setError(oauthErrorMessage(result.code));
    void router.navigate({ to: "/auth", search: { next }, replace: true });
  }, [next, router]);

  const back = <BackLink to="/" replace label="이전 화면으로" />;

  if (!configured) {
    return (
      <main>
        <PageHeader title="로그인" back={back} />
        <section className="mx-4 rounded-2xl bg-card p-5">
          <p className="text-15 text-muted-foreground">
            계정 서버 연결을 확인하고 있어요. 레벨표와 일정은 바로 볼 수 있어요.
          </p>
          <Button asChild size="touch" variant="secondary" className="mt-4 w-full">
            <Link to="/levels">레벨표 보기</Link>
          </Button>
        </section>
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
        const { error: failure } = await supabase.auth.signInWithPassword({
          email: address,
          password,
        });
        if (failure) setError(koreanAuthError(failure.message));
      } else if (mode !== "forgot") {
        const username = address.toLowerCase();
        if (!/^[a-z0-9_]{4,24}$/.test(username)) {
          setError("아이디는 영문, 숫자, 밑줄로 4~24자 적어 주세요.");
          return;
        }
        const { data, error: failure } = await supabase.functions.invoke("username-auth", {
          body: { action: mode, username, password },
        });
        if (failure instanceof FunctionsFetchError) {
          setError(OFFLINE);
          return;
        }
        if (failure || !data?.access_token || !data?.refresh_token) {
          const response =
            failure instanceof FunctionsHttpError
              ? await failure.context.json().catch(() => null)
              : null;
          const messages: Record<string, string> = {
            username_exists: "이미 사용 중인 아이디예요.",
            invalid_credentials: "아이디 또는 비밀번호가 올바르지 않아요.",
            rate_limited: "요청이 많아요. 잠시 후 다시 시도해 주세요.",
            invalid_input: "아이디와 비밀번호 형식을 확인해 주세요.",
            account_created: "가입됐어요. 로그인 화면에서 다시 로그인해 주세요.",
          };
          setError(
            messages[response?.code] ??
              "계정 요청을 처리하지 못했어요. 잠시 후 다시 시도해 주세요.",
          );
          return;
        }
        const { error: sessionError } = await supabase.auth.setSession(data);
        if (sessionError) setError("로그인 세션을 시작하지 못했어요. 다시 로그인해 주세요.");
      } else {
        const { error: failure } = await supabase.auth.resetPasswordForEmail(address, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (failure) setError(koreanAuthError(failure.message));
        else setNotice(`${address}의 메일함에서 비밀번호 재설정 링크를 확인해 주세요.`);
      }
    } catch {
      setError(OFFLINE);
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
  const waiting = busy || signedIn || (returning && !ready);

  return (
    <main className="pc:mx-auto pc:max-w-md pc:pt-6">
      <PageHeader
        title={mode === "forgot" ? "비밀번호 찾기" : mode === "signup" ? "회원가입" : "로그인"}
        description={
          mode === "forgot"
            ? "이메일로 가입한 계정의 재설정 링크를 받아요."
            : mode === "signup"
              ? "아이디와 비밀번호만 있으면 돼요."
              : "내 자격과 퀘스트를 이어서 관리하세요."
        }
        back={back}
      />
      <div className="mx-4 rounded-2xl bg-card p-5">
        {mode !== "forgot" ? (
          <Segmented
            label="계정 이용 방식"
            value={mode}
            options={MODES}
            onChange={selectMode}
            disabled={waiting}
            className="mb-5"
          />
        ) : null}

        <form onSubmit={(e) => void submit(e)} aria-busy={waiting} className="grid gap-4">
          <label className="grid gap-1.5 text-sm font-semibold">
            {mode === "forgot" ? "이메일" : mode === "signup" ? "아이디" : "아이디 또는 이메일"}
            <input
              type={mode === "forgot" ? "email" : "text"}
              autoComplete={mode === "forgot" ? "email" : "username"}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              inputMode={mode === "forgot" ? "email" : "text"}
              required
              readOnly={waiting}
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              className={fieldClass}
            />
            {mode === "signup" ? (
              <span className="text-xs font-normal text-muted-foreground">
                영문, 숫자, 밑줄 4~24자
              </span>
            ) : null}
          </label>
          {mode !== "forgot" ? (
            <div className="grid gap-1.5">
              <label htmlFor="auth-password" className="text-sm font-semibold">
                비밀번호
              </label>
              <div className="relative">
                <input
                  id="auth-password"
                  type={visiblePassword ? "text" : "password"}
                  autoComplete={mode === "signup" ? "new-password" : "current-password"}
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  required
                  readOnly={waiting}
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
                  className="absolute top-1/2 right-1 -translate-y-1/2 text-muted-foreground"
                  onClick={() => setVisiblePassword(!visiblePassword)}
                  aria-label="비밀번호 보기"
                  aria-pressed={visiblePassword}
                >
                  {visiblePassword ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
                </Button>
              </div>
              {mode === "signup" ? (
                <p id="auth-password-hint" className="text-xs text-muted-foreground">
                  8자 이상
                </p>
              ) : null}
            </div>
          ) : null}

          {error ? (
            <p
              role="alert"
              className="pop-in rounded-xl bg-destructive-weak px-4 py-3 text-sm font-medium text-destructive"
            >
              {error}
            </p>
          ) : null}
          {notice ? (
            <p
              role="status"
              className="pop-in flex items-start gap-2 rounded-xl bg-accent px-4 py-3 text-sm font-medium text-accent-foreground wrap-anywhere"
            >
              <MailCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>{notice}</span>
            </p>
          ) : null}

          <Button type="submit" size="touch" className="mt-1" pending={waiting}>
            {mode === "signin" ? "로그인" : mode === "signup" ? "가입하기" : "재설정 메일 받기"}
          </Button>
        </form>

        {mode !== "forgot" ? (
          <SocialSignIn
            next={next}
            disabled={waiting}
            onStart={() => {
              setError("");
              setNotice("");
            }}
            onError={setError}
          />
        ) : null}

        {mode !== "signup" ? (
          <Button
            type="button"
            variant="ghost"
            disabled={waiting}
            onClick={() => selectMode(mode === "forgot" ? "signin" : "forgot")}
            className="mt-2 w-full text-primary"
          >
            {mode === "forgot" ? <ArrowLeft aria-hidden="true" /> : null}
            {mode === "forgot" ? "로그인으로 돌아가기" : "비밀번호를 잊으셨나요?"}
          </Button>
        ) : null}
      </div>
    </main>
  );
}
