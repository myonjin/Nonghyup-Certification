import { useState } from "react";
import { ProviderIcon } from "@/components/ProviderIcon";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import {
  OAUTH_PROVIDERS,
  oauthErrorMessage,
  PROVIDER_NAMES,
  useOAuthProviders,
  useOAuthStart,
  type OAuthReturn,
} from "@/lib/oauth";

/** 내 정보의 간편 로그인. 쓰던 계정에 카카오·구글을 이어서, 다음부터 어느 쪽으로 로그인해도 같은 기록이 나오게 한다. */
export function LinkedAccounts({ result }: { result: OAuthReturn | null }) {
  const { user } = useAuth();
  const enabled = useOAuthProviders();
  const [failure, setFailure] = useState("");
  const { pending, start } = useOAuthStart(setFailure);
  const linked = new Set(user?.identities?.map((identity) => identity.provider));
  const rows = OAUTH_PROVIDERS.filter((p) => linked.has(p) || enabled.includes(p));
  const error = failure || (result && !result.ok ? oauthErrorMessage(result.code) : "");
  if (rows.length === 0 && !error) return null;

  return (
    <section className="rounded-2xl bg-card p-4" aria-labelledby="linked-heading">
      <h2 id="linked-heading" className="text-lg font-extrabold tracking-tight">
        간편 로그인
      </h2>
      <p className="mt-0.5 text-sm text-muted-foreground">
        연결해 두면 어느 쪽으로 로그인해도 지금 기록이 그대로 나와요.
      </p>
      <ul className="mt-2 divide-y">
        {rows.map((provider) => (
          <li
            key={provider}
            className="flex min-h-14 flex-wrap items-center gap-3 py-1.5 [&_svg]:size-5"
          >
            <ProviderIcon provider={provider} />
            <span className="flex-1 text-15 font-semibold">{PROVIDER_NAMES[provider]}</span>
            {linked.has(provider) ? (
              <span className="text-sm font-semibold text-brand-green-ink">연결됨</span>
            ) : (
              <Button
                variant="secondary"
                aria-label={`${PROVIDER_NAMES[provider]} 연결하기`}
                pending={pending === provider}
                disabled={pending !== null}
                onClick={() => {
                  setFailure("");
                  void start(provider, "link", `${window.location.origin}/me`);
                }}
              >
                연결하기
              </Button>
            )}
          </li>
        ))}
      </ul>
      {error ? (
        <p
          role="alert"
          className="pop-in mt-2 rounded-xl bg-destructive-weak px-4 py-3 text-sm font-medium text-destructive"
        >
          {error}
        </p>
      ) : result?.ok ? (
        <p
          role="status"
          className="pop-in mt-2 rounded-xl bg-accent px-4 py-3 text-sm font-medium text-accent-foreground"
        >
          계정을 연결했어요. 다음부터 간편 로그인으로도 들어올 수 있어요.
        </p>
      ) : null}
    </section>
  );
}
