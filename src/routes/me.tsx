import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Award, LogIn, LogOut, Plus, ShieldCheck, Trash2, UserRound } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { CredentialDialog, type CredentialDialogState } from "@/components/CredentialDialog";
import { LeaderboardDialog } from "@/components/LeaderboardDialog";
import { PageHeader } from "@/components/PageHeader";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { getCert } from "@/lib/catalog";
import { maskLeaderboardName } from "@/lib/leaderboard-name";
import { isEligible, computeStanding, formatPoints } from "@/lib/level";
import { pageHead } from "@/lib/seo";
import { getSupabase } from "@/lib/supabase";
import { useCredentials, useIsAdmin, useProfile, useUserMutations } from "@/lib/user-data";

export const Route = createFileRoute("/me")({
  head: () => pageHead("내정보", "취득한 자격을 등록하고 관리하세요."),
  component: MePage,
});

function MePage() {
  const { user, ready, configured } = useAuth();

  return (
    <main>
      <PageHeader title="내정보" action={<LeaderboardDialog />} />
      {!ready ? (
        <p role="status" className="px-5 text-base text-muted-foreground">
          계정을 확인하고 있어요…
        </p>
      ) : user ? (
        <SignedIn
          key={user.id}
          accountName={
            typeof user.app_metadata["username"] === "string"
              ? user.app_metadata["username"]
              : user.email
          }
        />
      ) : (
        <section className="mx-5 rounded-3xl border bg-card p-5">
          <div className="mb-4 flex size-11 items-center justify-center rounded-xl bg-accent text-accent-foreground">
            <UserRound className="size-5" aria-hidden="true" />
          </div>
          <h2 className="text-xl font-bold">
            {configured ? "내 자격을 한곳에" : "계정 서버 연결 대기 중"}
          </h2>
          <p className="mt-1.5 text-sm text-muted-foreground">
            {configured
              ? "로그인하고 보유 자격을 등록하면 승진 점수를 바로 확인할 수 있어요."
              : "레벨표와 접수 일정은 이용할 수 있어요."}
          </p>
          {configured ? (
            <Button asChild size="touch" className="mt-4 w-full">
              <Link to="/auth">
                <LogIn aria-hidden="true" />
                로그인 / 회원가입
              </Link>
            </Button>
          ) : null}
        </section>
      )}
    </main>
  );
}

function SignedIn({ accountName }: { accountName?: string | undefined }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const credentials = useCredentials();
  const profile = useProfile();
  const isAdmin = useIsAdmin();
  const { deleteCredential, saveDisplayName } = useUserMutations();
  const [dialog, setDialog] = useState<CredentialDialogState | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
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
  const deletingCert = deleting ? getCert(deleting) : undefined;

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
    onError: () => toast.error("로그아웃하지 못했어요. 다시 시도해 주세요."),
  });

  return (
    <>
      <section
        className="mx-5 overflow-hidden rounded-3xl border bg-card"
        aria-labelledby="creds-heading"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b bg-accent/65 px-4 py-4">
          <div className="min-w-0">
            <h2 id="creds-heading" className="text-xl font-bold">
              취득한 자격
            </h2>
            {credentials.data ? (
              <p className="mt-0.5 text-sm font-medium text-accent-foreground">
                {rows.length}개 등록 · Lv.{standing.level} · {formatPoints(standing.points)}점
              </p>
            ) : null}
          </div>
          {credentials.data ? (
            <Button size="touch" className="h-11" onClick={() => setDialog({ mode: "add" })}>
              <Plus aria-hidden="true" />
              자격 등록
            </Button>
          ) : null}
        </div>
        {credentials.isPending ? (
          <p role="status" className="p-5 text-sm text-muted-foreground">
            취득 자격을 불러오는 중…
          </p>
        ) : credentials.isError ? (
          <div className="p-4">
            <p role="status" className="text-sm text-destructive">
              취득 자격을 불러오지 못했어요.
            </p>
            <Button
              variant="outline"
              size="touch"
              className="mt-2"
              onClick={() => void credentials.refetch()}
            >
              다시 시도
            </Button>
          </div>
        ) : rows.length === 0 ? (
          <div className="flex items-start gap-3 px-4 py-5">
            <Award className="mt-0.5 size-5 shrink-0 text-brand-green-ink" aria-hidden="true" />
            <p className="text-sm text-muted-foreground">
              취득한 자격을 등록하면 내 레벨에 점수가 반영돼요.
            </p>
          </div>
        ) : (
          <ul className="divide-y">
            {rows.map((row) => {
              const cert = getCert(row.cert_id);
              if (!cert) return null;
              return (
                <li
                  key={row.cert_id}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-1 px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="text-[1.0625rem] leading-snug font-semibold">{cert.name}</p>
                    <p className="mt-0.5 text-xs font-semibold text-brand-green-ink">
                      {!isEligible(row)
                        ? row.acquired_on
                          ? "어학 인정기간 만료 · 재등록 가능"
                          : "합격일 미입력 · 재등록 필요"
                        : countedIds.has(cert.id)
                          ? `${formatPoints(cert.points)}점 반영`
                          : "같은 계통 점수 반영 중"}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <Button
                      variant="ghost"
                      size="touch-icon"
                      className="text-destructive"
                      aria-label={`${cert.name} 삭제`}
                      onClick={() => setDeleting(cert.id)}
                    >
                      <Trash2 aria-hidden="true" />
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section
        className="mx-5 mt-5 rounded-3xl border bg-card p-4"
        aria-labelledby="profile-heading"
      >
        <h2 id="profile-heading" className="text-lg font-bold">
          프로필
        </h2>
        {accountName ? (
          <p className="mt-0.5 break-all text-sm text-muted-foreground">{accountName}</p>
        ) : null}
        <form
          className="mt-3 grid gap-2"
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
                onError: () => toast.error("프로필을 저장하지 못했어요. 다시 시도해 주세요."),
              },
            );
          }}
        >
          <label className="grid gap-1.5 text-sm font-semibold">
            표시 이름
            <input
              value={name}
              maxLength={40}
              disabled={!profile.data || saveDisplayName.isPending}
              onChange={(e) => setNameDraft(e.target.value)}
              placeholder="이름 또는 별명"
              className="h-12 w-full rounded-xl border border-input bg-background px-3 text-base font-normal outline-hidden focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
            />
          </label>
          <label className="flex items-start gap-2 rounded-xl border p-3 text-sm">
            <input
              type="checkbox"
              className="mt-0.5 size-5 shrink-0 accent-primary"
              checked={showMaskedName}
              disabled={!profile.data || !maskedName || saveDisplayName.isPending}
              onChange={(e) => setShowNameDraft(e.target.checked)}
            />
            <span>
              <span className="block font-semibold">랭킹에 마스킹된 이름 표시</span>
              <span className="mt-1 block text-xs text-muted-foreground">
                {maskedName
                  ? `로그인한 다른 회원에게 ${maskedName}으로 표시돼요. 선택하지 않으면 익명 별명으로 보여요.`
                  : "한글 이름 2~5글자를 입력하면 김*진처럼 표시할 수 있어요."}
              </span>
            </span>
          </label>
          {profile.isError ? (
            <Button
              type="button"
              variant="outline"
              size="touch"
              onClick={() => void profile.refetch()}
            >
              프로필 다시 불러오기
            </Button>
          ) : (
            <Button
              type="submit"
              variant="outline"
              size="touch"
              disabled={!profile.data || !nameChanged || saveDisplayName.isPending}
            >
              {saveDisplayName.isPending ? "저장 중…" : "프로필 저장"}
            </Button>
          )}
        </form>
      </section>

      <section className="mt-5 mb-8 grid gap-2 px-5" aria-label="계정 관리">
        {isAdmin ? (
          <Button asChild variant="secondary" size="touch">
            <Link to="/admin">
              <ShieldCheck aria-hidden="true" />
              일정 관리(관리자)
            </Link>
          </Button>
        ) : null}
        <Button
          variant="ghost"
          size="touch"
          disabled={signOut.isPending}
          onClick={() => signOut.mutate()}
        >
          <LogOut aria-hidden="true" />
          {signOut.isPending ? "로그아웃 중…" : "로그아웃"}
        </Button>
      </section>

      <CredentialDialog state={dialog} ownedIds={ownedIds} onClose={() => setDialog(null)} />

      <AlertDialog open={deleting !== null} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent className="max-w-[calc(100vw-2rem)] rounded-2xl sm:max-w-sm">
          <AlertDialogHeader className="text-left">
            <AlertDialogTitle className="text-xl">자격을 삭제할까요?</AlertDialogTitle>
            <AlertDialogDescription className="text-base">
              {deletingCert?.name} 등록을 삭제하면 레벨이 다시 계산됩니다.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="h-12 rounded-xl text-base">취소</AlertDialogCancel>
            <AlertDialogAction
              className="h-12 rounded-xl bg-destructive text-base text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                if (!deleting) return;
                deleteCredential.mutate(deleting, {
                  onSuccess: () => toast.success("삭제했습니다."),
                  onError: (error) => toast.error(`삭제하지 못했습니다. ${error.message}`),
                });
                setDeleting(null);
              }}
            >
              삭제
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
