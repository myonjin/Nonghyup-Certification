import google from "@/assets/auth/google.svg";
import type { OAuthProvider } from "@/lib/oauth";

/** 카카오·구글 로고. 옆에 늘 이름을 같이 적는다. */
export function ProviderIcon({ provider }: { provider: OAuthProvider }) {
  if (provider === "google") return <img src={google} alt="" className="size-5 shrink-0" />;
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
      <path d="M12 3.5c-5.25 0-9.5 3.33-9.5 7.44 0 2.65 1.77 4.98 4.44 6.3l-.9 3.32c-.08.3.26.54.52.37l3.97-2.62c.48.06.97.09 1.47.09 5.25 0 9.5-3.33 9.5-7.46S17.25 3.5 12 3.5z" />
    </svg>
  );
}
