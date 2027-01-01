import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { friendlyError, OFFLINE } from "./friendly-error";
import { safeNext } from "./safe-next";
import { fetchAuthSettings, getSupabase } from "./supabase";

/** 카카오·구글 로그인. 버튼은 이 순서로 나온다. */
export const OAUTH_PROVIDERS = ["kakao", "google"] as const;
export type OAuthProvider = (typeof OAUTH_PROVIDERS)[number];
export const PROVIDER_NAMES: Record<OAuthProvider, string> = { kakao: "카카오", google: "Google" };

/** 로그인하고 돌아올 주소. 로그인 화면이 세션을 확인한 뒤 next로 보낸다. next는 앱 안의 화면만 받는다. */
export function signInReturnUrl(origin: string, next: string): string {
  const path = safeNext(next);
  return path === "/" ? `${origin}/auth` : `${origin}/auth?next=${encodeURIComponent(path)}`;
}

/** 로그인 서버 설정에서 켜져 있는 것만 고른다 */
export function enabledProviders(settings: unknown): OAuthProvider[] {
  const external = (settings as { external?: Record<string, unknown> } | null)?.external;
  return OAUTH_PROVIDERS.filter((provider) => external?.[provider] === true);
}

/** 켜져 있는 간편 로그인. 확인하지 못하면 버튼을 숨긴다(꺼진 것을 누르면 영어 오류 화면으로 간다). */
export function useOAuthProviders(): OAuthProvider[] {
  const { data } = useQuery({
    queryKey: ["auth-settings"],
    queryFn: async () => enabledProviders(await fetchAuthSettings()),
  });
  return data ?? [];
}

export type OAuthReturn = { ok: true } | { ok: false; code: string };

/** 카카오·구글에 다녀온 주소인지 보고 결과를 읽는다. 아니면 null. 오류는 ?와 # 어느 쪽으로도 온다. */
export function readOAuthReturn(href: string): OAuthReturn | null {
  const url = new URL(href);
  const hash = new URLSearchParams(url.hash.slice(1));
  const get = (name: string) => url.searchParams.get(name) ?? hash.get(name);
  const code = get("error_code") ?? get("error");
  if (code) return { ok: false, code };
  return hash.has("access_token") ? { ok: true } : null;
}

let opened: { path: string; result: OAuthReturn } | null = null;

/**
 * 앱이 켜질 때 결과를 미리 읽어 둔다. 로그인 라이브러리가 세션을 꺼내면서 주소를 지우므로 그 전에 불러야 한다
 * (src/router.tsx). 주소에 든 토큰은 남기지 않는다.
 */
export function captureOAuthReturn() {
  const result = readOAuthReturn(window.location.href);
  opened = result && { path: window.location.pathname, result };
}

/** 이 화면(path)으로 돌아온 결과를 한 번만 꺼낸다. 다른 화면으로 온 것이면 버린다. */
export function takeOAuthReturn(path: string): OAuthReturn | null {
  const found = opened?.path === path ? opened.result : null;
  opened = null;
  return found;
}

export function oauthErrorMessage(code: string): string {
  switch (code) {
    case "identity_already_exists":
      return "이미 다른 계정에 연결된 간편 로그인이에요. 그 계정은 로그아웃한 뒤 간편 로그인으로 들어갈 수 있어요.";
    case "access_denied":
      return "간편 로그인을 취소했어요.";
    case "user_banned":
      return "이용이 정지된 계정이에요.";
    case "manual_linking_disabled":
      return "지금은 계정을 연결할 수 없어요. 나중에 다시 시도해 주세요.";
    case "otp_expired":
      return "링크가 만료됐거나 이미 사용됐어요. 다시 요청해 주세요.";
    default:
      return "간편 로그인을 마치지 못했어요. 다시 시도해 주세요.";
  }
}

/**
 * 카카오·구글 화면으로 보낸다. signin은 로그인(처음이면 가입), link는 로그인한 계정에 연결.
 * 성공하면 페이지가 떠나므로 pending을 그대로 두고, 뒤로 가기로 되살아났을 때만 푼다.
 */
export function useOAuthStart(onError: (message: string) => void) {
  const [pending, setPending] = useState<OAuthProvider | null>(null);
  useEffect(() => {
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) setPending(null);
    };
    window.addEventListener("pageshow", restore);
    return () => window.removeEventListener("pageshow", restore);
  }, []);

  const start = async (provider: OAuthProvider, kind: "signin" | "link", redirectTo: string) => {
    const supabase = getSupabase();
    if (!supabase || pending) return;
    if (!navigator.onLine) {
      onError(OFFLINE);
      return;
    }
    setPending(provider);
    try {
      const request = { provider, options: { redirectTo } };
      const { error } =
        kind === "link"
          ? await supabase.auth.linkIdentity(request)
          : await supabase.auth.signInWithOAuth(request);
      if (!error) return;
      onError(friendlyError(error, oauthErrorMessage(error.code ?? "")));
    } catch (error) {
      onError(friendlyError(error, oauthErrorMessage("")));
    }
    setPending(null);
  };
  return { pending, start };
}
