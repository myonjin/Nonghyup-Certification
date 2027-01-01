import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ChevronRight, LogIn, LogOut, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ConfirmSheet } from "@/components/ConfirmSheet";
import { CredentialDialog, type CredentialDialogState } from "@/components/CredentialDialog";
import { LeaderboardDialog } from "@/components/LeaderboardDialog";
import { LinkedAccounts } from "@/components/LinkedAccounts";
import { PageHeader } from "@/components/PageHeader";
import { SignInLink } from "@/components/SignInLink";
import { Loading, MeBones, MeSkeleton, RowBones } from "@/components/Skeletons";
import { Button } from "@/components/ui/button";
import { useLast } from "@/hooks/use-last";
import { useAuth } from "@/lib/auth";
import { getCert, type Cert } from "@/lib/catalog";
import { friendlyError } from "@/lib/friendly-error";
import { maskLeaderboardName } from "@/lib/leaderboard-name";
import { computeStanding, formatPoints, isEligible } from "@/lib/level";
import { takeOAuthReturn, type OAuthReturn } from "@/lib/oauth";
import { pageHead } from "@/lib/seo";
import { sharedHtml } from "@/lib/shared-html";
import { getSupabase } from "@/lib/supabase";
import { useCredentials, useIsAdmin, useProfile, useUserMutations } from "@/lib/user-data";

export const Route = createFileRoute("/me")({
  headers: sharedHtml,
  head: () => pageHead("내 정보", "취득한 자격을 등록하고 관리하세요."),
  pendingComponent: MeSkeleton,
  component: MePage,
});

function MePage() {
  const { user, ready, configured } = useAuth();
  const navigate = useNavigate();
  // 카카오·구글 계정을 연결하고 돌아온 결과
  const [linkResult, setLinkResult] = useState<OAuthReturn | null>(null);
  useEffect(() => {
    const result = takeOAuthReturn("/me");
    if (!result) return;
    setLinkResult(result);
    // 실패한 이유가 주소에 남으면 새로고침할 때 다시 나온다.
    if (!result.ok) void navigate({ to: "/me", replace: true });
  }, [navigate]);

  return (
    <main>
      <PageHeader title="내 정보" action={<LeaderboardDialog />} />
      <div className="px-4">
        {!ready ? (
          <Loading label="내 정보">
            <MeBones />
          </Loading>
        ) : user ? (
          <SignedIn
            key={user.id}
            linkResult={linkResult}
            accountName={
              typeof user.app_metadata["username"] === "string"
                ? user.app_metadata["username"]
                : user.email
            }
          />
        ) : (
          <section className="rounded-2xl bg-card p-5 pc:flex pc:items-center pc:justify-between pc:gap-6 pc:p-7">
            <div>
              <h2 className="text-xl font-extrabold tracking-tight">
                {configured ? "내 자격을 한곳에" : "계정 서버 연결 대기 중"}
              </h2>
              <p className="mt-1.5 text-15 text-muted-foreground">
                {configured
                  ? "로그인하고 보유 자격을 등록하면 승진 점수를 바로 확인할 수 있어요."
                  : "레벨표와 접수 일정은 이용할 수 있어요."}
              </p>
            </div>
            {configured ? (
              <Button asChild size="touch" className="mt-5 w-full pc:mt-0 pc:w-auto pc:shrink-0">
                <SignInLink>
                  <LogIn aria-hidden="true" />
                  로그인 / 회원가입
                </SignInLink>
              </Button>
            ) : null}
          </section>
        )}
      </div>
    </main>
  );
}

function SignedIn({
  accountName,
  linkResult,
}: {
  accountName?: string | undefined;
  linkResult: OAuthReturn | null;
}) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const credentials = useCredentials();
  const profile = useProfile();
  const isAdmin = useIsAdmin();
  const { deleteCredential, saveDisplayName } = useUserMutations();
  const [dialog, setDialog] = useState<CredentialDialogState | null>(null);
  const [deleting, setDeleting] = useState<Cert | null>(null);
  const shownCert = useLast(deleting);
  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const [showNameDraft, setShowNameDraft] = useState<boolean | null>(null);
  const savedName = profile.data?.display_name ?? "";
  const name = nameDraft ?? savedName;
  const savedShowName = profile.data?.leaderboard_show_name ?? false;
  const maskedName = maskLeaderboardName(name);
  const showMaskedName = !!maskedName && (showNameDraft ?? savedShowName);
  const nameChanged = name.trim() !== savedName || showMaskedName !== savedShowName;

  const rows = credentials.data ?? [];
  const ownedIds = rows.filter((row) => isEligible(row)).map((r) => r.cert_id);
  const standing = computeStanding(ownedIds);
  const countedIds = new Set(standing.counted.map((c) => c.id));

  const signOut = useMutation({
    mutationFn: async () => {
      const { error } = (await getSupabase()?.auth.signOut()) ?? {};
      if (error) throw error;
    },
    onSuccess: async () => {
      await queryClient.cancelQueries({ queryKey: ["me"] });
      queryClient.removeQueries({ queryKey: ["me"] });
      await navigate({ to: "/", replace: true });
    },
    onError: (error) =>
      toast.error(friendlyError(error, "로그아웃하지 못했어요. 다시 시도해 주세요.")),
  });

  return (
    // PC: 왼쪽에 취득한 자격, 오른쪽에 프로필과 계정
    <div className="space-y-3 pc:grid pc:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] pc:grid-rows-[repeat(4,auto)_1fr] pc:items-start pc:gap-x-6 pc:*:col-start-2">
      <section
        className="rounded-2xl bg-card pc:col-start-1! pc:row-span-5 pc:row-start-1"
        aria-labelledby="creds-heading"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 pt-4 pb-3">
          <div className="min-w-0">
            <h2 id="creds-heading" className="text-lg font-extrabold tracking-tight">
              취득한 자격
            </h2>
            <p className="mt-0.5 text-sm font-semibold text-brand-green-ink tabular-nums">
              {credentials.data
                ? `${rows.length}개 · Lv.${standing.level} · ${formatPoints(standing.points)}점`
                : "\u00a0"}
            </p>
          </div>
          <Button disabled={!credentials.data} onClick={() => setDialog({ mode: "add" })}>
            <Plus aria-hidden="true" />
            자격 등록
          </Button>
        </div>
        {credentials.isPending ? (
          <Loading label="취득 자격">
            <RowBones rows={3} className="border-t" />
          </Loading>
        ) : credentials.isError ? (
          <div role="status" className="border-t p-4">
            <p className="text-15">취득 자격을 불러오지 못했어요.</p>
            <Button
              variant="outline"
              className="mt-3"
              pending={credentials.isFetching}
              onClick={() => void credentials.refetch()}
            >
              다시 시도
            </Button>
          </div>
        ) : rows.length === 0 ? (
          <p className="border-t px-4 py-5 text-15 text-muted-foreground">
            취득한 자격을 등록하면 내 레벨에 점수가 반영돼요.
          </p>
        ) : (
          <ul className="fade-in divide-y border-t">
            {rows.map((row) => {
              const cert = getCert(row.cert_id);
              if (!cert) return null;
              const inPeriod = isEligible(row);
              return (
                <li key={row.cert_id} className="flex items-center gap-1 py-2 pr-1 pl-4">
                  <div className="min-w-0 flex-1">
                    <p className="text-base leading-snug font-bold wrap-anywhere">{cert.name}</p>
                    <p className="mt-0.5 text-xs font-semibold text-muted-foreground">
                      {!inPeriod
                        ? row.acquired_on
                          ? "3년이 지나 점수에서 빠졌어요"
                          : "합격일이 없어 점수에서 빠졌어요"
                        : countedIds.has(cert.id)
                          ? `${formatPoints(cert.points)}점 반영`
                          : "같은 계통 점수 반영 중"}
                    </p>
                    {inPeriod ? null : (
                      <button
                        type="button"
                        className="press inline-flex min-h-11 items-center text-sm font-bold text-primary"
                        onClick={() => setDialog({ mode: "add", certId: cert.id })}
                      >
                        {row.acquired_on ? "새 합격일 적기" : "합격일 적기"}
                      </button>
                    )}
                  </div>
                  <Button
                    variant="ghost"
                    size="touch-icon"
                    className="text-muted-foreground"
                    aria-label={`${cert.name} 삭제`}
                    onClick={() => setDeleting(cert)}
                  >
                    <Trash2 aria-hidden="true" />
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="rounded-2xl bg-card p-4 pc:mt-0!" aria-labelledby="profile-heading">
        <h2 id="profile-heading" className="text-lg font-extrabold tracking-tight">
          프로필
        </h2>
        {accountName ? (
          <p className="mt-0.5 text-sm break-all text-muted-foreground">{accountName}</p>
        ) : null}
        <form
          className="mt-3 grid gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!nameChanged || saveDisplayName.isPending || !profile.data) return;
            saveDisplayName.mutate(
              { displayName: name, showLeaderboardName: showMaskedName },
              {
                onSuccess: () => {
                  setNameDraft(null);
                  setShowNameDraft(null);
                  toast.success("프로필을 저장했어요.");
                },
              },
            );
          }}
        >
          <label className="grid gap-1.5 text-sm font-semibold">
            표시 이름
            <input
              value={name}
              maxLength={40}
              readOnly={!profile.data || saveDisplayName.isPending}
              onChange={(e) => setNameDraft(e.target.value)}
              placeholder="이름 또는 별명"
              enterKeyHint="done"
              className="min-h-12 w-full rounded-xl bg-muted px-4 text-base font-normal outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-ring"
            />
          </label>
          <label className="flex min-h-11 cursor-pointer items-start gap-3 text-sm">
            <input
              type="checkbox"
              className="mt-0.5 size-6 shrink-0 accent-primary-fill"
              checked={showMaskedName}
              disabled={!profile.data || !maskedName || saveDisplayName.isPending}
              onChange={(e) => setShowNameDraft(e.target.checked)}
            />
            <span>
              <span className="block text-15 font-semibold">순위에 가린 이름 보이기</span>
              <span className="mt-0.5 block text-xs text-muted-foreground">
                {maskedName
                  ? `로그인한 다른 회원에게 ${maskedName}으로 보여요. 고르지 않으면 익명 별명으로 보여요.`
                  : "한글 이름 2~5글자를 넣으면 김*진처럼 보일 수 있어요."}
              </span>
            </span>
          </label>
          {saveDisplayName.isError ? (
            <p role="alert" className="pop-in text-sm font-medium text-destructive">
              {friendlyError(
                saveDisplayName.error,
                "프로필을 저장하지 못했어요. 다시 시도해 주세요.",
              )}
            </p>
          ) : null}
          {profile.isError ? (
            <Button
              type="button"
              variant="outline"
              size="touch"
              pending={profile.isFetching}
              onClick={() => void profile.refetch()}
            >
              프로필 다시 불러오기
            </Button>
          ) : (
            <Button
              type="submit"
              size="touch"
              variant={nameChanged ? "default" : "secondary"}
              disabled={!profile.data || !nameChanged}
              pending={saveDisplayName.isPending}
            >
              프로필 저장
            </Button>
          )}
        </form>
      </section>

      <LinkedAccounts result={linkResult} />

      {isAdmin ? (
        <Link
          to="/admin"
          className="press flex min-h-14 items-center gap-3 rounded-2xl bg-card px-4 py-3 text-15 font-bold [--press:0.985]"
        >
          <ShieldCheck className="size-5 text-primary" aria-hidden="true" />
          일정 관리(관리자)
          <ChevronRight className="ml-auto size-5 text-faint" aria-hidden="true" />
        </Link>
      ) : null}
      <Button
        variant="ghost"
        size="touch"
        className="w-full font-semibold text-muted-foreground"
        pending={signOut.isPending}
        onClick={() => signOut.mutate()}
      >
        <LogOut aria-hidden="true" />
        로그아웃
      </Button>

      <CredentialDialog state={dialog} ownedIds={ownedIds} onClose={() => setDialog(null)} />

      <ConfirmSheet
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title="이 자격을 지울까요?"
        confirmLabel="자격 삭제"
        onConfirm={() => {
          if (!deleting) return;
          deleteCredential.mutate(deleting.id, {
            onSuccess: () => toast.success("자격을 지웠어요."),
            onError: (error) =>
              toast.error(friendlyError(error, "지우지 못했어요. 다시 시도해 주세요.")),
          });
        }}
      >
        ‘{shownCert?.name}’ 등록이 사라지고 점수와 레벨을 다시 계산해요. 필요하면 언제든 다시 등록할
        수 있어요.
      </ConfirmSheet>
    </div>
  );
}
