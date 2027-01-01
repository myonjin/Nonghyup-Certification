import { ProviderIcon } from "@/components/ProviderIcon";
import { Button } from "@/components/ui/button";
import { PROVIDER_NAMES, signInReturnUrl, useOAuthProviders, useOAuthStart } from "@/lib/oauth";

/** 로그인 화면의 카카오·구글 버튼. 서버에서 켜 둔 것만 나온다. */
export function SocialSignIn({
  next,
  disabled,
  onStart,
  onError,
}: {
  next: string;
  disabled: boolean;
  onStart: () => void;
  onError: (message: string) => void;
}) {
  const providers = useOAuthProviders();
  const { pending, start } = useOAuthStart(onError);
  if (providers.length === 0) return null;

  return (
    <section aria-label="간편 로그인" className="fade-in mt-5 grid gap-2 border-t pt-5">
      {providers.map((provider) => (
        <Button
          key={provider}
          type="button"
          size="touch"
          variant="outline"
          className={
            provider === "kakao"
              ? "border-transparent bg-kakao text-on-kakao hover:bg-kakao/90"
              : undefined
          }
          pending={pending === provider}
          disabled={disabled || pending !== null}
          onClick={() => {
            onStart();
            void start(provider, "signin", signInReturnUrl(window.location.origin, next));
          }}
        >
          <ProviderIcon provider={provider} />
          {PROVIDER_NAMES[provider]}로 시작하기
        </Button>
      ))}
      <p className="mt-1 text-xs text-muted-foreground">
        이미 아이디로 가입했다면 아이디로 먼저 로그인하고, 내 정보에서 연결해 주세요. 바로 누르면 새
        계정이 만들어져요.
      </p>
    </section>
  );
}
