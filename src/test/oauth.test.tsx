import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LinkedAccounts } from "@/components/LinkedAccounts";
import { SocialSignIn } from "@/components/SocialSignIn";
import {
  captureOAuthReturn,
  enabledProviders,
  oauthErrorMessage,
  readOAuthReturn,
  signInReturnUrl,
  takeOAuthReturn,
} from "@/lib/oauth";

const mocks = vi.hoisted(() => ({
  settings: vi.fn(),
  signInWithOAuth: vi.fn(),
  linkIdentity: vi.fn(),
  user: { id: "me", identities: [{ provider: "email" }] as { provider: string }[] },
}));
vi.mock("@/lib/auth", () => ({ useAuth: () => ({ user: mocks.user, ready: true }) }));
vi.mock("@/lib/supabase", () => ({
  fetchAuthSettings: mocks.settings,
  getSupabase: () => ({
    auth: { signInWithOAuth: mocks.signInWithOAuth, linkIdentity: mocks.linkIdentity },
  }),
}));

const show = (ui: React.ReactNode) =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      {ui}
    </QueryClientProvider>,
  );

beforeEach(() => {
  vi.clearAllMocks();
  mocks.settings.mockResolvedValue({ external: { kakao: true, google: true, email: true } });
  mocks.signInWithOAuth.mockResolvedValue({ error: null });
  mocks.linkIdentity.mockResolvedValue({ error: null });
  mocks.user.identities = [{ provider: "email" }];
});

describe("돌아올 주소", () => {
  it("보던 화면을 기억하고, 다른 사이트는 버린다", () => {
    expect(signInReturnUrl("https://app.test", "/quiz?x=1")).toBe(
      "https://app.test/auth?next=%2Fquiz%3Fx%3D1",
    );
    expect(signInReturnUrl("https://app.test", "https://evil.test")).toBe("https://app.test/auth");
  });

  it("성공과 실패를 주소에서 읽는다", () => {
    expect(readOAuthReturn("https://app.test/me")).toBeNull();
    expect(readOAuthReturn("https://app.test/me#page-content")).toBeNull();
    expect(readOAuthReturn("https://app.test/me#access_token=a&refresh_token=b")).toEqual({
      ok: true,
    });
    const failed = { ok: false, code: "identity_already_exists" };
    const query = "error=server_error&error_code=identity_already_exists";
    expect(readOAuthReturn(`https://app.test/me?${query}`)).toEqual(failed);
    expect(readOAuthReturn(`https://app.test/me#${query}`)).toEqual(failed);
    expect(oauthErrorMessage("<script>")).toContain("다시 시도");
  });
});

it("돌아온 결과는 그 화면에서 한 번만 꺼낸다", () => {
  window.history.replaceState(null, "", "/me#access_token=a");
  captureOAuthReturn();
  window.history.replaceState(null, "", "/me");
  expect(takeOAuthReturn("/me")).toEqual({ ok: true });
  expect(takeOAuthReturn("/me")).toBeNull();
  window.history.replaceState(null, "", "/reset-password#access_token=a");
  captureOAuthReturn();
  expect(takeOAuthReturn("/me")).toBeNull();
  window.history.replaceState(null, "", "/");
});

it("서버에서 켠 로그인만 고른다", () => {
  expect(enabledProviders({ external: { google: true, kakao: false, github: true } })).toEqual([
    "google",
  ]);
  expect(enabledProviders(null)).toEqual([]);
});

describe("로그인 화면", () => {
  const props = { next: "/me", disabled: false, onStart: () => {} };

  it("카카오로 보내고, 실패하면 이유를 알린다", async () => {
    const onError = vi.fn();
    mocks.signInWithOAuth.mockResolvedValue({ error: new Error("boom") });
    show(<SocialSignIn {...props} onError={onError} />);
    fireEvent.click(await screen.findByRole("button", { name: "카카오로 시작하기" }));
    await waitFor(() => expect(onError).toHaveBeenCalledWith(oauthErrorMessage("")));
    expect(mocks.signInWithOAuth).toHaveBeenCalledWith({
      provider: "kakao",
      options: { redirectTo: `${window.location.origin}/auth?next=%2Fme` },
    });
  });

  it("꺼져 있으면 버튼을 보이지 않는다", async () => {
    mocks.settings.mockResolvedValue({ external: { kakao: false, google: false } });
    show(<SocialSignIn {...props} onError={() => {}} />);
    await waitFor(() => expect(mocks.settings).toHaveBeenCalled());
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});

describe("내 정보의 계정 연결", () => {
  it("로그인한 계정에 연결하고, 이미 연결한 것은 버튼을 두지 않는다", async () => {
    mocks.user.identities = [{ provider: "email" }, { provider: "kakao" }];
    show(<LinkedAccounts result={null} />);
    fireEvent.click(await screen.findByRole("button", { name: "Google 연결하기" }));
    await waitFor(() =>
      expect(mocks.linkIdentity).toHaveBeenCalledWith({
        provider: "google",
        options: { redirectTo: `${window.location.origin}/me` },
      }),
    );
    expect(mocks.signInWithOAuth).not.toHaveBeenCalled();
    expect(screen.getByText("연결됨")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "카카오 연결하기" })).not.toBeInTheDocument();
  });

  it("다른 계정에 이미 연결돼 있으면 알려 준다", async () => {
    show(<LinkedAccounts result={{ ok: false, code: "identity_already_exists" }} />);
    expect(await screen.findByRole("alert")).toHaveTextContent("이미 다른 계정에 연결된");
  });
});
